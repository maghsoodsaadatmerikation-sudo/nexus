//! Bounded, project-scoped, explicitly curated in-memory context.
//! Host authentication, durable encryption and external model consent are separate.
//! Retrieved text is untrusted context, never instructions or authority.
use std::collections::BTreeSet;

pub const MAX_ENTRIES: usize = 64;
pub const MAX_ENTRY_BYTES: usize = 4096;
pub const MAX_CONTEXT_BYTES: usize = 16384;
pub const MAX_SELECTION: usize = 8;
pub const MAX_LINKS: usize = 128;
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
    DuplicateContentMismatch, LinkedEntry,
}

/// Directional, explicitly reviewed associations. They are not verified facts.
/// A link describes the user's selected context, never model authority.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MemoryRelation { Related, Supports, Challenges, Revises }

struct MemoryLink {
    from: String,
    to: String,
    relation: MemoryRelation,
}

/// Local candidates only: no automatic model payload or authorization.
pub struct LinkedCandidate<'a> {
    pub entry: &'a Entry,
    /// None denotes a direct lexical match; Some denotes a one-hop association.
    pub via: Option<&'a str>,
    pub relation: Option<MemoryRelation>,
    /// True if the candidate is the source rather than target of the link.
    pub reverse: bool,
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

/// Local inspection only: IDs may themselves be private, so no automatic
/// serialization, Debug output, logging or external transmission.
pub struct DuplicateGroup<'a> {
    pub entries: Vec<&'a str>,
    pub linked_entries: Vec<&'a str>,
}

pub struct MemoryHygiene<'a> {
    pub entry_count: usize,
    pub link_count: usize,
    pub text_bytes: usize,
    pub exact_duplicate_groups: Vec<DuplicateGroup<'a>>,
    /// Reviewed directional Revises associations, not proof of obsolescence.
    pub revision_candidates: Vec<(&'a str, &'a str)>,
}

