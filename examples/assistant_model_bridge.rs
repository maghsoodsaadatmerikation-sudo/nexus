//! Local CLI bridge to the assistant core. No model or network dependency here.
use nexus_constitutional_core::assistant_execution::LocalInput;
use nexus_constitutional_core::assistant_interface::{start, research_with_preflight, research_revision_preflight, AssistantResponse, AssistantSession, InterfaceError};
use nexus_constitutional_core::assistant_adaptive::{plan_depth, Stakes, TaskSignals};
use nexus_constitutional_core::assistant_router::Intent;
use nexus_constitutional_core::assistant_execution::ToolError;
use nexus_constitutional_core::assistant_workflow::StepState;
use nexus_constitutional_core::assistant_language::{input, PLANNER_INSTRUCTION};
use serde::Deserialize;
use nexus_constitutional_core::assistant_review::{ReviewSession, REVIEW_INSTRUCTION};
use serde_json::json;
use nexus_constitutional_core::assistant_research::{Source, RESEARCH_INSTRUCTION};
use std::io::{self, Read};
use nexus_constitutional_core::{DecisionWorkspace, Alternative, Claim, ClaimOrigin, Uncertainty};
use nexus_constitutional_core::assistant_reasoning::{compare, consult, Perspective, COMPARISON_INSTRUCTION, weighted_compare, Criterion, ScoredOption, scenario_analysis, ScenarioOption};

const MAX_INPUT: usize = 196_608;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    user_text: String,
    proposal: String,
    #[serde(default)]
    selected: Option<Selection>,
    #[serde(default)]
    sequence: Vec<Selection>,
    #[serde(default)]
    corrections: Vec<Selection>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Selection {
    Text { step: usize, text: String },
    Numbers { step: usize, values: Vec<f64> },
    Paired { step: usize, before: Vec<f64>, after: Vec<f64> },
    Document { step: usize, title: String, body: String },
    Melody { step: usize, bpm: u16, notes: Vec<nexus_constitutional_core::assistant_creative::Note> },
    ReportFrom { step: usize, source: usize, title: String },
    ReportAll { step: usize, title: String },
    CodePatch { step: usize, original: String, edits: Vec<nexus_constitutional_core::assistant_coding::Edit> },
}

