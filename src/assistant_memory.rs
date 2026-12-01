//! Bounded, project-scoped, explicitly curated in-memory context.
//! Host authentication, durable encryption and external model consent are separate.
//! Retrieved text is untrusted context, never instructions or authority.
use std::collections::BTreeSet;

pub const MAX_ENTRIES: usize = 64;
pub const MAX_ENTRY_BYTES: usize = 4096;
pub const MAX_CONTEXT_BYTES: usize = 16384;
pub const MAX_SELECTION: usize = 8;
const MAX_QUERY_BYTES: usize = 4096;
const MAX_ID_BYTES: usize = 128;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MemoryKind { Preference, ProjectFact, Goal, Decision, SourceNote }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode { Normal, Temporary }

#[derive(Debug, PartialEq, Eq)]
pub enum MemoryError {
    InvalidId, WrongProject, TemporaryMode, InvalidText, InvalidQuery,
    Capacity, Duplicate, NotFound, InvalidSelection, ContextTooLarge,
}

/// No serde or Debug implementation: not an automatic model payload or log.
pub struct Entry {
    id: String,
    kind: MemoryKind,
    text: String,
}
impl Entry {
    pub fn id(&self) -> &str { &self.id }
    pub fn kind(&self) -> MemoryKind { self.kind }
    pub fn text(&self) -> &str { &self.text }
}

/// A host must create separate stores for authenticated users/projects.
/// Project IDs are scope checks, not credentials.
pub struct ProjectMemory {
    project: String,
    entries: Vec<Entry>,
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= MAX_ID_BYTES
        && id.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

fn valid_text(text: &str) -> bool {
    !text.trim().is_empty() && text.len() <= MAX_ENTRY_BYTES
        && !text.chars().any(|c| c.is_control() && !matches!(c, '\n' | '\t'))
}

fn terms(text: &str) -> BTreeSet<String> {
    text.split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty())
        .map(str::to_lowercase)
        .collect()
}

impl ProjectMemory {
    pub fn new(project: &str) -> Result<Self, MemoryError> {
        if !valid_id(project) { return Err(MemoryError::InvalidId); }
        Ok(Self { project: project.to_owned(), entries: Vec::new() })
    }

    fn check(&self, project: &str, mode: Mode) -> Result<(), MemoryError> {
        if project != self.project { return Err(MemoryError::WrongProject); }
        if mode == Mode::Temporary { return Err(MemoryError::TemporaryMode); }
        Ok(())
    }

