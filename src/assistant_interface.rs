//! A single local assistant entry point for host/UI adapters.
//! This accepts a model *proposal*, not an authenticated user command.
//! Only implemented pure in-memory tools can execute; no external I/O.
use crate::assistant_execution::{LocalInput, LocalOutput, LocalSession, ToolError};
use crate::assistant_language::{validate_response, PlanningError, PlanningResult};
use crate::assistant_router::{Capability, Intent};
use crate::assistant_workflow::{StepState, WorkflowDiagnostic};
use crate::assistant_research::{self, DiscernmentReport, EvidenceFlag, ResearchError, ResearchReport, Source};
use crate::assistant_adaptive::{plan_depth, Depth, DepthPlan, TaskSignals};
use serde::Serialize;
use crate::assistant_adaptive::{AdaptiveProfile, AdaptiveError, Style};
use crate::assistant_memory::Mode;

const CAPS: &[Capability] = &[Capability::LocalFiles, Capability::LocalData, Capability::DocumentRenderer, Capability::MusicLab, Capability::LocalCodeEditor];

#[derive(Debug, PartialEq, Eq)]
pub enum InterfaceError {
    Planning(PlanningError),
    Tool(ToolError),
    UnknownStep,
    InvalidDependency,
    MissingDependencyOutput,
    UnsupportedDependencyOutput,
    CombinedReportTooLarge,
    Adaptive(AdaptiveError),
    Research(ResearchError),
}

pub enum AssistantResponse {
    Clarification(String),
    Session(AssistantSession),
}

/// A UI holds one instance per authenticated conversation. It must drop it on
/// logout, conversation change or privacy reset. No cross-session storage.
pub struct AssistantSession {
    intents: Vec<Intent>,
    local: LocalSession,
}

#[derive(Serialize)]
pub struct StepView<'a> {
    pub index: usize,
    pub intent: Intent,
    pub depends_on: &'a [usize],
    pub state: StepState,
    pub output: Option<&'a LocalOutput>,
}

/// Content-free summary of actual local execution, not goal satisfaction.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct ExecutionSummary {
    pub total: usize,
    pub succeeded: usize,
    pub failed: usize,
    pub unavailable: usize,
    pub blocked: usize,
    pub ready: usize,
    pub waiting: usize,
    pub all_planned_steps_succeeded: bool,
}

/// One host-facing research preflight combining existing evidence and
/// depth planners. Neither component performs external retrieval or model calls.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct ResearchPreflight {
    pub evidence: DiscernmentReport,
    pub processing: DepthPlan,
}