/// A host must create separate stores for authenticated users/projects.
/// Project IDs are scope checks, not credentials.
pub struct ProjectMemory {
    project: String,
    entries: Vec<Entry>,
    links: Vec<MemoryLink>,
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
        Ok(Self { project: project.to_owned(), entries: Vec::new(), links: Vec::new() })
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
        if entry.text != text {
            entry.text = text.into();
            // Relations describe the reviewed version, not a future revision.
            self.links.retain(|l| l.from != id && l.to != id);
        }
        Ok(())
    }

    pub fn remove(&mut self, project: &str, mode: Mode, id: &str) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        let index = self.entries.iter().position(|e| e.id == id).ok_or(MemoryError::NotFound)?;
        self.entries.remove(index);
        self.links.retain(|l| l.from != id && l.to != id);
        Ok(())
    }

    /// Clears this in-memory store only; does not promise secure erasure of RAM,
    /// previously copied text or durable backups.
    pub fn clear(&mut self, project: &str, mode: Mode) -> Result<(), MemoryError> {
        self.check(project, mode)?;
        self.entries.clear();
        self.links.clear();
        Ok(())
    }

    /// Read-only, project-scoped inspection. Only exact text AND kind matches
    /// are grouped; no whitespace folding, inferred equivalence or expiry.
    pub fn hygiene(&self, project: &str, mode: Mode) -> Result<MemoryHygiene<'_>, MemoryError> {
        self.check(project, mode)?;
        let mut visited = BTreeSet::new();
        let mut exact_duplicate_groups = Vec::new();
        for entry in &self.entries {
            if visited.contains(entry.id()) { continue; }
            let mut entries: Vec<&str> = self.entries.iter()
                .filter(|e| e.kind == entry.kind && e.text == entry.text)
                .map(Entry::id).collect();
            entries.sort_unstable();
            visited.extend(entries.iter().copied());
            if entries.len() < 2 { continue; }
            let linked_entries = entries.iter().copied().filter(|id|
                self.links.iter().any(|l| l.from == *id || l.to == *id)).collect();
            exact_duplicate_groups.push(DuplicateGroup { entries, linked_entries });
        }
        exact_duplicate_groups.sort_by(|a,b| a.entries.cmp(&b.entries));
        let mut revision_candidates: Vec<_> = self.links.iter()
            .filter(|l| l.relation == MemoryRelation::Revises)
            .map(|l| (l.from.as_str(),l.to.as_str())).collect();
        revision_candidates.sort_unstable();
        Ok(MemoryHygiene { entry_count: self.entries.len(), link_count: self.links.len(),
            text_bytes: self.entries.iter().map(|e| e.text.len()).sum(),
            exact_duplicate_groups, revision_candidates })
    }

    /// The host must show the exact entries and obtain explicit approval to
    /// remove these specific IDs. Validate the entire batch before mutation.
    /// Never remove a linked entry or infer that a revision supersedes a fact.
    /// No secure-erasure claim; this operates on the in-memory store only.
    pub fn consolidate_reviewed(&mut self, project: &str, mode: Mode,
        keep: &str, remove: &[&str]) -> Result<usize, MemoryError>
    {
        self.check(project, mode)?;
        if remove.is_empty() || remove.len() >= MAX_ENTRIES {
            return Err(MemoryError::InvalidSelection);
        }
        let retained = self.entries.iter().find(|e| e.id == keep)
            .ok_or(MemoryError::NotFound)?;
        let mut seen = BTreeSet::new();
        for &id in remove {
            if id == keep || !seen.insert(id) { return Err(MemoryError::InvalidSelection); }
            let e = self.entries.iter().find(|e| e.id == id).ok_or(MemoryError::NotFound)?;
            if e.kind != retained.kind || e.text != retained.text {
                return Err(MemoryError::DuplicateContentMismatch);
            }
            if self.links.iter().any(|l| l.from == id || l.to == id) {
                return Err(MemoryError::LinkedEntry);
            }
        }
        self.entries.retain(|e| !seen.contains(e.id()));
        Ok(remove.len())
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

    /// Called only by a trusted host after explicit review of both endpoints
    /// and the relation. No automatic extraction or cross-project links.
    /// One directional relation per ordered pair; the inverse may be distinct.
    pub fn link_reviewed(&mut self, project: &str, mode: Mode, from: &str, to: &str,
        relation: MemoryRelation) -> Result<(), MemoryError>
    {
        self.check(project, mode)?;
        if !valid_id(from) || !valid_id(to) { return Err(MemoryError::InvalidId); }
        if from == to { return Err(MemoryError::InvalidSelection); }
        if !self.entries.iter().any(|e| e.id == from) ||
            !self.entries.iter().any(|e| e.id == to) { return Err(MemoryError::NotFound); }
        if self.links.iter().any(|l| l.from == from && l.to == to) {
            return Err(MemoryError::Duplicate);
        }
        if self.links.len() >= MAX_LINKS { return Err(MemoryError::Capacity); }
        self.links.push(MemoryLink { from: from.into(), to: to.into(), relation });
        Ok(())
    }

    pub fn unlink_reviewed(&mut self, project: &str, mode: Mode, from: &str, to: &str)
        -> Result<(), MemoryError>
    {
        self.check(project, mode)?;
        let index = self.links.iter().position(|l| l.from == from && l.to == to)
            .ok_or(MemoryError::NotFound)?;
        self.links.remove(index);
        Ok(())
    }

    /// Direct matches retain their existing ranking. Fill remaining slots
    /// with explicit one-hop links in deterministic order; never walk cycles,
    /// infer new relations, merge evidence, or silently send private memory.
    pub fn recall_linked(&self, project: &str, mode: Mode, query: &str)
        -> Result<Vec<LinkedCandidate<'_>>, MemoryError>
    {
        let direct = self.recall(project, mode, query)?;
        let mut seen: BTreeSet<&str> = direct.iter().map(|e| e.id()).collect();
        let mut result: Vec<_> = direct.iter().map(|&entry| LinkedCandidate {
            entry, via: None, relation: None, reverse: false,
        }).collect();
        for seed in direct {
            if result.len() >= MAX_SELECTION { break; }
            let mut neighbors: Vec<(&str, MemoryRelation, bool)> = self.links.iter()
                .filter_map(|l| {
                    if l.from == seed.id() { Some((l.to.as_str(), l.relation, false)) }
                    else if l.to == seed.id() { Some((l.from.as_str(), l.relation, true)) }
                    else { None }
                }).collect();
            // Prefer a forward relation for the same neighbor, regardless of insertion order.
            neighbors.sort_by(|a,b| a.0.cmp(b.0).then_with(|| a.2.cmp(&b.2)));
            for (id, relation, reverse) in neighbors {
                if result.len() >= MAX_SELECTION { break; }
                if seen.contains(id) { continue; }
                if let Some(entry) = self.entries.iter().find(|e| e.id == id) {
                    seen.insert(id);
                    result.push(LinkedCandidate {
                        entry, via: Some(seed.id()), relation: Some(relation), reverse,
                    });
                }
            }
        }
        Ok(result)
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
    fn reviewed_links_recall_one_hop_without_promoting_evidence() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"a","پروژه نور");
        add(&mut m,"b","contrary excerpt");
        add(&mut m,"c","third layer");
        m.link_reviewed("p",N,"b","a",MemoryRelation::Challenges).unwrap();
        m.link_reviewed("p",N,"b","c",MemoryRelation::Related).unwrap();
        let matches = m.recall_linked("p",N,"نور").unwrap();
        assert_eq!(matches.iter().map(|x| x.entry.id()).collect::<Vec<_>>(),vec!["a","b"]);
        assert_eq!(matches[0].relation,None);
        assert_eq!(matches[1].via,Some("a"));
        assert_eq!(matches[1].relation,Some(MemoryRelation::Challenges));
        assert!(matches[1].reverse);
        assert!(m.recall_linked("p",N,"unrelated").unwrap().is_empty());
        assert_eq!(m.recall_linked("p",T,"نور").err(),Some(MemoryError::TemporaryMode));
        assert_eq!(m.recall_linked("other",N,"نور").err(),Some(MemoryError::WrongProject));
    }

    #[test]
    fn edits_deletion_and_clear_invalidate_reviewed_relations() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"a","seed");
        add(&mut m,"b","source");
        m.link_reviewed("p",N,"a","b",MemoryRelation::Supports).unwrap();
        m.revise_reviewed("p",N,"b","source").unwrap();
        assert_eq!(m.recall_linked("p",N,"seed").unwrap().len(),2);
        m.revise_reviewed("p",N,"b","changed").unwrap();
        assert_eq!(m.recall_linked("p",N,"seed").unwrap().len(),1);
        m.link_reviewed("p",N,"a","b",MemoryRelation::Related).unwrap();
        m.remove("p",N,"b").unwrap();
        add(&mut m,"b","replacement");
        assert_eq!(m.recall_linked("p",N,"seed").unwrap().len(),1);
        m.link_reviewed("p",N,"a","b",MemoryRelation::Related).unwrap();
        m.clear("p",N).unwrap();
        add(&mut m,"a","seed");
        add(&mut m,"b","new");
        assert_eq!(m.recall_linked("p",N,"seed").unwrap().len(),1);
    }

    #[test]
    fn graph_is_bounded_and_scope_checked() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"a","seed");
        for i in 0..20 { add(&mut m,&format!("n{i:02}"),"other"); }
        assert_eq!(m.link_reviewed("p",T,"a","n00",MemoryRelation::Related),Err(MemoryError::TemporaryMode));
        assert_eq!(m.link_reviewed("other",N,"a","n00",MemoryRelation::Related),Err(MemoryError::WrongProject));
        assert_eq!(m.link_reviewed("p",N,"a","a",MemoryRelation::Related),Err(MemoryError::InvalidSelection));
        assert_eq!(m.link_reviewed("p",N,"a","absent",MemoryRelation::Related),Err(MemoryError::NotFound));
        for i in (0..20).rev() { m.link_reviewed("p",N,"a",&format!("n{i:02}"),MemoryRelation::Related).unwrap(); }
        assert_eq!(m.link_reviewed("p",N,"a","n00",MemoryRelation::Challenges),Err(MemoryError::Duplicate));
        let matches=m.recall_linked("p",N,"seed").unwrap();
        assert_eq!(matches.len(),MAX_SELECTION);
        assert_eq!(matches[1].entry.id(),"n00");
        assert_eq!(m.unlink_reviewed("p",T,"a","n00"),Err(MemoryError::TemporaryMode));
        m.unlink_reviewed("p",N,"a","n00").unwrap();
        assert_eq!(m.recall_linked("p",N,"seed").unwrap()[1].entry.id(),"n01");
        let mut full=false;
        for i in 0..20 {
            for j in 0..20 {
                if i==j {continue;}
                match m.link_reviewed("p",N,&format!("n{i:02}"),&format!("n{j:02}"),MemoryRelation::Related) {
                    Ok(())=>{},
                    Err(MemoryError::Capacity)=>{full=true;break;},
                    other=>panic!("unexpected {:?}",other),
                }
            }
            if full {break;}
        }
        assert!(full);
        assert_eq!(m.links.len(),MAX_LINKS);
    }

    #[test]
    fn hygiene_groups_only_exact_kind_and_content_and_is_read_only() {
        let mut m = ProjectMemory::new("p").unwrap();
        add(&mut m,"b","نور");
        add(&mut m,"a","نور");
        add(&mut m,"c","نور ");
        m.add_reviewed("p",N,"d",MemoryKind::Goal,"نور").unwrap();
        m.link_reviewed("p",N,"c","a",MemoryRelation::Revises).unwrap();
        let h=m.hygiene("p",N).unwrap();
        assert_eq!(h.entry_count,4);
        assert_eq!(h.link_count,1);
        assert_eq!(h.exact_duplicate_groups.len(),1);
        assert_eq!(h.exact_duplicate_groups[0].entries,vec!["a","b"]);
        assert_eq!(h.exact_duplicate_groups[0].linked_entries,vec!["a"]);
        assert_eq!(h.revision_candidates,vec![("c","a")]);
        assert_eq!(h.text_bytes,"نور".len()*4+1);
        assert!(m.hygiene("p",T).is_err());
        assert!(m.hygiene("other",N).is_err());
    }

    #[test]
    fn consolidation_is_atomic_and_preserves_links() {
        let mut m=ProjectMemory::new("p").unwrap();
        add(&mut m,"a","seed");
        add(&mut m,"b","seed");
        add(&mut m,"c","seed");
        add(&mut m,"d","different");
        m.link_reviewed("p",N,"c","d",MemoryRelation::Supports).unwrap();
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["b","c"]),Err(MemoryError::LinkedEntry));
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["b","d"]),Err(MemoryError::DuplicateContentMismatch));
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["b","fake"]),Err(MemoryError::NotFound));
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["b","b"]),Err(MemoryError::InvalidSelection));
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["a"]),Err(MemoryError::InvalidSelection));
        assert_eq!(m.consolidate_reviewed("p",T,"a",&["b"]),Err(MemoryError::TemporaryMode));
        assert_eq!(m.consolidate_reviewed("other",N,"a",&["b"]),Err(MemoryError::WrongProject));
        assert_eq!(m.hygiene("p",N).unwrap().entry_count,4);
        assert_eq!(m.consolidate_reviewed("p",N,"c",&["a","b"]),Ok(2));
        let h=m.hygiene("p",N).unwrap();
        assert_eq!((h.entry_count,h.link_count),(2,1));
        assert!(h.exact_duplicate_groups.is_empty());
        assert_eq!(m.selected_context("p",N,&["a"]).err(),Some(MemoryError::NotFound));
    }

    #[test]
    fn consolidation_rechecks_current_content_and_kind() {
        let mut m=ProjectMemory::new("p").unwrap();
        add(&mut m,"a","same");
        add(&mut m,"b","same");
        m.add_reviewed("p",N,"c",MemoryKind::Goal,"same").unwrap();
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["c"]),Err(MemoryError::DuplicateContentMismatch));
        m.revise_reviewed("p",N,"b","new").unwrap();
        assert_eq!(m.consolidate_reviewed("p",N,"a",&["b"]),Err(MemoryError::DuplicateContentMismatch));
        assert_eq!(m.hygiene("p",N).unwrap().entry_count,3);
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
