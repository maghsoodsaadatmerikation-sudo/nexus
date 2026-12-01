//! Runnable local integration witness; no model, credentials or network needed.
//! cargo run --example assistant_local_demo
use nexus_constitutional_core::assistant_execution::LocalInput;
use nexus_constitutional_core::assistant_interface::{start, AssistantResponse};

fn main() -> Result<(), String> {
    let proposal = r#"{"kind":"workflow","steps":[{"intent":"read_file","depends_on":[]},{"intent":"analyze_data","depends_on":[0]}]}"#;
    let mut session = match start(proposal).map_err(|e| format!("{e:?}"))? {
        AssistantResponse::Session(s) => s,
        AssistantResponse::Clarification(_) => return Err("unexpected clarification".into()),
    };
    session.submit(0, LocalInput::Text("sample: 10, 20, 30")).map_err(|e| format!("{e:?}"))?;
    // The host explicitly supplies the selected numeric data. This example does
    // not imply automatic extraction from the previous text or model planning.
    session.submit(1, LocalInput::Numbers(&[10.,20.,30.])).map_err(|e| format!("{e:?}"))?;
    let result = session.view().map_err(|e| format!("{e:?}"))?;
    println!("{}", serde_json::to_string_pretty(&result).map_err(|e| e.to_string())?);
    Ok(())
}
