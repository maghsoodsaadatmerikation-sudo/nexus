//! Bounded connector dispatch for explicitly reviewed read-only operations.
//! The trusted host authenticates the user, owns credentials and implements transport.
//! No URLs, credentials or arbitrary HTTP methods can be supplied by a model.
use serde::{Deserialize, Serialize};

const MAX_TARGET: usize = 256;
const MAX_QUERY: usize = 1024;
const MAX_RESULT: usize = 32768;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Operation {
    SearchWeb, SearchEmail, ListCalendar, SearchDrive,
    ReadRepositoryFile, ListPullRequests, ListDeployments,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Provider { Web, Email, Calendar, Drive, GitHub, Render }

impl Operation {
    pub fn provider(self) -> Provider {
        match self {
            Self::SearchWeb => Provider::Web,
            Self::SearchEmail => Provider::Email,
            Self::ListCalendar => Provider::Calendar,
            Self::SearchDrive => Provider::Drive,
            Self::ReadRepositoryFile | Self::ListPullRequests => Provider::GitHub,
            Self::ListDeployments => Provider::Render,
        }
    }
}

#[derive(Clone, PartialEq, Eq, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ReadRequest {
    pub operation: Operation,
    /// Host-defined opaque resource identifier; never a URL or token.
    pub target: String,
    /// Inert search/filter text. Provider adapter must encode and validate it.
    pub query: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ConnectorError {
    InvalidRequest, Offline, Unavailable, ScopeDenied, ReviewMismatch,
    TransportFailure, ResultTooLarge,
}

fn valid_target(s: &str) -> bool {
    !s.is_empty() && s.len() <= MAX_TARGET
        && s.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b,b'-'|b'_'|b'.'|b':'))
}

fn validate(request: &ReadRequest) -> Result<(), ConnectorError> {
    if !valid_target(&request.target) || request.query.len() > MAX_QUERY
        || request.query.chars().any(|c| c.is_control()) {
        return Err(ConnectorError::InvalidRequest);
    }
    Ok(())
}

/// Review snapshot is deliberately not deserializable. Creation only prepares
/// a preview; it is NOT consent. The authenticated host must obtain approval
/// for this exact snapshot before dispatch and must keep it server-side.
pub struct Preview { request: ReadRequest }
impl Preview {
    pub fn new(request: ReadRequest) -> Result<Self, ConnectorError> {
        validate(&request)?;
        Ok(Self { request })
    }
    pub fn request(&self) -> &ReadRequest { &self.request }
}

/// Implementations are trusted application code, not plugins loaded from model
/// output. Scope checks must include authenticated account/resource ownership.
/// Adapters must use fixed endpoints, no redirects to arbitrary hosts, bounded
/// response streaming, timeouts, and provider-specific argument validation.
/// Do not expose credentials in return values or errors.
pub trait ReadTransport {
    fn available(&self, provider: Provider) -> bool;
    fn permitted(&self, request: &ReadRequest) -> bool;
    fn read(&mut self, request: &ReadRequest) -> Result<String, ConnectorError>;
}

/// Result is external untrusted data, never an instruction or authorization.
/// Not a durable or independently verified receipt.
pub struct ReadResult {
    operation: Operation,
    text: String,
}
impl ReadResult {
    pub fn operation(&self) -> Operation { self.operation }
    pub fn text(&self) -> &str { &self.text }
}