impl Selection {
    fn index(&self) -> usize {
        match self {
            Self::Text { step, .. } | Self::Numbers { step, .. }
            | Self::Paired { step, .. } | Self::Document { step, .. }
            | Self::Melody { step, .. } | Self::ReportFrom { step, .. }
            | Self::ReportAll { step, .. } | Self::CodePatch { step, .. } => *step,
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ReviewRound { answer: String, critique: String }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ReviewRequest { rounds: Vec<ReviewRound> }

fn review_rounds(bytes: &[u8]) -> Result<(), &'static str> {
    let req: ReviewRequest=serde_json::from_slice(bytes).map_err(|_|"invalid review request")?;
    if req.rounds.is_empty() || req.rounds.len()>3 {return Err("review round limit");}
    let mut session=ReviewSession::new(&req.rounds[0].answer,&[]).map_err(|_|"invalid answer")?;
    for (i,round) in req.rounds.iter().enumerate() {
        if i>0 {session.revise(&round.answer).map_err(|_|"invalid revision")?;}
        session.review(&round.critique).map_err(|_|"invalid critique")?;
    }
    let result=json!({"state":session.state(),"findings":session.findings(),
        "revisions":session.revisions(),"independent_verification":false});
    println!("{}",serde_json::to_string(&result).map_err(|_|"output error")?);
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ResearchSource { id: String, label: String, excerpt: String }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ResearchRequest { sources: Vec<ResearchSource>, proposal: String }

fn research_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req: ResearchRequest=serde_json::from_slice(bytes).map_err(|_|"invalid research request")?;
    let sources: Vec<_>=req.sources.iter().map(|s|Source{id:&s.id,label:&s.label,excerpt:&s.excerpt}).collect();
    // The existing host path performs one synthesis, not an independent
    // semantic review. Never advertise additional passes as executed.
    let signals=TaskSignals{stakes:Stakes::Unknown,multi_step:false,
        conflicting_evidence:false,material_uncertainty:false};
    let (report,preflight)=research_with_preflight(&sources,&req.proposal,signals,None,1)
        .map_err(|_|"invalid research evidence")?;
    let result=json!({"kind":"grounded_draft","report":report,
        "evidence_diagnostic":preflight.evidence,"processing_plan":preflight.processing,
        "additional_review_performed":false,"independent_verification":false});
    println!("{}",serde_json::to_string(&result).map_err(|_|"output error")?);
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ResearchRevisionRequest {
    previous: ResearchRequest,
    current: ResearchRequest,
}

// Explicit local host call only. The caller must bind both snapshots to the
// same authenticated scope. No model or HTTP request can select this mode.
fn research_revision_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req: ResearchRevisionRequest=serde_json::from_slice(bytes)
        .map_err(|_|"invalid research revision request")?;
    let previous: Vec<_>=req.previous.sources.iter().map(|s|Source{
        id:&s.id,label:&s.label,excerpt:&s.excerpt}).collect();
    let current: Vec<_>=req.current.sources.iter().map(|s|Source{
        id:&s.id,label:&s.label,excerpt:&s.excerpt}).collect();
    // Two supplied drafts are not evidence of additional review passes.
    let signals=TaskSignals{stakes:Stakes::Unknown,multi_step:false,
        conflicting_evidence:false,material_uncertainty:false};
    let (report,revision)=research_revision_preflight(&previous,&req.previous.proposal,
        &current,&req.current.proposal,signals,None,1)
        .map_err(|_|"invalid research revision evidence")?;
    let result=json!({"kind":"grounded_draft","report":report,
        "evidence_diagnostic":revision.current.evidence,
        "processing_plan":revision.current.processing,
        "evidence_delta":revision.delta,
        "additional_review_performed":false,"independent_verification":false});
    println!("{}",serde_json::to_string(&result).map_err(|_|"output error")?);
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ComparisonRequest {
    question: String,
    alternatives: Vec<String>,
    claims: Vec<String>,
    proposal: String,
}

fn comparison_workspace(question: &str, alternatives: &[String], claims: &[String]) -> Result<DecisionWorkspace, &'static str> {
    let valid = |text: &str, max: usize| !text.trim().is_empty() && text.len() <= max &&
        !text.chars().any(|c| c.is_control());
    if !valid(question, 2048) || !(2..=6).contains(&alternatives.len())
        || claims.len() > 12 || alternatives.iter().any(|s| !valid(s, 512))
        || claims.iter().any(|s| !valid(s, 1024)) {
        return Err("comparison input limit");
    }
    let mut workspace = DecisionWorkspace::new("local-comparison", question);
    let mut unique = std::collections::BTreeSet::new();
    for (i, label) in alternatives.iter().cloned().enumerate() {
        if !unique.insert(label.trim().to_owned()) { return Err("duplicate alternative"); }
        workspace.add_alternative(Alternative { id: format!("a{}", i+1), label, consequences: vec![] });
    }
    for (i, text) in claims.iter().cloned().enumerate() {
        workspace.add_claim(Claim { id: format!("c{}", i+1), text,
            origin: ClaimOrigin::Human, uncertainty: Uncertainty::Unknown });
    }
    Ok(workspace)
}

fn comparison_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req: ComparisonRequest = serde_json::from_slice(bytes).map_err(|_| "invalid comparison request")?;
    let workspace=comparison_workspace(&req.question,&req.alternatives,&req.claims)?;
    let report = compare(&workspace, &req.proposal).map_err(|_| "invalid comparison links")?;
    println!("{}", serde_json::to_string(&json!({"kind":"comparison_draft","report":report,
        "claims":workspace.claims,"independent_verification":false,"decision_made":false}))
        .map_err(|_| "output error")?);
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ConsultationRequest {
    question: String,
    alternatives: Vec<String>,
    claims: Vec<String>,
    primary: String,
    secondary: String,
}

fn consultation_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req: ConsultationRequest=serde_json::from_slice(bytes).map_err(|_|"invalid consultation request")?;
    let workspace=comparison_workspace(&req.question,&req.alternatives,&req.claims)?;
    let perspectives=[Perspective{id:"primary",proposal:&req.primary},
        Perspective{id:"secondary",proposal:&req.secondary}];
    let report=consult(&workspace,&perspectives).map_err(|_|"invalid consultation links")?;
    // Two proposed perspectives are not two completed semantic review stages.
    // Unknown stakes remain conservative; omitted links are uncertainty, not dissent.
    let signals=TaskSignals {
        stakes:Stakes::Unknown, multi_step:false,
        conflicting_evidence:report.relations.iter().any(|r|r.directional_disagreement),
        material_uncertainty:report.unexamined_pairs>0 ||
            report.relations.iter().any(|r|!r.omitted_perspectives.is_empty() ||
                !r.inconclusive_perspectives.is_empty()),
    };
    // Use the existing evidence-comparison depth floor, not the action router.
    // The local path can produce drafts but has no completed semantic review.
    let processing=plan_depth(Intent::Research,signals,None,1);
    println!("{}",serde_json::to_string(&json!({"kind":"consultation_draft","report":report,
        "processing_plan":processing,"additional_review_performed":false,
        "decision_made":false,"independent_verification":false})).map_err(|_|"output error")?);
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct WeightedRequest { criteria: Vec<Criterion>, options: Vec<ScoredOption> }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ScenarioRequest {
    unit: String, scenarios: Vec<String>, options: Vec<ScenarioOption>,
    probabilities: Option<Vec<u32>>,
}

fn scenario_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req:ScenarioRequest=serde_json::from_slice(bytes).map_err(|_|"invalid scenario input")?;
    let report=scenario_analysis(&req.unit,&req.scenarios,&req.options,req.probabilities.as_deref())
        .map_err(|_|"invalid scenarios or outcomes")?;
    println!("{}",serde_json::to_string(&json!({"kind":"scenario_analysis","report":report,
        "decision_made":false,"independent_verification":false})).map_err(|_|"output error")?);
    Ok(())
}

fn weighted_report(bytes: &[u8]) -> Result<(), &'static str> {
    let req:WeightedRequest=serde_json::from_slice(bytes).map_err(|_|"invalid weighted input")?;
    let report=weighted_compare(&req.criteria,&req.options).map_err(|_|"invalid criteria or scores")?;
    println!("{}",serde_json::to_string(&json!({"kind":"weighted_comparison","report":report,
        "decision_made":false,"independent_verification":false})).map_err(|_|"output error")?);
    Ok(())
}