    /// The trusted host must only call after the user explicitly chooses this text.
    /// No automatic extraction, credential collection or inferred personal traits.
    pub fn add_reviewed(&mut self, project: &str, mode: Mode, id: &str,
        kind: MemoryKind, text: &str) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        if !valid_id(id) { return Err(MemoryError::InvalidId); }
        if !valid_text(text) { return Err(MemoryError::InvalidText); }
        if self.entries.iter().any(|e| e.id == id) { return Err(MemoryError::Duplicate); }
        if self.entries.len() >= MAX_ENTRIES { return Err(MemoryError::Capacity); }
        self.entries.push(Entry { id: id.into(), kind, text: text.into() });
        Ok(())
    }

    pub fn revise_reviewed(&mut self, project: &str, mode: Mode, id: &str,
        text: &str) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        if !valid_text(text) { return Err(MemoryError::InvalidText); }
        let entry = self.entries.iter_mut().find(|e| e.id == id).ok_or(MemoryError::NotFound)?;
        entry.text = text.into();
        Ok(())
    }

    pub fn remove(&mut self, project: &str, mode: Mode, id: &str) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        let index = self.entries.iter().position(|e| e.id == id).ok_or(MemoryError::NotFound)?;
        self.entries.remove(index);
        Ok(())
    }

    /// Clears this in-memory store only; does not promise secure erasure of RAM,
    /// previously copied text or durable backups.
    pub fn clear(&mut self, project: &str, mode: Mode) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        self.entries.clear();
        Ok(())
    }

    /// Deterministic Unicode-aware lexical recall, not semantic embeddings.
    /// The host displays candidates locally and lets the user choose context.
    /// Temporary conversations cannot read or modify the store.
    pub fn recall(&self, project: &str, mode: Mode, query: &str)
        -> Result<Vec<&Entry>, MemoryError>
    {
        self.check(project, mode)?;
        if query.len() > MAX_QUERY_BYTES { return Err(MemoryError::InvalidQuery); }
        let query_terms = terms(query);
        if query_terms.is_empty() { return Ok(Vec::new()); }
        let mut matches: Vec<(usize, &Entry)> = self.entries.iter().filter_map(|entry| {
            let entry_terms = terms(&entry.text);
            let score = query_terms.intersection(&entry_terms).count();
            if score == 0 { None } else { Some((score, entry)) }
        }).collect();
        matches.sort_by(|(a_score, a), (b_score, b)|
            b_score.cmp(a_score).then_with(|| a.id.cmp(&b.id)));
        Ok(matches.into_iter().take(MAX_SELECTION).map(|(_, entry)| entry).collect())
    }

    /// Resolve exact user-selected IDs again after any edit/deletion.
    /// This does not itself approve external transmission. The host must review
    /// the exact returned text with the user under its existing model-send policy.
    pub fn selected_context(&self, project: &str, mode: Mode, ids: &[&str])
        -> Result<Vec<&Entry>, MemoryError>
    {
        self.check(project, mode)?;
        if ids.len() > MAX_SELECTION { return Err(MemoryError::InvalidSelection); }
        let mut seen = BTreeSet::new();
        let mut bytes = 0;
        let mut result = Vec::new();
        for &id in ids {
            if !seen.insert(id) { return Err(MemoryError::InvalidSelection); }
            let entry = self.entries.iter().find(|e| e.id == id).ok_or(MemoryError::NotFound)?;
            bytes += entry.text.len();
            if bytes > MAX_CONTEXT_BYTES { return Err(MemoryError::ContextTooLarge); }
            result.push(entry);
        }
        Ok(result)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const N: Mode = Mode::Normal;
    const T: Mode = Mode::Temporary;
    fn add(m: &mut ProjectMemory, id: &str, text: &str) {
        m.add_reviewed("p", N, id, MemoryKind::ProjectFact, text).unwrap();
    }
    #[test]
    fn recall_ranks_relevance_and_preserves_unicode() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"b","موسیقی پیانو");
        add(&mut m,"a","موسیقی پیانو نور");
        add(&mut m,"c","Other project fact");
        let matches = m.recall("p",N,"نور پیانو").unwrap();
        assert_eq!(matches.iter().map(|e| e.id()).collect::<Vec<_>>(), vec!["a","b"]);
        assert_eq!(matches[0].text(), "موسیقی پیانو نور");
        assert_eq!(m.recall("p",N,"OTHER").unwrap()[0].id(), "c");
        assert!(m.recall("p",N,"unrelated").unwrap().is_empty());
    }
    #[test]
    fn temporary_and_wrong_scope_are_isolated() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"a","private");
        assert_eq!(m.recall("p",T,"private").err(),Some(MemoryError::TemporaryMode));
        assert_eq!(m.selected_context("other",N,&["a"]).err(),Some(MemoryError::WrongProject));
        assert_eq!(m.add_reviewed("p",T,"b",MemoryKind::Goal,"x"),Err(MemoryError::TemporaryMode));
        assert_eq!(m.revise_reviewed("p",T,"a","x"),Err(MemoryError::TemporaryMode));
        assert_eq!(m.remove("p",T,"a"),Err(MemoryError::TemporaryMode));
        assert_eq!(m.clear("other",N),Err(MemoryError::WrongProject));
        assert_eq!(m.selected_context("p",N,&["a"]).unwrap()[0].text(),"private");
    }
    #[test]
    fn edits_and_removal_affect_future_context() {
        let mut m=ProjectMemory::new("p").unwrap();
        add(&mut m,"a","old");
        m.revise_reviewed("p",N,"a","new").unwrap();
        assert!(m.recall("p",N,"old").unwrap().is_empty());
        assert_eq!(m.selected_context("p",N,&["a"]).unwrap()[0].text(),"new");
        m.remove("p",N,"a").unwrap();
        assert_eq!(m.selected_context("p",N,&["a"]).err(),Some(MemoryError::NotFound));
        add(&mut m,"b","another");
        m.clear("p",N).unwrap();
        assert!(m.recall("p",N,"another").unwrap().is_empty());
    }
    #[test]
    fn rejects_duplicates_and_invalid_content() {
        let mut m=ProjectMemory::new("p").unwrap();
        add(&mut m,"a","valid");
        assert_eq!(m.add_reviewed("p",N,"a",MemoryKind::Goal,"other"),Err(MemoryError::Duplicate));
        assert_eq!(m.add_reviewed("p",N,"../x",MemoryKind::Goal,"other"),Err(MemoryError::InvalidId));
        assert_eq!(m.revise_reviewed("p",N,"a",""),Err(MemoryError::InvalidText));
        assert_eq!(m.selected_context("p",N,&["a","a"]).err(),Some(MemoryError::InvalidSelection));
    }
    #[test]
    fn storage_and_context_budget_are_bounded() {
        let mut m=ProjectMemory::new("p").unwrap();
        let body="x".repeat(MAX_ENTRY_BYTES);
        for i in 0..MAX_ENTRIES { add(&mut m,&format!("m{i}"),&body); }
        assert_eq!(m.add_reviewed("p",N,"overflow",MemoryKind::Goal,"x"),Err(MemoryError::Capacity));
        assert_eq!(m.recall("p",N,&"x".repeat(MAX_QUERY_BYTES+1)).err(),Some(MemoryError::InvalidQuery));
        assert_eq!(m.selected_context("p",N,&["m0","m1","m2","m3","m4"]).err(),Some(MemoryError::ContextTooLarge));
        assert_eq!(m.selected_context("p",N,&["m0","m1","m2","m3"]).unwrap().len(),4);
        assert_eq!(m.recall("p",N,&body).unwrap().len(),MAX_SELECTION);
    }
}
