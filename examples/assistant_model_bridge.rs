//! Local CLI bridge to the assistant core. No model or network dependency here.
use nexus_constitutional_core::assistant_execution::LocalInput;
use nexus_constitutional_core::assistant_interface::{start, AssistantResponse};
use nexus_constitutional_core::assistant_language::{input, PLANNER_INSTRUCTION};
use serde::Deserialize;
use serde_json::json;
use std::io::{self, Read};

const MAX_INPUT: usize = 196_608;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    user_text: String,
    proposal: String,
    #[serde(default)]
    selected: Option<Selection>,
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Selection {
    Text { step: usize, text: String },
    Numbers { step: usize, values: Vec<f64> },
    Document { step: usize, title: String, body: String },
    Melody { step: usize, bpm: u16, notes: Vec<nexus_constitutional_core::assistant_creative::Note> },
}

fn run() -> Result<(), &'static str> {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.len() == 1 && args[0] == "--instruction" {
        println!("{PLANNER_INSTRUCTION}");
        return Ok(());
    }
    if !args.is_empty() { return Err("unsupported arguments"); }
    let mut bytes = Vec::new();
    io::stdin().lock().take((MAX_INPUT + 1) as u64).read_to_end(&mut bytes)
        .map_err(|_| "input error")?;
    if bytes.len() > MAX_INPUT { return Err("input limit"); }
    let req: Request = serde_json::from_slice(&bytes).map_err(|_| "invalid request")?;
    input(&req.user_text).map_err(|_| "invalid user request")?;
    let result = match start(&req.proposal).map_err(|_| "invalid model proposal")? {
        AssistantResponse::Clarification(q) => {
            if req.selected.is_some() { return Err("clarification cannot execute"); }
            json!({"kind":"clarification","question":q})
        }
        AssistantResponse::Session(mut session) => {
            // Merely proposing a workflow never executes any step.
            // Only explicit host-selected local input may execute one step.
            if let Some(selected) = req.selected {
                match selected {
                    Selection::Text { step, text } => {
                        session.submit(step, LocalInput::Text(&text)).map_err(|_| "local tool rejected input")?;
                    }
                    Selection::Numbers { step, values } => {
                        session.submit(step, LocalInput::Numbers(&values)).map_err(|_| "local tool rejected input")?;
                    }
                    Selection::Document { step, title, body } => {
                        session.submit(step, LocalInput::Document {title:&title, body:&body}).map_err(|_| "local tool rejected input")?;
                    }
                    Selection::Melody { step, bpm, notes } => {
                        session.submit(step, LocalInput::Melody {bpm, notes:&notes}).map_err(|_| "local tool rejected input")?;
                    }
                }
            }
            let view = session.view().map_err(|_| "invalid workflow state")?;
            json!({"kind":"workflow","steps":view})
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
