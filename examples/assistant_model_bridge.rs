//! Local CLI bridge to the assistant core. No model or network dependency here.
use nexus_constitutional_core::assistant_execution::LocalInput;
use nexus_constitutional_core::assistant_interface::{start, AssistantResponse};
use nexus_constitutional_core::assistant_workflow::StepState;
use nexus_constitutional_core::assistant_language::{input, PLANNER_INSTRUCTION};
use serde::Deserialize;
use nexus_constitutional_core::assistant_review::{ReviewSession, REVIEW_INSTRUCTION};
use serde_json::json;
use nexus_constitutional_core::assistant_research::{ground, Source, RESEARCH_INSTRUCTION};
use std::io::{self, Read};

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
    let report=ground(&sources,&req.proposal).map_err(|_|"invalid research citations")?;
    let result=json!({"kind":"grounded_draft","report":report,"independent_verification":false});
    println!("{}",serde_json::to_string(&result).map_err(|_|"output error")?);
    Ok(())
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
    let research=args.len()==1 && args[0]=="--research";
    let review=args.len()==1 && args[0]=="--review";
    // Host-only opt-in flag; never accepted from a model proposal or HTTP body.
    let independent=args.len()==1 && args[0]=="--continue-independent";
    if !args.is_empty() && !review && !research && !independent { return Err("unsupported arguments"); }
    let mut bytes = Vec::new();
    io::stdin().lock().take((MAX_INPUT + 1) as u64).read_to_end(&mut bytes)
        .map_err(|_| "input error")?;
    if bytes.len() > MAX_INPUT { return Err("input limit"); }
    if review {return review_rounds(&bytes);}
    if research {return research_report(&bytes);}
    let req: Request = serde_json::from_slice(&bytes).map_err(|_| "invalid request")?;
    input(&req.user_text).map_err(|_| "invalid user request")?;
    if req.sequence.len() > 32 || (req.selected.is_some() && !req.sequence.is_empty()) {
        return Err("invalid local execution sequence");
    }
    let result = match start(&req.proposal).map_err(|_| "invalid model proposal")? {
        AssistantResponse::Clarification(q) => {
            if req.selected.is_some() || !req.sequence.is_empty() { return Err("clarification cannot execute"); }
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
            for selected in selections {
                let index = selected.index();
                if independent {
                    let state = session.view().map_err(|_| "invalid workflow state")?[index].state;
                    // Dependencies must succeed; an absent selection stays pending.
                    // Unavailable/external tools never receive their supplied input.
                    if state != StepState::ReadyForReview { continue; }
                }
                let attempt = match selected {
                    Selection::Text { step, text } => {
                        session.submit(step, LocalInput::Text(&text)).map(|_| ()).map_err(|_| "local tool rejected input")
                    }
                    Selection::Numbers { step, values } => {
                        session.submit(step, LocalInput::Numbers(&values)).map(|_| ()).map_err(|_| "local tool rejected input")
                    }
                    Selection::Paired { step, before, after } => {
                        session.submit(step, LocalInput::Paired { before:&before, after:&after }).map(|_| ()).map_err(|_| "paired analysis rejected input")
                    }
                    Selection::Document { step, title, body } => {
                        session.submit(step, LocalInput::Document {title:&title, body:&body}).map(|_| ()).map_err(|_| "local tool rejected input")
                    }
                    Selection::Melody { step, bpm, notes } => {
                        session.submit(step, LocalInput::Melody {bpm, notes:&notes}).map(|_| ()).map_err(|_| "local tool rejected input")
                    }
                    Selection::CodePatch { step, original, edits } => {
                        session.submit(step, LocalInput::CodePatch {original:&original,edits:&edits}).map(|_| ()).map_err(|_| "source patch rejected")
                    }
                    Selection::ReportFrom { step, source, title } => {
                        session.report_from(step, source, &title).map(|_| ()).map_err(|_| "local report rejected dependency")
                    }
                    Selection::ReportAll { step, title } => {
                        session.report_all(step, &title).map(|_| ()).map_err(|_| "combined report rejected dependencies")
                    }
                };
                if let Err(message) = attempt {
                    if !independent { return Err(message); }
                    // A rejected local operation has no successful output.
                    // Mark it failed; the graph blocks descendants automatically.
                    // Never retry, substitute a tool, or grant authority.
                    session.abandon(index).map_err(|_| "could not record failed step")?;
                }
            }
            let view = session.view().map_err(|_| "invalid workflow state")?;
            let summary = session.summary().map_err(|_| "invalid workflow summary")?;
            json!({"kind":"workflow","steps":view,"summary":summary})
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