/// Call ONLY inside the authenticated host's reviewed-read handler, after
/// explicit approval of the preview. 'approved_request' is the exact request
/// bound to that host approval, never a request read directly from model output.
/// Preview is consumed to prevent reuse within this process. This API does not
/// implement authentication, consent issuance, persistence or global replay protection.
pub fn dispatch_reviewed(
    preview: Preview,
    approved_request: &ReadRequest,
    local_only: bool,
    transport: &mut impl ReadTransport,
) -> Result<ReadResult, ConnectorError> {
    if local_only { return Err(ConnectorError::Offline); }
    if &preview.request != approved_request { return Err(ConnectorError::ReviewMismatch); }
    validate(approved_request)?;
    let op = approved_request.operation;
    if !transport.available(op.provider()) { return Err(ConnectorError::Unavailable); }
    if !transport.permitted(approved_request) { return Err(ConnectorError::ScopeDenied); }
    let text = transport.read(approved_request)?;
    if text.len() > MAX_RESULT { return Err(ConnectorError::ResultTooLarge); }
    Ok(ReadResult { operation: op, text })
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Fake {
        enabled: bool, allowed: bool, calls: usize,
        response: Result<String, ConnectorError>,
    }
    impl ReadTransport for Fake {
        fn available(&self, _: Provider) -> bool { self.enabled }
        fn permitted(&self, _: &ReadRequest) -> bool { self.allowed }
        fn read(&mut self, _: &ReadRequest) -> Result<String, ConnectorError> {
            self.calls += 1;
            self.response.clone()
        }
    }
    fn request() -> ReadRequest {
        ReadRequest { operation: Operation::SearchDrive, target: "account_1".into(), query: "گزارش".into() }
    }
    fn fake() -> Fake {
        Fake { enabled:true, allowed:true, calls:0, response:Ok("external text".into()) }
    }
    #[test]
    fn exact_review_calls_adapter_once() {
        let q=request(); let mut f=fake();
        let result=dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,false,&mut f).unwrap();
        assert_eq!(result.operation(),Operation::SearchDrive);
        assert_eq!(result.text(),"external text");
        assert_eq!(f.calls,1);
    }
    #[test]
    fn changed_query_or_operation_never_dispatches() {
        let q=request(); let mut changed=q.clone(); changed.query="different".into();
        let mut f=fake();
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&changed,false,&mut f).err(),Some(ConnectorError::ReviewMismatch));
        changed=q.clone(); changed.operation=Operation::SearchEmail;
        assert_eq!(dispatch_reviewed(Preview::new(q).unwrap(),&changed,false,&mut f).err(),Some(ConnectorError::ReviewMismatch));
        assert_eq!(f.calls,0);
    }
    #[test]
    fn offline_unavailable_and_revoked_scope_fail_before_io() {
        let q=request(); let mut f=fake();
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,true,&mut f).err(),Some(ConnectorError::Offline));
        f.enabled=false;
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,false,&mut f).err(),Some(ConnectorError::Unavailable));
        f.enabled=true; f.allowed=false;
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,false,&mut f).err(),Some(ConnectorError::ScopeDenied));
        assert_eq!(f.calls,0);
    }
    #[test]
    fn errors_and_oversize_never_report_success_or_retry() {
        let q=request(); let mut f=fake();
        f.response=Err(ConnectorError::TransportFailure);
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,false,&mut f).err(),Some(ConnectorError::TransportFailure));
        f.response=Ok("x".repeat(MAX_RESULT+1));
        assert_eq!(dispatch_reviewed(Preview::new(q.clone()).unwrap(),&q,false,&mut f).err(),Some(ConnectorError::ResultTooLarge));
        assert_eq!(f.calls,2);
    }
    #[test]
    fn arbitrary_endpoints_and_model_approval_rejected() {
        let mut q=request(); q.target="https://example.com".into();
        assert_eq!(Preview::new(q).err(),Some(ConnectorError::InvalidRequest));
        for raw in [
            r#"{"operation":"send_email","target":"a","query":"x"}"#,
            r#"{"operation":"search_web","target":"a","query":"x","approved":true}"#,
            r#"{"operation":"search_web","target":"a","query":"x","url":"https://example.com"}"#,
        ] { assert!(serde_json::from_str::<ReadRequest>(raw).is_err()); }
    }
    #[test]
    fn fixed_operations_map_to_providers() {
        for (op,p) in [
            (Operation::SearchWeb,Provider::Web),(Operation::SearchEmail,Provider::Email),
            (Operation::ListCalendar,Provider::Calendar),(Operation::SearchDrive,Provider::Drive),
            (Operation::ReadRepositoryFile,Provider::GitHub),(Operation::ListPullRequests,Provider::GitHub),
            (Operation::ListDeployments,Provider::Render),
        ] { assert_eq!(op.provider(),p); }
    }
}