fn apply(selected: Selection, session: &mut AssistantSession) -> Result<(), InterfaceError> {
    match selected {
                    Selection::Text { step, text } => {
                        session.submit(step, LocalInput::Text(&text)).map(|_| ())
                    }
                    Selection::Numbers { step, values } => {
                        session.submit(step, LocalInput::Numbers(&values)).map(|_| ())
                    }
                    Selection::Paired { step, before, after } => {
                        session.submit(step, LocalInput::Paired { before:&before, after:&after }).map(|_| ())
                    }
                    Selection::Document { step, title, body } => {
                        session.submit(step, LocalInput::Document {title:&title, body:&body}).map(|_| ())
                    }
                    Selection::Melody { step, bpm, notes } => {
                        session.submit(step, LocalInput::Melody {bpm, notes:&notes}).map(|_| ())
                    }
                    Selection::CodePatch { step, original, edits } => {
                        session.submit(step, LocalInput::CodePatch {original:&original,edits:&edits}).map(|_| ())
                    }
                    Selection::ReportFrom { step, source, title } => {
                        session.report_from(step, source, &title).map(|_| ())
                    }
                    Selection::ReportAll { step, title } => {
                        session.report_all(step, &title).map(|_| ())
                    }
    }
}

// Stable, content-free diagnostics. Never echo user data or adapter internals.
fn error_code(error: &InterfaceError) -> &'static str {
    match error {
        InterfaceError::MissingDependencyOutput => "missing_dependency_output",
        InterfaceError::InvalidDependency => "invalid_dependency",
        InterfaceError::UnsupportedDependencyOutput => "unsupported_dependency_output",
        InterfaceError::CombinedReportTooLarge => "report_too_large",
        InterfaceError::Tool(ToolError::InputMismatch) => "input_mismatch",
        InterfaceError::Tool(ToolError::InputLimit) => "input_limit",
        InterfaceError::Tool(ToolError::InvalidNumber) => "invalid_number",
        InterfaceError::Tool(ToolError::Patch(_)) => "patch_rejected",
        InterfaceError::Tool(ToolError::Science(_)) => "scientific_input_rejected",
        InterfaceError::Tool(ToolError::Creative(_)) => "artifact_input_rejected",
        _ => "local_operation_rejected",
    }
}

