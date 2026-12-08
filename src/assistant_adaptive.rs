//! Project-scoped, bounded adaptation from explicit human feedback.
//! No training, inferred traits, authority changes, network or persistence.
use crate::assistant_memory::Mode;
use crate::assistant_router::Intent;
use serde::Serialize;

const MAX_FEEDBACK: usize = 64;
const RECENT_PER_INTENT: usize = 8;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Style { Compact, Standard, Detailed }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Feedback { TooLong, Appropriate, TooShort }

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Basis { CurrentRequest, ExplicitPreference, RecentFeedback, Default }

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Recommendation {
    pub style: Style,
    pub basis: Basis,
    pub observations: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AdaptiveError { InvalidId, WrongProject, TemporaryMode, Capacity, ConflictingIntent, NotFound }

/// Processing depth is separate from answer length and execution permissions.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Depth { Direct, Checked, Deep }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stakes { Low, Material, High, Unknown }

/// Supplied by trusted host classification, not a model's self-assessment.
/// Unknown stakes must not silently select the cheapest route.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct TaskSignals {
    pub stakes: Stakes,
    pub multi_step: bool,
    pub conflicting_evidence: bool,
    pub material_uncertainty: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum DepthReason { Routine, TaskKind, MaterialRisk, UnknownRisk, MultipleSteps,
    ConflictingEvidence, MaterialUncertainty, RequestedDepth }

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct DepthPlan {
    pub required: Depth,
    pub target: Depth,
    pub required_passes: u8,
    pub target_passes: u8,
    /// False means the required checks cannot fit the host budget.
    pub minimum_fits: bool,
    pub target_fits: bool,
    pub reasons: Vec<DepthReason>,
}

fn passes(depth: Depth) -> u8 {
    match depth { Depth::Direct => 1, Depth::Checked => 2, Depth::Deep => 3 }
}

/// Pure advisory planning. A pass is a logical processing stage, not a
/// guaranteed provider call or measured token/cost estimate. No execution,
/// provider selection, authorization, safety check suppression or auto-retry.
/// The host must enforce existing boundaries independently, and disclose
/// incomplete checks when the minimum cannot fit. Never silently downgrade.
pub fn plan_depth(intent: Intent, signals: TaskSignals, requested: Option<Depth>,
    available_passes: u8) -> DepthPlan
{
    use Intent::*;
    let mut required = match intent {
        DeleteData | WebPublish | EmailSend | CalendarWrite | RunCode => Depth::Deep,
        Research | AnalyzeData | Code | CodeEdit | ImageUnderstanding | ReadFile |
        DocumentExport | EmailDraft | CalendarDraft => Depth::Checked,
        Chat | Write | Translate | Study | ImageGeneration | Music | Voice => Depth::Direct,
    };
    let mut reasons = vec![if required == Depth::Direct { DepthReason::Routine } else { DepthReason::TaskKind }];
    match signals.stakes {
        Stakes::Low => {},
        Stakes::Material => { required = required.max(Depth::Checked); reasons.push(DepthReason::MaterialRisk); },
        Stakes::High => { required = Depth::Deep; reasons.push(DepthReason::MaterialRisk); },
        Stakes::Unknown => { required = required.max(Depth::Checked); reasons.push(DepthReason::UnknownRisk); },
    }
    if signals.multi_step {
        required = required.max(Depth::Checked); reasons.push(DepthReason::MultipleSteps);
    }
    if signals.conflicting_evidence {
        required = Depth::Deep; reasons.push(DepthReason::ConflictingEvidence);
    }
    if signals.material_uncertainty {
        required = required.max(Depth::Checked); reasons.push(DepthReason::MaterialUncertainty);
    }
    let target = required.max(requested.unwrap_or(required));
    if target > required { reasons.push(DepthReason::RequestedDepth); }
    let required_passes = passes(required);
    let target_passes = passes(target);
    DepthPlan { required, target, required_passes, target_passes,
        minimum_fits: available_passes >= required_passes,
        target_fits: available_passes >= target_passes, reasons }
}

struct Observation { id: String, intent: Intent, feedback: Feedback }

/// The host must bind each instance to an authenticated user's project and
/// record feedback only from the user about a real response in that project.
/// No response content, model text or credentials are stored.
pub struct AdaptiveProfile {
    project: String,
    preferences: Vec<(Intent, Style)>,
    observations: Vec<Observation>,
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 128 &&
        id.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

impl AdaptiveProfile {
    pub fn new(project: &str) -> Result<Self, AdaptiveError> {
        if !valid_id(project) { return Err(AdaptiveError::InvalidId); }
        Ok(Self { project: project.into(), preferences: Vec::new(), observations: Vec::new() })
    }

    fn scope(&self, project: &str) -> Result<(), AdaptiveError> {
        if project != self.project { return Err(AdaptiveError::WrongProject); }
        Ok(())
    }

    fn writable(&self, project: &str, mode: Mode) -> Result<(), AdaptiveError> {
        self.scope(project)?;
        if mode == Mode::Temporary { return Err(AdaptiveError::TemporaryMode); }
        Ok(())
    }

    /// The latest explicit preference overrides inferred style; None removes it.
    pub fn set_preference(&mut self, project: &str, mode: Mode, intent: Intent, style: Option<Style>)
        -> Result<(), AdaptiveError>
    {
        self.writable(project, mode)?;
        self.preferences.retain(|(i,_)| *i != intent);
        if let Some(style) = style { self.preferences.push((intent,style)); }
        Ok(())
    }

    /// One feedback item per response; a correction replaces the existing vote.
    /// No implicit learning from sensitive content, tool outcomes or model claims.
    pub fn record(&mut self, project: &str, mode: Mode, response_id: &str, intent: Intent, feedback: Feedback)
        -> Result<(), AdaptiveError>
    {
        self.writable(project, mode)?;
        if !valid_id(response_id) { return Err(AdaptiveError::InvalidId); }
        if let Some(previous) = self.observations.iter_mut().find(|o| o.id == response_id) {
            if previous.intent != intent { return Err(AdaptiveError::ConflictingIntent); }
            previous.feedback = feedback;
            return Ok(());
        }
        if self.observations.len() >= MAX_FEEDBACK { return Err(AdaptiveError::Capacity); }
        self.observations.push(Observation { id:response_id.into(),intent,feedback });
        Ok(())
    }

    pub fn remove(&mut self, project: &str, mode: Mode, response_id: &str) -> Result<(), AdaptiveError> {
        self.writable(project,mode)?;
        let index = self.observations.iter().position(|o| o.id == response_id).ok_or(AdaptiveError::NotFound)?;
        self.observations.remove(index);
        Ok(())
    }

    pub fn clear(&mut self, project: &str, mode: Mode) -> Result<(), AdaptiveError> {
        self.writable(project,mode)?;
        self.preferences.clear();
        self.observations.clear();
        Ok(())
    }

    /// Only changes presentation style, never correctness checks or permissions.
    /// Current explicit request > saved preference > recent feedback > default.
    /// Temporary mode never consults saved information.
    pub fn recommend(&self, project: &str, mode: Mode, intent: Intent, requested: Option<Style>)
        -> Result<Recommendation, AdaptiveError>
    {
        self.scope(project)?;
        if let Some(style) = requested {
            return Ok(Recommendation {style,basis:Basis::CurrentRequest,observations:0});
        }
        if mode == Mode::Temporary {
            return Ok(Recommendation {style:Style::Standard,basis:Basis::Default,observations:0});
        }
        if let Some((_,style)) = self.preferences.iter().find(|(i,_)| *i == intent) {
            return Ok(Recommendation {style:*style,basis:Basis::ExplicitPreference,observations:0});
        }
        let mut count=0;
        let mut score=0i32;
        for o in self.observations.iter().rev().filter(|o| o.intent==intent).take(RECENT_PER_INTENT) {
            count+=1;
            score += match o.feedback { Feedback::TooLong => -1, Feedback::Appropriate => 0, Feedback::TooShort => 1 };
        }
        let style=if score >= 2 { Style::Detailed } else if score <= -2 { Style::Compact } else { Style::Standard };
        let basis=if count>=2 && style!=Style::Standard {Basis::RecentFeedback} else {Basis::Default};
        Ok(Recommendation {style,basis,observations:count})
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const N: Mode = Mode::Normal;
    const T: Mode = Mode::Temporary;
    const I: Intent = Intent::DocumentExport;
    fn low() -> TaskSignals {
        TaskSignals { stakes: Stakes::Low, multi_step: false,
            conflicting_evidence: false, material_uncertainty: false }
    }

    #[test]
    fn simple_chat_is_direct_and_requested_depth_only_raises_target() {
        let p = plan_depth(Intent::Chat, low(), None, 1);
        assert_eq!(p.required, Depth::Direct);
        assert!(p.minimum_fits && p.target_fits);
        let p = plan_depth(Intent::Chat, low(), Some(Depth::Deep), 2);
        assert_eq!((p.required,p.target),(Depth::Direct,Depth::Deep));
        assert!(p.minimum_fits && !p.target_fits);
        assert!(p.reasons.contains(&DepthReason::RequestedDepth));
    }

    #[test]
    fn risk_and_external_action_floors_cannot_be_downgraded() {
        for intent in [Intent::DeleteData,Intent::WebPublish,Intent::EmailSend,
            Intent::CalendarWrite,Intent::RunCode] {
            let p = plan_depth(intent,low(),Some(Depth::Direct),2);
            assert_eq!(p.required,Depth::Deep);
            assert!(!p.minimum_fits && !p.target_fits);
            assert_eq!(p.required_passes,3);
        }
        let p = plan_depth(Intent::Chat,TaskSignals{stakes:Stakes::High,..low()},
            Some(Depth::Direct),1);
        assert_eq!(p.target,Depth::Deep);
        assert!(!p.minimum_fits);
    }

    #[test]
    fn uncertainty_and_disagreement_raise_depth_monotonically() {
        for signals in [
            TaskSignals{stakes:Stakes::Unknown,..low()},
            TaskSignals{multi_step:true,..low()},
            TaskSignals{material_uncertainty:true,..low()},
        ] {
            assert_eq!(plan_depth(Intent::Chat,signals,None,2).required,Depth::Checked);
        }
        let p=plan_depth(Intent::Research,
            TaskSignals{conflicting_evidence:true,..low()},None,3);
        assert_eq!(p.required,Depth::Deep);
        assert!(p.minimum_fits);
        assert_eq!(plan_depth(Intent::Research,low(),None,0).minimum_fits,false);
    }

    #[test]
    fn presentation_feedback_cannot_reduce_processing_depth() {
        let mut profile=AdaptiveProfile::new("p").unwrap();
        profile.set_preference("p",N,Intent::Research,Some(Style::Compact)).unwrap();
        assert_eq!(profile.recommend("p",N,Intent::Research,None).unwrap().style,Style::Compact);
        assert_eq!(plan_depth(Intent::Research,low(),None,2).required,Depth::Checked);
    }

    #[test]
    fn adaptation_is_intent_specific_and_requires_multiple_votes() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        p.record("p",N,"r1",I,Feedback::TooLong).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Standard);
        p.record("p",N,"r2",I,Feedback::TooLong).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Compact);
        assert_eq!(p.recommend("p",N,Intent::Study,None).unwrap().style,Style::Standard);
        p.record("p",N,"r2",I,Feedback::TooShort).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Standard);
        assert_eq!(p.record("p",N,"r2",Intent::Study,Feedback::TooShort),Err(AdaptiveError::ConflictingIntent));
    }
    #[test]
    fn explicit_choices_and_temporary_mode_override_learning() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        p.set_preference("p",N,I,Some(Style::Detailed)).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().basis,Basis::ExplicitPreference);
        assert_eq!(p.recommend("p",N,I,Some(Style::Compact)).unwrap().basis,Basis::CurrentRequest);
        assert_eq!(p.recommend("p",T,I,None).unwrap().style,Style::Standard);
        assert_eq!(p.record("p",T,"r",I,Feedback::TooLong),Err(AdaptiveError::TemporaryMode));
        assert_eq!(p.recommend("other",N,I,None),Err(AdaptiveError::WrongProject));
        assert_eq!(p.clear("other",N),Err(AdaptiveError::WrongProject));
    }
    #[test]
    fn recent_window_and_removal_are_effective() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        for n in 0..10 {
            p.record("p",N,&format!("r{n}"),I,if n<2 {Feedback::TooLong} else {Feedback::TooShort}).unwrap();
        }
        let r=p.recommend("p",N,I,None).unwrap();
        assert_eq!(r.style,Style::Detailed);
        assert_eq!(r.observations,8);
        p.remove("p",N,"r9").unwrap();
        p.clear("p",N).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().observations,0);
    }
    #[test]
    fn bounded_and_revisable() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        for n in 0..MAX_FEEDBACK {p.record("p",N,&format!("r{n}"),I,Feedback::Appropriate).unwrap();}
        assert_eq!(p.record("p",N,"extra",I,Feedback::TooLong),Err(AdaptiveError::Capacity));
        assert!(p.record("p",N,"r0",I,Feedback::TooShort).is_ok());
        p.remove("p",N,"r0").unwrap();
        assert!(p.record("p",N,"extra",I,Feedback::TooLong).is_ok());
        assert_eq!(p.record("p",N,"../x",I,Feedback::TooLong),Err(AdaptiveError::InvalidId));
    }
}