/// Host-selected excerpts and an untrusted proposal. Preserve all host risk
/// signals, adding structural ambiguity signals from validated citations.
/// Do not infer independence, proof, or permission to send source text.
/// Insufficient processing budget remains explicit in the returned plan.
pub fn research_preflight(sources: &[Source<'_>], proposal: &str,
    signals: TaskSignals, requested: Option<Depth>, available_passes: u8)
    -> Result<ResearchPreflight, InterfaceError>
{
    research_with_preflight(sources, proposal, signals, requested, available_passes)
        .map(|(_, preflight)| preflight)
}

/// Return the grounded report and advisory depth plan from the same validation.
/// No externally supplied reports or additional inference are accepted.
pub fn research_with_preflight(sources: &[Source<'_>], proposal: &str,
    mut signals: TaskSignals, requested: Option<Depth>, available_passes: u8)
    -> Result<(ResearchReport, ResearchPreflight), InterfaceError>
{
    let (report, evidence) = assistant_research::ground_and_discern(sources, proposal)
        .map_err(InterfaceError::Research)?;
    for claim in &evidence.claims {
        if claim.flags.contains(&EvidenceFlag::MixedRelations) ||
            claim.flags.contains(&EvidenceFlag::IdenticalQuoteOpposingLabels) {
            signals.conflicting_evidence = true;
        }
        if !claim.flags.is_empty() { signals.material_uncertainty = true; }
    }
    let processing = plan_depth(Intent::Research, signals, requested, available_passes);
    Ok((report, ResearchPreflight { evidence, processing }))
}

/// A revision preflight joins snapshot change detection with validation of
/// a candidate against the current excerpts. It is not proof that a revised
/// synthesis addresses new evidence or that either source set is trustworthy.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct ResearchRevisionPreflight {
    pub delta: assistant_research::EvidenceDelta,
    pub current: ResearchPreflight,
}

/// Both snapshots and risk signals must be supplied by the trusted host for
/// the same authorized research scope. A corpus change is always a material
/// uncertainty signal, even if the new candidate has no structural flags.
/// Invalid prior or current citations fail closed. No retrieval or execution.
pub fn research_revision_preflight(previous: &[Source<'_>], previous_proposal: &str,
    current: &[Source<'_>], current_proposal: &str, mut signals: TaskSignals,
    requested: Option<Depth>, available_passes: u8)
    -> Result<(ResearchReport, ResearchRevisionPreflight), InterfaceError>
{
    let delta = assistant_research::evidence_delta(previous, current, previous_proposal)
        .map_err(InterfaceError::Research)?;
    signals.material_uncertainty |= delta.needs_resynthesis;
    let (report, current) = research_with_preflight(
        current, current_proposal, signals, requested, available_passes)?;
    Ok((report, ResearchRevisionPreflight { delta, current }))
}

/// Only actual implemented local capabilities are advertised, not a model's
/// assertion that a provider exists. Unsupported steps remain unavailable.
pub fn start(proposal: &str) -> Result<AssistantResponse, InterfaceError> {
    match validate_response(proposal, CAPS, true).map_err(InterfaceError::Planning)? {
        PlanningResult::Clarification(q) => Ok(AssistantResponse::Clarification(q)),
        PlanningResult::Workflow(w) => {
            let intents = w.steps().iter().map(|s| s.plan.intent).collect();
            Ok(AssistantResponse::Session(AssistantSession {
                intents, local: LocalSession::new(w, true),
            }))
        }
    }
}

impl AssistantSession {
    /// This read-only view is suitable for a compact conversation status card.
    /// No text from an adapter is interpreted as instructions or HTML.
    pub fn view(&self) -> Result<Vec<StepView<'_>>, InterfaceError> {
        let states = self.local.states().map_err(InterfaceError::Tool)?;
        Ok(states.into_iter().enumerate().map(|(index, state)| StepView {
            index, intent: self.intents[index], state, output: self.local.output(index),
            depends_on: self.local.dependencies(index).unwrap_or(&[]),
        }).collect())
    }

    /// Shared workflow diagnostic from private recorded outcomes. The host
    /// can display root blockers and ready steps without exposing output text.
    pub fn diagnostic(&self) -> Result<WorkflowDiagnostic, InterfaceError> {
        self.local.diagnostic().map_err(InterfaceError::Tool)
    }

    pub fn summary(&self) -> Result<ExecutionSummary, InterfaceError> {
        let diagnostic=self.diagnostic()?;
        let mut result=ExecutionSummary {total:diagnostic.total,succeeded:0,failed:0,unavailable:0,blocked:0,ready:0,waiting:0,all_planned_steps_succeeded:false};
        for step in diagnostic.steps {
            match step.state {
                StepState::Succeeded=>result.succeeded+=1,
                StepState::Failed=>result.failed+=1,
                StepState::Unavailable=>result.unavailable+=1,
                StepState::BlockedByDependency=>result.blocked+=1,
                StepState::ReadyForReview=>result.ready+=1,
                StepState::WaitingForDependencies=>result.waiting+=1,
            }
        }
        result.all_planned_steps_succeeded=result.total>0 && result.succeeded==result.total;
        Ok(result)
    }

    /// The host supplies user-selected data separately from the model proposal.
    /// Pure local operations require no extra provider-consent dialog.
    /// A planned step is not permission to read an arbitrary file or URL.
    pub fn submit(&mut self, index: usize, input: LocalInput<'_>)
        -> Result<&LocalOutput, InterfaceError>
    {
        let cap = match self.intents.get(index).copied().ok_or(InterfaceError::UnknownStep)? {
            Intent::ReadFile => Capability::LocalFiles,
            Intent::AnalyzeData => Capability::LocalData,
            Intent::DocumentExport => Capability::DocumentRenderer,
            Intent::Music => Capability::MusicLab,
            Intent::CodeEdit => Capability::LocalCodeEditor,
            _ => return Err(InterfaceError::Tool(ToolError::UnsupportedAdapter)),
        };
        self.local.execute(index, cap, input, CAPS).map_err(InterfaceError::Tool)
    }

    /// Build a report from a completed direct dependency in this same session.
    /// No model-provided text can substitute for the actual upstream result.
    /// The caller selects the exact dependency and title. No external I/O.
    pub fn report_from(&mut self, index: usize, source: usize, title: &str)
        -> Result<&LocalOutput, InterfaceError>
    {
        self.report_with_style(index, source, title, Style::Standard)
    }

    /// The host supplies the authenticated project profile and privacy mode.
    /// Preference affects formatting only; source values and permissions remain intact.
    pub fn report_adaptive(&mut self, index: usize, source: usize, title: &str,
        profile: &AdaptiveProfile, project: &str, mode: Mode, requested: Option<Style>)
        -> Result<&LocalOutput, InterfaceError>
    {
        let recommendation = profile.recommend(project, mode, Intent::DocumentExport, requested)
            .map_err(InterfaceError::Adaptive)?;
        self.report_with_style(index, source, title, recommendation.style)
    }

    fn report_with_style(&mut self, index: usize, source: usize, title: &str, style: Style)
        -> Result<&LocalOutput, InterfaceError>
    {
        if self.intents.get(index) != Some(&Intent::DocumentExport) {
            return Err(InterfaceError::Tool(ToolError::UnsupportedAdapter));
        }
        let deps = self.local.dependencies(index).ok_or(InterfaceError::UnknownStep)?;
        if !deps.contains(&source) { return Err(InterfaceError::InvalidDependency); }
        let output = self.local.output(source).ok_or(InterfaceError::MissingDependencyOutput)?;
        let body = Self::report_body(output, style)?;
        self.submit(index, LocalInput::Document {title,body:&body})
    }

    /// Synthesize every direct, completed dependency in declared order.
    /// No source selection by model text and no omitted failed dependency.
    /// Output is an inert document, not a claim of independent verification.
    pub fn report_all(&mut self, index: usize, title: &str)
        -> Result<&LocalOutput, InterfaceError>
    {
        if self.intents.get(index) != Some(&Intent::DocumentExport) {
            return Err(InterfaceError::Tool(ToolError::UnsupportedAdapter));
        }
        let deps = self.local.dependencies(index).ok_or(InterfaceError::UnknownStep)?;
        if deps.is_empty() { return Err(InterfaceError::InvalidDependency); }
        let mut body = String::new();
        for &source in deps {
            let output = self.local.output(source).ok_or(InterfaceError::MissingDependencyOutput)?;
            let section = Self::report_body(output, Style::Standard)?;
            let heading = format!("Step {} ({:?})\n", source + 1, self.intents[source]);
            if body.len() + heading.len() + section.len() + 2 > 32 * 1024 {
                return Err(InterfaceError::CombinedReportTooLarge);
            }
            body.push_str(&heading);
            body.push_str(&section);
            body.push_str("\n\n");
        }
        self.submit(index, LocalInput::Document {title,body:&body})
    }

    fn report_body(output: &LocalOutput, style: Style) -> Result<String, InterfaceError> {
        Ok(match output {
            LocalOutput::Text {content, ..} => content.clone(),
            LocalOutput::Statistics {count,min,max,mean} => match style {
                Style::Compact => format!("Count: {count}; Minimum: {min}; Maximum: {max}; Mean: {mean}"),
                Style::Standard => format!("Count: {count}\nMinimum: {min}\nMaximum: {max}\nMean: {mean}"),
                Style::Detailed => format!("Descriptive statistics\nCount: {count}\nMinimum: {min}\nMaximum: {max}\nMean: {mean}\n\nCount is the number of supplied values. Minimum and maximum are the observed endpoints. Mean is the arithmetic average. These statistics alone do not establish causation or representativeness."),
            },
            LocalOutput::PairedStatistics {result} => serde_json::to_string_pretty(result)
                .map_err(|_| InterfaceError::UnsupportedDependencyOutput)?,
            LocalOutput::Media {info} => serde_json::to_string_pretty(info)
                .map_err(|_| InterfaceError::UnsupportedDependencyOutput)?,
            LocalOutput::CodePatch {result} => format!("Source-text patch only. Compilation and tests have not been verified.\n\n{}",result.source),
            LocalOutput::Artifact {..} => return Err(InterfaceError::UnsupportedDependencyOutput),
        })
    }

    pub fn abandon(&mut self, index: usize) -> Result<(), InterfaceError> {
        self.local.abandon(index).map_err(InterfaceError::Tool)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn session(raw: &str) -> AssistantSession {
        match start(raw).unwrap() {
            AssistantResponse::Session(s) => s,
            _ => panic!("expected session"),
        }
    }
    const PLAN: &str = r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"analyze_data","depends_on":[0]}]}"#;

    #[test]
    fn research_preflight_escalates_conflict_without_certifying_truth() {
        use crate::assistant_adaptive::Stakes;
        let sources = [Source{id:"s1",label:"A",excerpt:"Increased."},
            Source{id:"s2",label:"B",excerpt:"Decreased."}];
        let raw=r#"{"claims":[{"text":"Change","citations":[{"source_id":"s1","quote":"Increased.","relation":"supports"},{"source_id":"s2","quote":"Decreased.","relation":"contradicts"}]}]}"#;
        let signals=TaskSignals{stakes:Stakes::Low,multi_step:false,
            conflicting_evidence:false,material_uncertainty:false};
        let result=research_preflight(&sources,raw,signals,Some(Depth::Direct),2).unwrap();
        assert_eq!(result.processing.required,Depth::Deep);
        assert!(!result.processing.minimum_fits);
        assert!(result.evidence.verification.contains("unverified"));
        let (report, combined)=research_with_preflight(&sources,raw,signals,Some(Depth::Direct),2).unwrap();
        assert_eq!(combined,result);
        assert_eq!(report,assistant_research::ground(&sources,raw).unwrap());
        assert_eq!(research_with_preflight(&sources,&raw.replace("s1","fake"),signals,None,3),
            Err(InterfaceError::Research(ResearchError::UnknownSource)));
        assert_eq!(research_preflight(&sources,&raw.replace("s1","fake"),signals,None,3),
            Err(InterfaceError::Research(ResearchError::UnknownSource)));
    }

    #[test]
    fn research_preflight_preserves_host_risk_even_with_no_flags() {
        use crate::assistant_adaptive::Stakes;
        let sources=[Source{id:"s",label:"A",excerpt:"Observed."}];
        let raw=r#"{"claims":[{"text":"Observation","classification":"observation","citations":[{"source_id":"s","quote":"Observed.","relation":"supports"}]}]}"#;
        let signals=TaskSignals{stakes:Stakes::High,multi_step:false,
            conflicting_evidence:false,material_uncertainty:false};
        let result=research_preflight(&sources,raw,signals,None,3).unwrap();
        assert!(result.evidence.claims_needing_attention.is_empty());
        assert_eq!(result.processing.required,Depth::Deep);
        assert!(result.processing.minimum_fits);
    }

    #[test]
    fn revision_preflight_keeps_corpus_change_visible_even_with_clean_candidate() {
        use crate::assistant_adaptive::{Stakes, DepthReason};
        let previous=[Source{id:"s",label:"A",excerpt:"Observed. Initial context."}];
        let current=[Source{id:"s",label:"A",excerpt:"Observed. Revised context."},
            Source{id:"new",label:"B",excerpt:"Additional evidence."}];
        let raw=r#"{"claims":[{"text":"Observation","classification":"observation","citations":[{"source_id":"s","quote":"Observed.","relation":"supports"}]}]}"#;
        let signals=TaskSignals{stakes:Stakes::Low,multi_step:false,
            conflicting_evidence:false,material_uncertainty:false};
        let (report, revision)=research_revision_preflight(
            &previous,raw,&current,raw,signals,Some(Depth::Direct),1).unwrap();
        assert_eq!(report,assistant_research::ground(&current,raw).unwrap());
        assert!(revision.delta.needs_resynthesis);
        assert_eq!(revision.delta.directly_affected_claims,vec![0]);
        assert_eq!(revision.delta.added_source_ids,vec!["new".to_owned()]);
        assert!(revision.current.evidence.claims_needing_attention.is_empty());
        assert!(revision.current.processing.reasons.contains(&DepthReason::MaterialUncertainty));
        assert!(!revision.current.processing.minimum_fits);
    }

    #[test]
    fn revision_preflight_rejects_stale_or_invalid_citations() {
        use crate::assistant_adaptive::Stakes;
        let previous=[Source{id:"s",label:"A",excerpt:"Observed."}];
        let current=[Source{id:"new",label:"B",excerpt:"Different."}];
        let raw=r#"{"claims":[{"text":"Observation","citations":[{"source_id":"s","quote":"Observed.","relation":"supports"}]}]}"#;
        let signals=TaskSignals{stakes:Stakes::Low,multi_step:false,
            conflicting_evidence:false,material_uncertainty:false};
        assert_eq!(research_revision_preflight(&previous,raw,&current,raw,signals,None,3),
            Err(InterfaceError::Research(ResearchError::UnknownSource)));
        let fresh=raw.replace("Observed.","Different.").replace("\"s\"","\"new\"");
        assert_eq!(research_revision_preflight(&previous,&fresh,&current,&fresh,signals,None,3),
            Err(InterfaceError::Research(ResearchError::UnknownSource)));
        let (_, revision)=research_revision_preflight(&previous,raw,&current,&fresh,signals,None,3).unwrap();
        assert!(revision.delta.needs_resynthesis);
        assert_eq!(revision.delta.removed_source_ids,vec!["s".to_owned()]);
    }

    #[test]
    fn revision_preflight_unchanged_sources_preserve_host_risk() {
        use crate::assistant_adaptive::{Stakes, DepthReason};
        let sources=[Source{id:"s",label:"A",excerpt:"Observed."}];
        let raw=r#"{"claims":[{"text":"Observation","classification":"observation","citations":[{"source_id":"s","quote":"Observed.","relation":"supports"}]}]}"#;
        let signals=TaskSignals{stakes:Stakes::High,multi_step:false,
            conflicting_evidence:false,material_uncertainty:false};
        let (_, revision)=research_revision_preflight(&sources,raw,&sources,raw,signals,Some(Depth::Direct),2).unwrap();
        assert!(!revision.delta.needs_resynthesis);
        assert_eq!(revision.current.processing.required,Depth::Deep);
        assert!(!revision.current.processing.minimum_fits);
        assert!(!revision.current.processing.reasons.contains(&DepthReason::MaterialUncertainty));
    }

    #[test]
    fn interface_diagnostics_and_summary_share_recorded_progress() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"document_export","depends_on":[0]},{"intent":"read_file","depends_on":[]}]}"#);
        s.abandon(0).unwrap();
        s.submit(2,LocalInput::Text("private")).unwrap();
        let d=s.diagnostic().unwrap();
        let summary=s.summary().unwrap();
        assert_eq!(d.steps[1].blocking_roots,vec![0]);
        assert_eq!((d.succeeded,d.total),(summary.succeeded,summary.total));
        assert_eq!(d.complete,summary.all_planned_steps_succeeded);
        assert!(!serde_json::to_string(&d).unwrap().contains("private"));
    }

    #[test]
    fn end_to_end_local_workflow() {
        let mut s=session(PLAN);
        assert_eq!(s.view().unwrap()[1].state,StepState::WaitingForDependencies);
        s.submit(0,LocalInput::Text("داده 1,2,3")).unwrap();
        s.submit(1,LocalInput::Numbers(&[1.,2.,3.])).unwrap();
        let views=s.view().unwrap();
        assert_eq!(views[0].state,StepState::Succeeded);
        assert_eq!(views[1].state,StepState::Succeeded);
        let json=serde_json::to_value(&views).unwrap();
        assert_eq!(json[1]["output"]["mean"],2.0);
    }

    #[test]
    fn cannot_claim_external_execution() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"email_send","depends_on":[]},{"intent":"read_file","depends_on":[0]}]}"#);
        assert_eq!(s.view().unwrap()[0].state,StepState::Unavailable);
        assert_eq!(s.view().unwrap()[1].state,StepState::BlockedByDependency);
        assert_eq!(s.submit(0,LocalInput::Text("send")),Err(InterfaceError::Tool(ToolError::UnsupportedAdapter)));
        assert!(s.view().unwrap()[0].output.is_none());
    }

    #[test]
    fn sessions_do_not_share_outputs() {
        let mut a=session(PLAN); let b=session(PLAN);
        a.submit(0,LocalInput::Text("private")).unwrap();
        assert!(a.view().unwrap()[0].output.is_some());
        assert!(b.view().unwrap()[0].output.is_none());
    }

    #[test]
    fn clarification_preserves_language() {
        match start(r#"{"kind":"clarification","question":"کدام فایل؟"}"#).unwrap() {
            AssistantResponse::Clarification(q) => assert_eq!(q,"کدام فایل؟"),
            _ => panic!("expected clarification"),
        }
    }

    #[test]
    fn creative_artifacts_are_real_and_local() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"document_export","depends_on":[]},{"intent":"music","depends_on":[0]}]}"#);
        assert!(matches!(s.submit(0, LocalInput::Document {title:"نور",body:"متن"}).unwrap(), LocalOutput::Artifact {artifact} if artifact.filename=="document.html" && artifact.bytes.starts_with(b"<!doctype html>")));
        let notes=[crate::assistant_creative::Note{pitch:60,velocity:80,duration_ticks:480,rest_ticks:0}];
        assert!(matches!(s.submit(1, LocalInput::Melody {bpm:120,notes:&notes}).unwrap(), LocalOutput::Artifact {artifact} if artifact.filename=="melody.mid" && artifact.bytes.starts_with(b"MThd")));
        assert!(s.view().unwrap().iter().all(|v| v.state==StepState::Succeeded));
    }

    #[test]
    fn report_uses_actual_upstream_statistics() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"analyze_data","depends_on":[]},{"intent":"document_export","depends_on":[0]}]}"#);
        assert_eq!(s.report_from(1,0,"Report"),Err(InterfaceError::MissingDependencyOutput));
        s.submit(0,LocalInput::Numbers(&[10.,20.,30.])).unwrap();
        let out=s.report_from(1,0,"Report").unwrap();
        let LocalOutput::Artifact{artifact}=out else {panic!("expected document")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("Mean: 20") && html.contains("Count: 3"));
        assert_eq!(s.view().unwrap()[1].state,StepState::Succeeded);
        assert_eq!(s.report_from(1,0,"Repeat"),Err(InterfaceError::Tool(ToolError::NotReady)));
    }

    #[test]
    fn report_cannot_use_unrelated_or_unfinished_steps() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"read_file","depends_on":[]},{"intent":"document_export","depends_on":[0,1]}]}"#);
        s.submit(0,LocalInput::Text("<script>private</script>")).unwrap();
        assert_eq!(s.report_from(2,2,"Report"),Err(InterfaceError::InvalidDependency));
        assert_eq!(s.report_from(2,0,"Report"),Err(InterfaceError::Tool(ToolError::NotReady)));
        s.submit(1,LocalInput::Text("other")).unwrap();
        let LocalOutput::Artifact{artifact}=s.report_from(2,0,"Report").unwrap() else {panic!("expected artifact")};
        assert!(std::str::from_utf8(&artifact.bytes).unwrap().contains("&lt;script&gt;private&lt;/script&gt;"));
    }

    #[test]
    fn combined_report_requires_every_dependency_and_preserves_order() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"analyze_data","depends_on":[]},{"intent":"document_export","depends_on":[1,0]}]}"#);
        s.submit(0,LocalInput::Text("<script>source</script>")).unwrap();
        assert_eq!(s.report_all(2,"Combined"),Err(InterfaceError::MissingDependencyOutput));
        assert!(s.view().unwrap()[2].output.is_none());
        s.submit(1,LocalInput::Numbers(&[10.,20.,30.])).unwrap();
        let LocalOutput::Artifact{artifact}=s.report_all(2,"Combined").unwrap() else {panic!("expected report")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("Mean: 20"));
        assert!(html.contains("&lt;script&gt;source&lt;/script&gt;"));
        assert!(html.find("Step 2").unwrap()<html.find("Step 1").unwrap());
        assert!(s.summary().unwrap().all_planned_steps_succeeded);
    }

    #[test]
    fn combined_report_rejects_artifacts_and_oversize_without_completion() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"document_export","depends_on":[]},{"intent":"document_export","depends_on":[0]}]}"#);
        s.submit(0,LocalInput::Document{title:"Source",body:"text"}).unwrap();
        assert_eq!(s.report_all(1,"Combined"),Err(InterfaceError::UnsupportedDependencyOutput));
        assert!(!s.summary().unwrap().all_planned_steps_succeeded);
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"read_file","depends_on":[]},{"intent":"document_export","depends_on":[0,1]}]}"#);
        let large="x".repeat(20_000);
        s.submit(0,LocalInput::Text(&large)).unwrap();
        s.submit(1,LocalInput::Text(&large)).unwrap();
        assert_eq!(s.report_all(2,"Combined"),Err(InterfaceError::CombinedReportTooLarge));
        assert!(s.view().unwrap()[2].output.is_none());
    }

    #[test]
    fn adaptive_report_changes_format_not_values() {
        use crate::assistant_adaptive::{AdaptiveProfile, Feedback};
        let raw=r#"{"kind":"workflow","steps":[{"intent":"analyze_data","depends_on":[]},{"intent":"document_export","depends_on":[0]}]}"#;
        let mut p=AdaptiveProfile::new("p").unwrap();
        for id in ["r1","r2"] {
            p.record("p",Mode::Normal,id,Intent::DocumentExport,Feedback::TooLong).unwrap();
        }
        let mut s=session(raw);
        s.submit(0,LocalInput::Numbers(&[10.,20.,30.])).unwrap();
        assert_eq!(s.report_adaptive(1,0,"Report",&p,"other",Mode::Normal,None),
            Err(InterfaceError::Adaptive(AdaptiveError::WrongProject)));
        let LocalOutput::Artifact{artifact}=s.report_adaptive(1,0,"Report",&p,"p",Mode::Normal,None).unwrap()
            else {panic!("expected report")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("Count: 3; Minimum: 10; Maximum: 30; Mean: 20"));
        let mut s=session(raw);
        s.submit(0,LocalInput::Numbers(&[10.,20.,30.])).unwrap();
        let LocalOutput::Artifact{artifact}=s.report_adaptive(1,0,"Report",&p,"p",Mode::Normal,Some(Style::Detailed)).unwrap()
            else {panic!("expected report")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("Mean: 20") && html.contains("arithmetic average"));
    }

    #[test]
    fn scientific_result_flows_into_document_without_recalculation() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"analyze_data","depends_on":[]},{"intent":"document_export","depends_on":[0]}]}"#);
        assert!(s.submit(0, LocalInput::Paired {before:&[0.;6],after:&[1.,2.,3.,4.,5.,6.]}).is_ok());
        let LocalOutput::Artifact{artifact}=s.report_from(1,0,"Paired analysis").unwrap()
            else {panic!("expected report")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("0.03125") && html.contains("0.96875"));
        assert!(html.contains("independent pairs") && html.contains("causal inference"));
        assert!(s.view().unwrap().iter().all(|v|v.state==StepState::Succeeded));
    }

    #[test]
    fn coding_patch_can_be_reported_but_not_executed() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"code_edit","depends_on":[]},{"intent":"document_export","depends_on":[0]},{"intent":"run_code","depends_on":[0]}]}"#);
        let edits=[crate::assistant_coding::Edit{start:2,end:3,expected:"1".into(),replacement:"2".into()}];
        assert!(s.submit(0,LocalInput::CodePatch{original:"x=1",edits:&edits}).is_ok());
        let LocalOutput::Artifact{artifact}=s.report_from(1,0,"Patch").unwrap() else {panic!("expected report")};
        let html=std::str::from_utf8(&artifact.bytes).unwrap();
        assert!(html.contains("x=2")&&html.contains("not been verified"));
        assert_eq!(s.view().unwrap()[2].state,StepState::Unavailable);
    }

    #[test]
    fn completion_summary_cannot_hide_missing_or_failed_work() {
        let mut s=session(r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"document_export","depends_on":[0]},{"intent":"email_send","depends_on":[]},{"intent":"read_file","depends_on":[2]}]}"#);
        let x=s.summary().unwrap();
        assert_eq!((x.total,x.ready,x.waiting,x.unavailable,x.blocked),(4,1,1,1,1));
        assert!(!x.all_planned_steps_succeeded);
        s.abandon(0).unwrap();
        let x=s.summary().unwrap();
        assert_eq!((x.failed,x.blocked,x.succeeded),(1,2,0));
        assert!(!x.all_planned_steps_succeeded);
        let mut s=session(PLAN);
        s.submit(0,LocalInput::Text("private")).unwrap();
        assert!(!s.summary().unwrap().all_planned_steps_succeeded);
        s.submit(1,LocalInput::Numbers(&[1.,2.])).unwrap();
        assert!(s.summary().unwrap().all_planned_steps_succeeded);
        assert!(!serde_json::to_string(&s.summary().unwrap()).unwrap().contains("private"));
    }

    #[test]
    fn invalid_input_does_not_advance() {
        let mut s=session(PLAN);
        assert_eq!(s.submit(0,LocalInput::Numbers(&[1.])),Err(InterfaceError::Tool(ToolError::InputMismatch)));
        assert_eq!(s.submit(99,LocalInput::Text("x")),Err(InterfaceError::UnknownStep));
        assert_eq!(s.view().unwrap()[0].state,StepState::ReadyForReview);
    }
}
