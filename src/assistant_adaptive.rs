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

/// Estimates are trusted-host inputs for the exact proposed route and task,
/// not model-generated quality scores or observed execution receipts.
/// Cost is in millionths of a host-chosen common currency.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RouteEstimate {
    pub capability: crate::assistant_router::Capability,
    pub depth: Depth,
    pub latency_ms: Option<u64>,
    pub cost_microunits: Option<u64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RouteBudget {
    pub max_latency_ms: u64,
    pub max_cost_microunits: u64,
    pub require_generative: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RouteExclusion { NotEligible, MissingEstimate, BelowRequiredDepth, StageBudget,
    NonGenerative, LatencyBudget, CostBudget }

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct RouteAssessment {
    pub capability: crate::assistant_router::Capability,
    pub depth: Depth,
    pub boundary: Option<crate::assistant_router::Boundary>,
    pub latency_ms: Option<u64>,
    pub cost_microunits: Option<u64>,
    pub exclusions: Vec<RouteExclusion>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct BalancePlan {
    pub depth: DepthPlan,
    pub routes: Vec<RouteAssessment>,
    /// Indices of feasible routes not dominated by another feasible route
    /// on depth (higher, capped at target), latency and cost (lower).
    pub frontier: Vec<usize>,
    /// True if no feasible route can reach the requested target depth.
    pub target_unavailable: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BalanceError { TooManyRoutes, DuplicateRoute }

/// Pure planning only. Recompute the router's eligibility from host-observed
/// availability; preserve its approval boundaries. Missing estimates never
/// become zero. Return trade-offs, not an automatic winner or authorization.
/// A route's declared depth is a host estimate, not proof of actual checks.
pub fn balance_routes(intent: Intent, signals: TaskSignals, requested: Option<Depth>,
    available_passes: u8, available: &[crate::assistant_router::Capability],
    local_only: bool, estimates: &[RouteEstimate], budget: RouteBudget)
    -> Result<BalancePlan, BalanceError>
{
    use crate::assistant_router::{plan, Capability};
    if estimates.len() > 54 { return Err(BalanceError::TooManyRoutes); }
    let depth = plan_depth(intent, signals, requested, available_passes);
    let eligible = plan(intent, available, local_only);
    let mut routes: Vec<RouteAssessment> = Vec::new();
    for e in estimates {
        if routes.iter().any(|r| r.capability == e.capability && r.depth == e.depth) {
            return Err(BalanceError::DuplicateRoute);
        }
        let boundary = eligible.candidates.iter().find(|c| c.capability == e.capability)
            .map(|c| c.boundary);
        let mut exclusions = Vec::new();
        if boundary.is_none() { exclusions.push(RouteExclusion::NotEligible); }
        if e.latency_ms.is_none() || e.cost_microunits.is_none() {
            exclusions.push(RouteExclusion::MissingEstimate);
        }
        if e.depth < depth.required { exclusions.push(RouteExclusion::BelowRequiredDepth); }
        if passes(e.depth) > available_passes { exclusions.push(RouteExclusion::StageBudget); }
        if budget.require_generative && !matches!(e.capability, Capability::LocalModel |
            Capability::RemoteModel | Capability::VisionModel | Capability::ImageGenerator) {
            exclusions.push(RouteExclusion::NonGenerative);
        }
        if e.latency_ms.is_some_and(|v| v > budget.max_latency_ms) {
            exclusions.push(RouteExclusion::LatencyBudget);
        }
        if e.cost_microunits.is_some_and(|v| v > budget.max_cost_microunits) {
            exclusions.push(RouteExclusion::CostBudget);
        }
        routes.push(RouteAssessment { capability: e.capability, depth: e.depth, boundary,
            latency_ms: e.latency_ms, cost_microunits: e.cost_microunits, exclusions });
    }
    let feasible: Vec<usize> = (0..routes.len()).filter(|&i| routes[i].exclusions.is_empty()).collect();
    let target_unavailable = !feasible.iter().any(|&i| routes[i].depth >= depth.target);
    let frontier = feasible.iter().copied().filter(|&i| {
        let a = &routes[i];
        let ad = a.depth.min(depth.target);
        !feasible.iter().copied().any(|j| {
            let b = &routes[j];
            let bd = b.depth.min(depth.target);
            bd >= ad && b.latency_ms <= a.latency_ms && b.cost_microunits <= a.cost_microunits &&
                (bd > ad || b.latency_ms < a.latency_ms || b.cost_microunits < a.cost_microunits)
        })
    }).collect();
    Ok(BalancePlan { depth, routes, frontier, target_unavailable })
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
    fn balance_keeps_tradeoffs_and_removes_dominated_routes() {
        use crate::assistant_router::Capability::*;
        let e = [
            RouteEstimate{capability:LocalModel,depth:Depth::Direct,latency_ms:Some(20),cost_microunits:Some(0)},
            RouteEstimate{capability:RemoteModel,depth:Depth::Direct,latency_ms:Some(40),cost_microunits:Some(1)},
            RouteEstimate{capability:RemoteModel,depth:Depth::Deep,latency_ms:Some(60),cost_microunits:Some(2)},
        ];
        let b=RouteBudget{max_latency_ms:100,max_cost_microunits:2,require_generative:true};
        let p=balance_routes(Intent::Chat,low(),Some(Depth::Deep),3,
            &[LocalModel,RemoteModel],false,&e,b).unwrap();
        assert_eq!(p.frontier,vec![0,2]);
        assert!(!p.target_unavailable);
        assert_eq!(p.routes[2].boundary,Some(crate::assistant_router::Boundary::ExternalModelReview));
        let p=balance_routes(Intent::Chat,low(),Some(Depth::Deep),3,
            &[LocalModel,RemoteModel],true,&e,b).unwrap();
        assert_eq!(p.frontier,vec![0]);
        assert!(p.target_unavailable);
        assert!(p.routes[2].exclusions.contains(&RouteExclusion::NotEligible));
    }

    #[test]
    fn balance_never_substitutes_guide_or_assumes_missing_estimates_are_free() {
        use crate::assistant_router::Capability::*;
        let e=[
            RouteEstimate{capability:LocalGuide,depth:Depth::Direct,latency_ms:Some(1),cost_microunits:Some(0)},
            RouteEstimate{capability:LocalModel,depth:Depth::Direct,latency_ms:Some(5),cost_microunits:None},
            RouteEstimate{capability:RemoteModel,depth:Depth::Deep,latency_ms:Some(100),cost_microunits:Some(1)},
        ];
        let b=RouteBudget{max_latency_ms:50,max_cost_microunits:0,require_generative:true};
        let p=balance_routes(Intent::Chat,low(),None,1,&[LocalGuide,LocalModel,RemoteModel],false,&e,b).unwrap();
        assert!(p.frontier.is_empty());
        assert!(p.target_unavailable);
        assert!(p.routes[0].exclusions.contains(&RouteExclusion::NonGenerative));
        assert!(p.routes[1].exclusions.contains(&RouteExclusion::MissingEstimate));
        assert!(p.routes[2].exclusions.contains(&RouteExclusion::StageBudget));
        assert!(p.routes[2].exclusions.contains(&RouteExclusion::LatencyBudget));
        assert!(p.routes[2].exclusions.contains(&RouteExclusion::CostBudget));
        assert_eq!(balance_routes(Intent::Chat,low(),None,1,&[LocalGuide],false,&[e[0],e[0]],b),
            Err(BalanceError::DuplicateRoute));
    }

    #[test]
    fn balance_cannot_trade_away_sensitive_action_depth_or_boundary() {
        use crate::assistant_router::{Capability::EmailConnector,Boundary};
        let e=[
            RouteEstimate{capability:EmailConnector,depth:Depth::Direct,latency_ms:Some(1),cost_microunits:Some(0)},
            RouteEstimate{capability:EmailConnector,depth:Depth::Deep,latency_ms:Some(2),cost_microunits:Some(0)},
        ];
        let b=RouteBudget{max_latency_ms:10,max_cost_microunits:0,require_generative:false};
        let p=balance_routes(Intent::EmailSend,low(),Some(Depth::Direct),3,&[EmailConnector],false,&e,b).unwrap();
        assert_eq!(p.frontier,vec![1]);
        assert!(p.routes[0].exclusions.contains(&RouteExclusion::BelowRequiredDepth));
        assert_eq!(p.routes[1].boundary,Some(Boundary::ExternalWriteApproval));
        assert!(balance_routes(Intent::EmailSend,low(),None,2,&[EmailConnector],false,&e,b).unwrap().frontier.is_empty());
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
