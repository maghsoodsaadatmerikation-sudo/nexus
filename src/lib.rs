#![forbid(unsafe_code)]

pub mod actions;
pub mod assistant_router;
pub mod assistant_workflow;
pub mod assistant_language;
pub mod assistant_execution;
pub mod assistant_memory;
pub mod assistant_review;
pub mod assistant_connector;
pub mod assistant_interface;
pub mod assistant_media;
pub mod assistant_creative;
pub mod assistant_adaptive;
pub mod assistant_reasoning;
pub mod assistant_research;
pub mod assistant_science;
pub mod assistant_coding;
pub mod adapters;
pub mod analysis;
pub mod audit;
pub mod authority;
pub mod capability;
pub mod decision;
pub mod envelope;
pub mod epistemic;
pub mod erasure;
pub mod executor;
pub mod policy;
pub mod workspace;
pub mod workspace_persistence;

mod authorized;

pub use actions::Action;
pub use adapters::{
    AiChallengeAdapter, ChallengeProvider, ChallengeRecord, EvidenceProvider, EvidenceRecord,
    ResearchEvidenceAdapter,
};
pub use analysis::{
    AnalysisAdapter, AnalysisBatch, AnalysisError, AnalysisObservation, AnalysisObservationKind,
};
pub use audit::{AuditEvent, AuditEventKind, AuditLog};
pub use authority::{leq, Authority};
pub use authorized::DelegatedAuthorizedRequest;
pub use capability::{
    CapabilityAction, CapabilityAuditEvent, CapabilityAuditLog, CapabilityAuditOutcome,
    CapabilityDenial, CapabilityGrant, RevocationSet, CAPABILITY_SCHEMA_VERSION,
};
pub use decision::{DenialReason, PolicyDecision};
pub use envelope::RequestEnvelope;
pub use epistemic::{
    Alternative, Claim, ClaimOrigin, DecisionWorkspace, HumanJudgment, Uncertainty,
};
pub use executor::{DelegatedExecutionDenial, ExecutionReceipt, Executor};
pub use policy::PolicyEngine;
pub use workspace::{
    InMemoryWorkspaceRepository, ProvenanceId, WorkspaceEngine, WorkspaceEvent, WorkspaceEventKind,
    WorkspaceRepository, WorkspaceSnapshot, WorkspaceStoreError, WORKSPACE_SCHEMA_VERSION,
};
pub use workspace_persistence::{DurableWorkspaceError, FileWorkspaceRepository};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn authorized_flow_is_deterministic() {
        let envelope = RequestEnvelope::new(
            "r-1",
            Authority::User,
            Action::Reflect {
                subject: "opaque".into(),
            },
            "payload",
        );
        let request = PolicyEngine::new().authorize(envelope).expect("authorized");
        let receipt = Executor::new().execute(request);
        assert_eq!(receipt.request_id(), "r-1");
        assert_eq!(receipt.authority(), Authority::User);
    }
}
