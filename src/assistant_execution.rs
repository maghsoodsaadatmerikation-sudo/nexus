//! Actual bounded local tool execution, separate from model proposals.
//! This first adapter set performs no filesystem, network or external writes.
use crate::assistant_router::{plan, Boundary, Capability, Intent};
use crate::assistant_workflow::{Outcome, StepState, Workflow, WorkflowError};
use serde::Serialize;
use crate::assistant_coding::{patch, Edit, PatchResult, PatchError};
use crate::assistant_science::{paired_sign, PairedResult, ScienceError};
use crate::assistant_creative::{document, midi, Artifact, CreativeError, Note};
use crate::assistant_media::{png_header, pcm_wav, MediaError, MediaInfo};

const MAX_TEXT_BYTES: usize = 128 * 1024;
const MAX_VALUES: usize = 5000;

#[derive(Debug)]
pub enum LocalInput<'a> {
    /// User-selected text already in memory, not a path or URL.
    Text(&'a str),
    /// A finite numeric series selected by the host.
    Numbers(&'a [f64]),
    Paired { before: &'a [f64], after: &'a [f64] },
    /// User-selected bytes; header inspection only, no vision inference.
    Png(&'a [u8]),
    /// User-selected PCM WAV bytes; metadata only, no transcription.
    Wav(&'a [u8]),
    Document { title: &'a str, body: &'a str },
    Melody { bpm: u16, notes: &'a [Note] },
    CodePatch { original: &'a str, edits: &'a [Edit] },
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum LocalOutput {
    Text { content: String, bytes: usize },
    Statistics { count: usize, min: f64, max: f64, mean: f64 },
    Media { info: MediaInfo },
    PairedStatistics { result: PairedResult },
    Artifact { artifact: Artifact },
    CodePatch { result: PatchResult },
}

#[derive(Debug, PartialEq, Eq)]
pub enum ToolError {
    UnknownStep,
    NotReady,
    CapabilityUnavailable,
    UnsupportedAdapter,
    InputMismatch,
    InputLimit,
    InvalidNumber,
    Science(ScienceError),
    Patch(PatchError),
    Media(MediaError),
    Creative(CreativeError),
    Workflow(WorkflowError),
}

/// Private outcomes cannot be deserialized from model output.
/// Results live only in this process; there is no persistence or automatic retry.
pub struct LocalSession {
    workflow: Workflow,
    outcomes: Vec<Outcome>,
    outputs: Vec<Option<LocalOutput>>,
    local_only: bool,
}

impl LocalSession {
    pub fn new(workflow: Workflow, local_only: bool) -> Self {
        let n = workflow.steps().len();
        Self {
            workflow,
            outcomes: vec![Outcome::Pending; n],
            outputs: (0..n).map(|_| None).collect(),
            local_only,
        }
    }

    pub fn states(&self) -> Result<Vec<StepState>, ToolError> {
        self.workflow.states(&self.outcomes).map_err(ToolError::Workflow)
    }

    pub fn dependencies(&self, index: usize) -> Option<&[usize]> {
        self.workflow.steps().get(index).map(|s| s.depends_on.as_slice())
    }

    pub fn output(&self, index: usize) -> Option<&LocalOutput> {
        self.outputs.get(index).and_then(Option::as_ref)
    }

    /// The caller must be a trusted host and supply only user-selected input.
    /// No approval can be granted here. Only the listed in-memory adapters are
    /// implemented; even if other capabilities are reported present, this engine
    /// refuses them. Existing external authorization must not be bypassed.
    pub fn execute(&mut self, index: usize, capability: Capability,
        input: LocalInput<'_>, currently_available: &[Capability])
        -> Result<&LocalOutput, ToolError>
    {
        let step = self.workflow.steps().get(index).ok_or(ToolError::UnknownStep)?;
        if self.states()?[index] != StepState::ReadyForReview {
            return Err(ToolError::NotReady);
        }
        let current = plan(step.plan.intent, currently_available, self.local_only);
        let allowed = |c: &crate::assistant_router::Candidate| {
            c.capability == capability && c.boundary == Boundary::LocalDraft
        };
        if !current.candidates.iter().any(allowed)
            || !step.plan.candidates.iter().any(allowed) {
            return Err(ToolError::CapabilityUnavailable);
        }
        let result = match (step.plan.intent, capability, input) {
            (Intent::ReadFile, Capability::LocalFiles, LocalInput::Text(text)) => read_text(text),
            (Intent::ReadFile, Capability::LocalFiles, LocalInput::Png(bytes)) => png_header(bytes).map(|info| LocalOutput::Media { info }).map_err(ToolError::Media),
            (Intent::ReadFile, Capability::LocalFiles, LocalInput::Wav(bytes)) => pcm_wav(bytes).map(|info| LocalOutput::Media { info }).map_err(ToolError::Media),
            (Intent::AnalyzeData, Capability::LocalData, LocalInput::Numbers(values)) => statistics(values),
            (Intent::AnalyzeData, Capability::LocalData, LocalInput::Paired { before, after }) => paired_sign(before,after).map(|result| LocalOutput::PairedStatistics { result }).map_err(ToolError::Science),
            (Intent::DocumentExport, Capability::DocumentRenderer, LocalInput::Document { title, body }) => document(title,body).map(|artifact| LocalOutput::Artifact { artifact }).map_err(ToolError::Creative),
            (Intent::Music, Capability::MusicLab, LocalInput::Melody { bpm, notes }) => midi(bpm,notes).map(|artifact| LocalOutput::Artifact { artifact }).map_err(ToolError::Creative),
            (Intent::CodeEdit, Capability::LocalCodeEditor, LocalInput::CodePatch { original, edits }) => patch(original,edits).map(|result| LocalOutput::CodePatch { result }).map_err(ToolError::Patch),
            (Intent::CodeEdit, Capability::LocalCodeEditor, _) => Err(ToolError::InputMismatch),
            (Intent::DocumentExport, Capability::DocumentRenderer, _) | (Intent::Music, Capability::MusicLab, _) => Err(ToolError::InputMismatch),
            (Intent::ReadFile, Capability::LocalFiles, _)
            | (Intent::AnalyzeData, Capability::LocalData, _) => Err(ToolError::InputMismatch),
            _ => Err(ToolError::UnsupportedAdapter),
        };
        // Input or adapter errors do not advance the workflow. A host can
        // correct the input or explicitly abandon the current step.
        let result = result?;
        self.outputs[index] = Some(result);
        self.outcomes[index] = Outcome::Succeeded;
        self.outputs[index].as_ref().ok_or(ToolError::NotReady)
    }

    /// Explicit trusted-host abandonment, not a model instruction.
    pub fn abandon(&mut self, index: usize) -> Result<(), ToolError> {
        if self.states()?.get(index) != Some(&StepState::ReadyForReview) {
            return Err(ToolError::NotReady);
        }
        self.outcomes[index] = Outcome::Failed;
        Ok(())
    }
}

fn read_text(text: &str) -> Result<LocalOutput, ToolError> {
    if text.len() > MAX_TEXT_BYTES { return Err(ToolError::InputLimit); }
    Ok(LocalOutput::Text { content: text.to_owned(), bytes: text.len() })
}

fn statistics(values: &[f64]) -> Result<LocalOutput, ToolError> {
    if values.is_empty() || values.len() > MAX_VALUES { return Err(ToolError::InputLimit); }
    if values.iter().any(|v| !v.is_finite()) { return Err(ToolError::InvalidNumber); }
    let min = values.iter().copied().fold(f64::INFINITY, f64::min);
    let max = values.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    // Scale first to avoid overflow of a sum of large finite values.
    let scale = min.abs().max(max.abs());
    let mean = if scale == 0.0 { 0.0 } else {
        let normalized = values.iter().map(|v| v / scale).sum::<f64>() / values.len() as f64;
        normalized.clamp(-1.0, 1.0) * scale
    };
    Ok(LocalOutput::Statistics { count: values.len(), min, max, mean })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::assistant_workflow::{prepare, StepSpec};
    fn session(intents: &[(Intent, Vec<usize>)], caps: &[Capability]) -> LocalSession {
        let specs: Vec<_> = intents.iter().map(|(intent, deps)| StepSpec {
            intent: *intent, depends_on: deps.clone()
        }).collect();
        LocalSession::new(prepare(&specs, caps, false).unwrap(), false)
    }

    #[test]
    fn actual_statistics_and_unicode_output() {
        let caps = [Capability::LocalData, Capability::LocalFiles];
        let mut s = session(&[(Intent::AnalyzeData, vec![]),(Intent::ReadFile, vec![0])], &caps);
        assert_eq!(s.execute(1, Capability::LocalFiles, LocalInput::Text("سلام"), &caps), Err(ToolError::NotReady));
        assert_eq!(s.execute(0, Capability::LocalData, LocalInput::Numbers(&[1.,2.,3.]), &caps).unwrap(),
            &LocalOutput::Statistics { count:3, min:1., max:3., mean:2. });
        let text = "سلام 日本語";
        assert_eq!(s.execute(1, Capability::LocalFiles, LocalInput::Text(text), &caps).unwrap(),
            &LocalOutput::Text { content:text.into(), bytes:text.len() });
        assert_eq!(s.states().unwrap(), vec![StepState::Succeeded;2]);
        assert!(s.output(0).is_some());
        assert_eq!(s.execute(0, Capability::LocalData, LocalInput::Numbers(&[9.]), &caps), Err(ToolError::NotReady));
    }

    #[test]
    fn media_inspection_is_local_and_does_not_grant_vision() {
        let caps = [Capability::LocalFiles, Capability::VisionModel];
        let mut s = session(&[(Intent::ReadFile, vec![]),(Intent::ImageUnderstanding, vec![])], &caps);
        assert_eq!(s.execute(0, Capability::LocalFiles, LocalInput::Png(&[]), &caps), Err(ToolError::Media(MediaError::Size)));
        assert_eq!(s.states().unwrap()[0], StepState::ReadyForReview);
        let png=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137];
        assert_eq!(s.execute(0, Capability::LocalFiles, LocalInput::Png(&png), &caps).unwrap(), &LocalOutput::Media { info: MediaInfo::PngHeader { width:1,height:1,bit_depth:8,color_type:6 } });
        assert_eq!(s.execute(1,Capability::VisionModel,LocalInput::Png(&png),&caps),Err(ToolError::CapabilityUnavailable));
        assert!(s.output(1).is_none());
    }
    #[test]
    fn rechecks_live_capabilities_and_input() {
        let caps = [Capability::LocalData];
        let mut s = session(&[(Intent::AnalyzeData, vec![])], &caps);
        assert_eq!(s.execute(0, Capability::LocalData, LocalInput::Numbers(&[1.]), &[]), Err(ToolError::CapabilityUnavailable));
        assert_eq!(s.execute(0, Capability::LocalData, LocalInput::Text("1"), &caps), Err(ToolError::InputMismatch));
        assert_eq!(s.execute(0, Capability::LocalData, LocalInput::Numbers(&[f64::NAN]), &caps), Err(ToolError::InvalidNumber));
        assert_eq!(s.states().unwrap(), vec![StepState::ReadyForReview]);
        assert!(s.output(0).is_none());
    }

    #[test]
    fn external_writes_and_code_never_execute() {
        for (intent, cap) in [(Intent::EmailSend, Capability::EmailConnector),
            (Intent::RunCode, Capability::IsolatedCode), (Intent::DeleteData, Capability::StorageDeletion),
            (Intent::Chat, Capability::RemoteModel)] {
            let mut s = session(&[(intent, vec![])], &[cap]);
            assert_eq!(s.execute(0, cap, LocalInput::Text("payload"), &[cap]), Err(ToolError::CapabilityUnavailable));
        }
    }

    #[test]
    fn unsupported_local_model_is_not_success() {
        let caps=[Capability::LocalModel];
        let mut s=session(&[(Intent::Write,vec![])],&caps);
        assert_eq!(s.execute(0,Capability::LocalModel,LocalInput::Text("write"),&caps),Err(ToolError::UnsupportedAdapter));
        assert!(s.output(0).is_none());
    }

    #[test]
    fn bounds_and_large_finite_values() {
        assert_eq!(read_text(&"x".repeat(MAX_TEXT_BYTES+1)), Err(ToolError::InputLimit));
        assert_eq!(statistics(&[]), Err(ToolError::InputLimit));
        assert_eq!(statistics(&vec![1.;MAX_VALUES+1]), Err(ToolError::InputLimit));
        assert_eq!(statistics(&[f64::MAX,f64::MAX]).unwrap(),
            LocalOutput::Statistics { count:2,min:f64::MAX,max:f64::MAX,mean:f64::MAX });
    }

    #[test]
    fn abandoned_branch_blocks_only_dependents() {
        let caps=[Capability::LocalData,Capability::LocalFiles];
        let mut s=session(&[(Intent::AnalyzeData,vec![]),(Intent::ReadFile,vec![0]),(Intent::ReadFile,vec![])],&caps);
        s.abandon(0).unwrap();
        assert_eq!(s.states().unwrap(),vec![StepState::Failed,StepState::BlockedByDependency,StepState::ReadyForReview]);
        assert!(s.execute(2,Capability::LocalFiles,LocalInput::Text("independent"),&caps).is_ok());
    }
}
