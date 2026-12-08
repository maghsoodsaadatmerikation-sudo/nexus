//! Bounded multi-step orchestration planning; not an execution or approval engine.
use crate::assistant_router::{plan, Capability, Intent, Plan};
use serde::{Deserialize, Serialize};

pub const MAX_STEPS: usize = 32;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct StepSpec {
    pub intent: Intent,
    /// Zero-based indices of prerequisite steps. Only earlier steps are valid.
    pub depends_on: Vec<usize>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum WorkflowError {
    Empty,
    TooManySteps,
    InvalidDependency { step: usize, dependency: usize },
    DuplicateDependency { step: usize, dependency: usize },
    InvalidOutcomeCount,
    InconsistentOutcome { step: usize },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PlannedStep {
    pub index: usize,
    pub depends_on: Vec<usize>,
    pub plan: Plan,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Workflow {
    steps: Vec<PlannedStep>,
}

/// Validate untrusted proposals before consulting trusted runtime availability.
/// Earlier-only dependencies make cycles impossible, including self-dependencies.
/// This is intentionally language-neutral: a separate model or UI supplies intents.
pub fn prepare(specs: &[StepSpec], available: &[Capability], local_only: bool)
    -> Result<Workflow, WorkflowError>
{
    if specs.is_empty() { return Err(WorkflowError::Empty); }
    if specs.len() > MAX_STEPS { return Err(WorkflowError::TooManySteps); }
    let mut steps = Vec::with_capacity(specs.len());
    for (index, spec) in specs.iter().enumerate() {
        let mut seen = [false; MAX_STEPS];
        for &dependency in &spec.depends_on {
            if dependency >= index {
                return Err(WorkflowError::InvalidDependency { step: index, dependency });
            }
            if seen[dependency] {
                return Err(WorkflowError::DuplicateDependency { step: index, dependency });
            }
            seen[dependency] = true;
        }
        steps.push(PlannedStep {
            index,
            depends_on: spec.depends_on.clone(),
            plan: plan(spec.intent, available, local_only),
        });
    }
    Ok(Workflow { steps })
}

/// Outcomes must originate in the trusted host's verified execution receipts,
/// never from model-generated text or a user's claim of successful execution.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome { Pending, Succeeded, Failed }

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum StepState {
    ReadyForReview,
    WaitingForDependencies,
    BlockedByDependency,
    Unavailable,
    Succeeded,
    Failed,
}

/// Derived diagnostics only: never a receipt, retry, or authorization.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct StepDiagnostic {
    pub index: usize,
    pub state: StepState,
    /// Failed or unavailable root prerequisites, deduplicated and sorted.
    /// For an unavailable or failed step this includes the step itself.
    pub blocking_roots: Vec<usize>,
    /// Immediate prerequisites not yet successful.
    pub waiting_on: Vec<usize>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct WorkflowDiagnostic {
    pub steps: Vec<StepDiagnostic>,
    pub ready_for_review: Vec<usize>,
    pub succeeded: usize,
    pub total: usize,
    pub complete: bool,
}

impl Workflow {
    /// Explain why each step is blocked, without rerunning anything or
    /// pretending pending work succeeded. Only trusted-host outcomes are valid.
    pub fn diagnose(&self, outcomes: &[Outcome]) -> Result<WorkflowDiagnostic, WorkflowError> {
        let states = self.states(outcomes)?;
        let mut steps: Vec<StepDiagnostic> = Vec::with_capacity(states.len());
        let mut ready_for_review = Vec::new();
        let mut succeeded = 0;
        for step in &self.steps {
            let state = states[step.index];
            let mut roots = std::collections::BTreeSet::new();
            for &d in &step.depends_on {
                roots.extend(steps[d].blocking_roots.iter().copied());
            }
            if matches!(state, StepState::Failed | StepState::Unavailable) {
                roots.insert(step.index);
            }
            if state == StepState::ReadyForReview {
                ready_for_review.push(step.index);
            }
            if state == StepState::Succeeded { succeeded += 1; }
            let waiting_on = step.depends_on.iter().copied()
                .filter(|&d| states[d] != StepState::Succeeded).collect();
            steps.push(StepDiagnostic {
                index: step.index, state, blocking_roots: roots.into_iter().collect(), waiting_on,
            });
        }
        let total = steps.len();
        Ok(WorkflowDiagnostic { steps, ready_for_review, succeeded, total,
            complete: succeeded == total })
    }

    pub fn steps(&self) -> &[PlannedStep] { &self.steps }

    /// Compute the review frontier. ReadyForReview grants no authority.
    /// Callers must recheck runtime availability, select one candidate,
    /// validate the exact payload and independently authorize before execution.
    /// Unavailable and failed branches block descendants but not independent work.
    pub fn states(&self, outcomes: &[Outcome]) -> Result<Vec<StepState>, WorkflowError> {
        if outcomes.len() != self.steps.len() {
            return Err(WorkflowError::InvalidOutcomeCount);
        }
        let mut states: Vec<StepState> = Vec::with_capacity(self.steps.len());
        for step in &self.steps {
            let all_succeeded = step.depends_on.iter().all(|&d| states[d] == StepState::Succeeded);
            let blocked = step.depends_on.iter().any(|&d| matches!(
                states[d], StepState::Failed | StepState::Unavailable | StepState::BlockedByDependency
            ));
            let outcome = outcomes[step.index];
            if outcome != Outcome::Pending && (!all_succeeded || step.plan.unavailable) {
                return Err(WorkflowError::InconsistentOutcome { step: step.index });
            }
            states.push(match outcome {
                Outcome::Succeeded => StepState::Succeeded,
                Outcome::Failed => StepState::Failed,
                Outcome::Pending if blocked => StepState::BlockedByDependency,
                Outcome::Pending if step.plan.unavailable => StepState::Unavailable,
                Outcome::Pending if all_succeeded => StepState::ReadyForReview,
                Outcome::Pending => StepState::WaitingForDependencies,
            });
        }
        Ok(states)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn s(intent: Intent, depends_on: &[usize]) -> StepSpec {
        StepSpec { intent, depends_on: depends_on.to_vec() }
    }

    #[test]
    fn diagnostic_deduplicates_transitive_failures_and_preserves_independent_work() {
        use Intent::*;
        let w = prepare(&[s(ReadFile,&[]), s(ReadFile,&[0]), s(ReadFile,&[0]),
            s(ReadFile,&[1,2]), s(ReadFile,&[]), s(ReadFile,&[4])],
            &[Capability::LocalFiles], true).unwrap();
        let d = w.diagnose(&[Outcome::Failed, Outcome::Pending, Outcome::Pending,
            Outcome::Pending, Outcome::Succeeded, Outcome::Pending]).unwrap();
        assert_eq!(d.steps[3].blocking_roots, vec![0]);
        assert_eq!(d.steps[3].waiting_on, vec![1,2]);
        assert_eq!(d.ready_for_review, vec![5]);
        assert_eq!((d.succeeded, d.total, d.complete), (1,6,false));
        assert!(d.steps[5].blocking_roots.is_empty());
    }

    #[test]
    fn diagnostic_separates_waiting_from_unavailable_and_completion() {
        use Intent::*;
        let w = prepare(&[s(ReadFile,&[]), s(ReadFile,&[0]), s(Research,&[]),
            s(ReadFile,&[1,2])], &[Capability::LocalFiles], true).unwrap();
        let d = w.diagnose(&[Outcome::Pending;4]).unwrap();
        assert_eq!(d.steps[1].state, StepState::WaitingForDependencies);
        assert!(d.steps[1].blocking_roots.is_empty());
        assert_eq!(d.steps[2].blocking_roots, vec![2]);
        assert_eq!(d.steps[3].blocking_roots, vec![2]);
        assert_eq!(d.ready_for_review, vec![0]);
        assert!(!d.complete);
        assert!(w.diagnose(&[Outcome::Succeeded;4]).is_err());
        let simple = prepare(&[s(ReadFile,&[])], &[Capability::LocalFiles], true).unwrap();
        assert!(simple.diagnose(&[Outcome::Succeeded]).unwrap().complete);
        assert!(simple.diagnose(&[]).is_err());
    }

    #[test]
    fn sequential_and_parallel_review_frontier() {
        use Intent::*;
        let w = prepare(&[s(Research, &[]), s(AnalyzeData, &[]), s(Write, &[0,1]), s(EmailSend, &[2])],
            &[Capability::LocalResearch, Capability::LocalData, Capability::LocalModel, Capability::EmailConnector], false).unwrap();
        use Outcome::*;
        use StepState::{ReadyForReview as Ready, WaitingForDependencies as Waiting};
        assert_eq!(w.states(&[Pending;4]).unwrap(), vec![Ready, Ready, Waiting, Waiting]);
        assert_eq!(w.states(&[Succeeded,Succeeded,Pending,Pending]).unwrap(),
            vec![StepState::Succeeded, StepState::Succeeded, Ready, Waiting]);
        assert_eq!(w.states(&[Succeeded,Succeeded,Succeeded,Pending]).unwrap()[3], Ready);
        assert_eq!(w.steps()[3].plan.candidates[0].boundary, crate::assistant_router::Boundary::ExternalWriteApproval);
    }

    #[test]
    fn failures_propagate_without_blocking_independent_work() {
        let w = prepare(&[s(Intent::Research,&[]),s(Intent::Write,&[0]),s(Intent::EmailDraft,&[1]),s(Intent::Music,&[])],
            &[Capability::LocalResearch,Capability::LocalModel,Capability::MusicLab],false).unwrap();
        assert_eq!(w.states(&[Outcome::Failed,Outcome::Pending,Outcome::Pending,Outcome::Pending]).unwrap(),
            vec![StepState::Failed,StepState::BlockedByDependency,StepState::BlockedByDependency,StepState::ReadyForReview]);
    }

    #[test]
    fn offline_unavailable_blocks_dependents() {
        let w = prepare(&[s(Intent::Research,&[]),s(Intent::Write,&[0])],
            &[Capability::LocalResearch,Capability::LocalModel],true).unwrap();
        assert_eq!(w.states(&[Outcome::Pending;2]).unwrap(), vec![StepState::Unavailable,StepState::BlockedByDependency]);
        assert_eq!(w.states(&[Outcome::Succeeded,Outcome::Pending]),Err(WorkflowError::InconsistentOutcome{step:0}));
    }

    #[test]
    fn impossible_completion_rejected() {
        let w=prepare(&[s(Intent::Write,&[]),s(Intent::Write,&[0])],&[Capability::LocalModel],false).unwrap();
        assert_eq!(w.states(&[Outcome::Pending,Outcome::Succeeded]),Err(WorkflowError::InconsistentOutcome{step:1}));
        assert_eq!(w.states(&[]),Err(WorkflowError::InvalidOutcomeCount));
    }

    #[test]
    fn malformed_graphs_rejected() {
        assert_eq!(prepare(&[],&[],false),Err(WorkflowError::Empty));
        assert_eq!(prepare(&vec![s(Intent::Chat,&[]);MAX_STEPS+1],&[],false),Err(WorkflowError::TooManySteps));
        assert_eq!(prepare(&[s(Intent::Chat,&[0])],&[],false),Err(WorkflowError::InvalidDependency{step:0,dependency:0}));
        assert_eq!(prepare(&[s(Intent::Chat,&[1]),s(Intent::Chat,&[])],&[],false),Err(WorkflowError::InvalidDependency{step:0,dependency:1}));
        assert_eq!(prepare(&[s(Intent::Chat,&[]),s(Intent::Chat,&[0,0])],&[],false),Err(WorkflowError::DuplicateDependency{step:1,dependency:0}));
    }

    #[test]
    fn model_cannot_supply_extra_authority_fields() {
        assert!(serde_json::from_str::<StepSpec>(r#"{"intent":"email_send","depends_on":[],"approved":true}"#).is_err());
    }
}
