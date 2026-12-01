//! Pure capability planning. This module cannot authorize or execute tools.
//! Untrusted model intent must never be treated as an authority grant.
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Intent {
    Chat, Write, Translate, Study, Research, AnalyzeData, Code, RunCode,
    ReadFile, ImageUnderstanding, ImageGeneration, Music, Voice,
    CalendarDraft, CalendarWrite, EmailDraft, EmailSend, WebPublish, DeleteData, DocumentExport, CodeEdit,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Capability {
    LocalGuide, LocalModel, RemoteModel, LocalFiles, LocalResearch,
    LocalData, IsolatedCode, VisionModel, ImageGenerator, MusicLab,
    LocalVoice, CalendarExport, CalendarConnector, EmailConnector,
    PublishingConnector, StorageDeletion, DocumentRenderer, LocalCodeEditor,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Boundary {
    LocalDraft, ExternalReadReview, ExternalModelReview, IsolatedExecutionReview,
    ExternalWriteApproval, DestructiveApproval,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Candidate {
    pub capability: Capability,
    pub boundary: Boundary,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Plan {
    pub intent: Intent,
    pub candidates: Vec<Candidate>,
    pub unavailable: bool,
    // A guide is not generative; a plan is not execution or a successful result.
    pub generative_candidate: bool,
}

fn options(intent: Intent) -> &'static [(Capability, Boundary)] {
    use Boundary::*;
    use Capability::*;
    use Intent::*;
    match intent {
        Chat | Study => &[(LocalModel, LocalDraft), (RemoteModel, ExternalModelReview), (LocalGuide, LocalDraft)],
        Write | Translate | Code | EmailDraft => &[(LocalModel, LocalDraft), (RemoteModel, ExternalModelReview)],
        Research => &[(LocalResearch, ExternalReadReview)],
        AnalyzeData => &[(LocalData, LocalDraft)],
        RunCode => &[(IsolatedCode, IsolatedExecutionReview)],
        CodeEdit => &[(LocalCodeEditor, LocalDraft)],
        ReadFile => &[(LocalFiles, LocalDraft)],
        ImageUnderstanding => &[(VisionModel, ExternalModelReview)],
        ImageGeneration => &[(ImageGenerator, ExternalModelReview)],
        Music => &[(MusicLab, LocalDraft)],
        DocumentExport => &[(DocumentRenderer, LocalDraft)],
        Voice => &[(LocalVoice, LocalDraft)],
        CalendarDraft => &[(CalendarExport, LocalDraft)],
        CalendarWrite => &[(CalendarConnector, ExternalWriteApproval)],
        EmailSend => &[(EmailConnector, ExternalWriteApproval)],
        WebPublish => &[(PublishingConnector, ExternalWriteApproval)],
        DeleteData => &[(StorageDeletion, DestructiveApproval)],
    }
}

/// Only the trusted host may supply observed runtime availability.
/// This function merely returns eligible suggestions; the caller must
/// independently authorize each action and validate its exact payload.
/// No silent fallback from a missing tool to a different tool.
pub fn plan(intent: Intent, available: &[Capability], local_only: bool) -> Plan {
    let candidates: Vec<Candidate> = options(intent).iter()
        .filter(|(cap, boundary)| {
            available.contains(cap) && (!local_only || matches!(
                boundary, Boundary::LocalDraft | Boundary::IsolatedExecutionReview
                | Boundary::DestructiveApproval
            ))
        })
        .map(|&(capability, boundary)| Candidate { capability, boundary })
        .collect();
    let generative_candidate = candidates.iter().any(|c| matches!(
        c.capability, Capability::LocalModel | Capability::RemoteModel
        | Capability::VisionModel | Capability::ImageGenerator
    ));
    Plan { intent, unavailable: candidates.is_empty(), candidates, generative_candidate }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn offline_mode_never_offers_network_or_external_write() {
        let caps = [Capability::RemoteModel, Capability::LocalGuide, Capability::EmailConnector];
        let p = plan(Intent::Chat, &caps, true);
        assert_eq!(p.candidates, vec![Candidate { capability: Capability::LocalGuide, boundary: Boundary::LocalDraft }]);
        assert!(!p.generative_candidate);
        assert!(plan(Intent::EmailSend, &caps, true).unavailable);
    }
    #[test]
    fn unavailable_image_generation_is_explicit() {
        assert!(plan(Intent::ImageGeneration, &[Capability::LocalGuide], false).unavailable);
    }
    #[test]
    fn writes_and_deletion_require_approval() {
        for (intent, cap, boundary) in [
            (Intent::EmailSend, Capability::EmailConnector, Boundary::ExternalWriteApproval),
            (Intent::CalendarWrite, Capability::CalendarConnector, Boundary::ExternalWriteApproval),
            (Intent::WebPublish, Capability::PublishingConnector, Boundary::ExternalWriteApproval),
            (Intent::DeleteData, Capability::StorageDeletion, Boundary::DestructiveApproval),
        ] {
            let p = plan(intent, &[cap], false);
            assert_eq!(p.candidates[0].boundary, boundary);
        }
    }
    #[test]
    fn code_draft_is_not_execution() {
        let caps = [Capability::LocalModel, Capability::IsolatedCode];
        assert_eq!(plan(Intent::Code, &caps, false).candidates[0].capability, Capability::LocalModel);
        assert_eq!(plan(Intent::RunCode, &caps, false).candidates[0].boundary, Boundary::IsolatedExecutionReview);
    }
    #[test]
    fn local_first_and_no_duplicate_candidates() {
        let caps = [Capability::RemoteModel, Capability::LocalModel, Capability::LocalModel];
        let p = plan(Intent::Translate, &caps, false);
        assert_eq!(p.candidates.len(), 2);
        assert_eq!(p.candidates[0].capability, Capability::LocalModel);
    }
    #[test]
    fn unknown_intent_rejected() {
        assert!(serde_json::from_str::<Intent>("\"execute_anything\"").is_err());
    }
}