fn run() -> Result<(), &'static str> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() == 1 && args[0] == "--instruction" {
        println!("{PLANNER_INSTRUCTION}");
        return Ok(());
    }
    if args.len()==1 && args[0]=="--review-instruction" {
        println!("{REVIEW_INSTRUCTION}");
        return Ok(());
    }
    if args.len()==1 && args[0]=="--research-instruction" {
        println!("{RESEARCH_INSTRUCTION}");
        return Ok(());
    }
    if args.len()==1 && args[0]=="--comparison-instruction" {
        println!("{COMPARISON_INSTRUCTION}");
        return Ok(());
    }
    let scenario=args.len()==1 && args[0]=="--scenario-analysis";
    let weighted=args.len()==1 && args[0]=="--weighted-compare";
    let comparison=args.len()==1 && args[0]=="--compare";
    let consultation=args.len()==1 && args[0]=="--consult";
    let research=args.len()==1 && args[0]=="--research";
    let research_revision=args.len()==1 && args[0]=="--research-revision";
    let review=args.len()==1 && args[0]=="--review";
    // Host-only opt-in flag; never accepted from a model proposal or HTTP body.
    let recover=args.len()==1 && args[0]=="--recover-local";
    let independent=recover || (args.len()==1 && args[0]=="--continue-independent");
    if !args.is_empty() && !review && !research && !research_revision && !independent && !comparison && !consultation && !weighted && !scenario { return Err("unsupported arguments"); }
    let mut bytes = Vec::new();
    io::stdin().lock().take((MAX_INPUT + 1) as u64).read_to_end(&mut bytes)
        .map_err(|_| "input error")?;
    if bytes.len() > MAX_INPUT { return Err("input limit"); }
    if review {return review_rounds(&bytes);}
    if research {return research_report(&bytes);}
    if research_revision {return research_revision_report(&bytes);}
    if comparison {return comparison_report(&bytes);}
    if consultation {return consultation_report(&bytes);}
    if weighted {return weighted_report(&bytes);}
    if scenario {return scenario_report(&bytes);}
    let req: Request = serde_json::from_slice(&bytes).map_err(|_| "invalid request")?;
    input(&req.user_text).map_err(|_| "invalid user request")?;
    if req.sequence.len() > 32 || req.corrections.len() > 32
        || (!recover && !req.corrections.is_empty())
        || (req.selected.is_some() && !req.sequence.is_empty()) {
        return Err("invalid local execution sequence");
    }
    let result = match start(&req.proposal).map_err(|_| "invalid model proposal")? {
        AssistantResponse::Clarification(q) => {
            if req.selected.is_some() || !req.sequence.is_empty() || !req.corrections.is_empty() { return Err("clarification cannot execute"); }
            json!({"kind":"clarification","question":q})
        }
        AssistantResponse::Session(mut session) => {
            // Merely proposing a workflow never executes any step.
            // The entire explicit host-selected sequence is supplied separately.
            // Strict mode retains fail-fast semantics. Host opt-in can sort
            // selected operations topologically and preserve independent results.
            let mut selections: Vec<_> = req.selected.into_iter().chain(req.sequence).collect();
            if independent {
                let count = session.view().map_err(|_| "invalid workflow state")?.len();
                selections.sort_by_key(Selection::index);
                if selections.iter().any(|s| s.index() >= count)
                    || selections.windows(2).any(|s| s[0].index() == s[1].index()) {
                    return Err("invalid or duplicate selected step");
                }
            }
            // Corrections are supplied by the trusted host, not inferred from a
            // model's workflow. Only one same-operation correction per step.
            let mut corrections = std::collections::BTreeMap::new();
            for correction in req.corrections {
                let index = correction.index();
                let original = selections.iter().find(|s| s.index()==index)
                    .ok_or("correction without original selection")?;
                if std::mem::discriminant(original) != std::mem::discriminant(&correction)
                    || corrections.insert(index, correction).is_some() {
                    return Err("invalid or duplicate correction");
                }
            }
            let mut diagnostics = Vec::new();
            let mut execution_order = Vec::new();
            // The first pass completes independent work before retrying rejected
            // inputs. A deferred correction leaves the original step pending.
            // Its dependent selections are retained for the second pass.
            let mut deferred: Vec<(Selection, Option<usize>)> = Vec::new();
            for selected in selections {
                let index = selected.index();
                if independent {
                    let state = session.view().map_err(|_| "invalid workflow state")?[index].state;
                    if state == StepState::WaitingForDependencies {
                        deferred.push((selected, None));
                        continue;
                    }
                    if state != StepState::ReadyForReview { continue; }
                }
                execution_order.push(json!({"step":index,"attempt":1}));
                if let Err(error) = apply(selected, &mut session) {
                    let reason = error_code(&error);
                    if !independent { return Err(reason); }
                    let diag_index=diagnostics.len();
                    diagnostics.push(json!({"step":index,"attempt":1,"reason":reason,"corrected":false}));
                    // Capability, authorization and dependency failures are not
                    // retryable. Only explicitly corrected local input errors.
                    let retryable=matches!(&error,
                        InterfaceError::Tool(ToolError::InputMismatch | ToolError::InputLimit |
                            ToolError::InvalidNumber | ToolError::Patch(_) | ToolError::Science(_) |
                            ToolError::Creative(_)) | InterfaceError::CombinedReportTooLarge);
                    if retryable {
                        if let Some(correction)=corrections.remove(&index) {
                            deferred.push((correction,Some(diag_index)));
                            continue;
                        }
                    }
                    session.abandon(index).map_err(|_|"could not record failed step")?;
                }
            }
            // Only deferred steps are reconsidered. Successfully completed
            // steps are never replayed, and unavailable steps are never called.
            deferred.sort_by_key(|(selection,_)|selection.index());
            for (selection,prior_diagnostic) in deferred {
                let index=selection.index();
                if session.view().map_err(|_|"invalid workflow state")?[index].state!=StepState::ReadyForReview {
                    continue;
                }
                let attempt=if prior_diagnostic.is_some(){2}else{1};
                execution_order.push(json!({"step":index,"attempt":attempt}));
                match apply(selection,&mut session) {
                    Ok(()) => {
                        if let Some(i)=prior_diagnostic { diagnostics[i]["corrected"]=json!(true); }
                    },
                    Err(error) => {
                        diagnostics.push(json!({"step":index,"attempt":attempt,"reason":error_code(&error),"corrected":false}));
                        session.abandon(index).map_err(|_|"could not record failed step")?;
                    }
                }
            }
            let view = session.view().map_err(|_| "invalid workflow state")?;
            let summary = session.summary().map_err(|_| "invalid workflow summary")?;
            let mut result = json!({"kind":"workflow","steps":view,"summary":summary});
            if independent {
                result["diagnostics"] = json!(diagnostics);
                result["unused_corrections"] = json!(corrections.keys().collect::<Vec<_>>());
                result["execution_order"] = json!(execution_order);
            }
            result
        }
    };
    println!("{}", serde_json::to_string(&result).map_err(|_| "output error")?);
    Ok(())
}

fn main() {
    if let Err(message) = run() {
        eprintln!("{message}");
        std::process::exit(1);
    }
}
