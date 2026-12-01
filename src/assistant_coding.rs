//! Exact, bounded source-text patching. Never writes files or executes code.
//! The host supplies the original source and explicitly selected edits.
use serde::{Deserialize, Serialize};

const MAX_SOURCE: usize = 131072;
const MAX_OUTPUT: usize = 131072;
const MAX_EDITS: usize = 32;
const MAX_REPLACEMENT: usize = 32768;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Edit {
    /// UTF-8 byte offsets, in the original source, end exclusive.
    pub start: usize,
    pub end: usize,
    pub expected: String,
    pub replacement: String,
}

#[derive(Debug, PartialEq, Eq)]
pub enum PatchError {
    Limit, InvalidRange, Overlap, StaleText, NoChange, InvalidText,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct PatchResult {
    pub source: String,
    pub edits_applied: usize,
    pub original_bytes: usize,
    pub result_bytes: usize,
    pub compilation_verified: bool,
    pub tests_verified: bool,
}

/// Edits must arrive in ascending order, with no overlapping or identical
/// starting positions. Offsets and old text are validated against the original,
/// not a partially modified buffer. No implicit search-and-replace.
pub fn patch(original: &str, edits: &[Edit]) -> Result<PatchResult, PatchError> {
    if original.len() > MAX_SOURCE || edits.is_empty() || edits.len() > MAX_EDITS {
        return Err(PatchError::Limit);
    }
    if original.contains('\0') { return Err(PatchError::InvalidText); }
    let mut previous_end = 0;
    let mut previous_start = None;
    let mut output_size = original.len();
    for edit in edits {
        if edit.start > edit.end || edit.end > original.len()
            || !original.is_char_boundary(edit.start) || !original.is_char_boundary(edit.end) {
            return Err(PatchError::InvalidRange);
        }
        if edit.start < previous_end || previous_start == Some(edit.start) {
            return Err(PatchError::Overlap);
        }
        if edit.replacement.len() > MAX_REPLACEMENT || edit.expected.len() > MAX_SOURCE {
            return Err(PatchError::Limit);
        }
        if edit.replacement.contains('\0') { return Err(PatchError::InvalidText); }
        if original.get(edit.start..edit.end) != Some(edit.expected.as_str()) {
            return Err(PatchError::StaleText);
        }
        if edit.expected == edit.replacement { return Err(PatchError::NoChange); }
        output_size = output_size.checked_sub(edit.end-edit.start)
            .and_then(|n| n.checked_add(edit.replacement.len())).ok_or(PatchError::Limit)?;
        previous_start=Some(edit.start);
        previous_end=edit.end;
    }
    if output_size > MAX_OUTPUT { return Err(PatchError::Limit); }
    let mut source=String::with_capacity(output_size);
    let mut cursor=0;
    for edit in edits {
        source.push_str(&original[cursor..edit.start]);
        source.push_str(&edit.replacement);
        cursor=edit.end;
    }
    source.push_str(&original[cursor..]);
    if source==original { return Err(PatchError::NoChange); }
    Ok(PatchResult {
        original_bytes:original.len(),result_bytes:source.len(),source,
        edits_applied:edits.len(),compilation_verified:false,tests_verified:false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn e(start:usize,end:usize,old:&str,new:&str)->Edit{
        Edit{start,end,expected:old.into(),replacement:new.into()}
    }
    #[test]
    fn exact_multiple_edits_are_applied_to_original_offsets(){
        let result=patch("a=1; b=2;", &[e(2,3,"1","100"),e(7,8,"2","20")]).unwrap();
        assert_eq!(result.source,"a=100; b=20;");
        assert_eq!(result.edits_applied,2);
        assert!(!result.compilation_verified&&!result.tests_verified);
    }
    #[test]
    fn stale_overlap_and_out_of_order_are_rejected(){
        assert_eq!(patch("abc",&[e(0,1,"z","x")]),Err(PatchError::StaleText));
        assert_eq!(patch("abc",&[e(0,2,"ab","x"),e(1,3,"bc","y")]),Err(PatchError::Overlap));
        assert_eq!(patch("abc",&[e(2,3,"c","x"),e(0,1,"a","y")]),Err(PatchError::Overlap));
        assert_eq!(patch("abc",&[e(0,0,"","x"),e(0,0,"","y")]),Err(PatchError::Overlap));
    }
    #[test]
    fn unicode_boundaries_and_insert_delete(){
        let s="نور";
        assert_eq!(patch(s,&[e(1,2,"","x")]),Err(PatchError::InvalidRange));
        assert_eq!(patch(s,&[e(0,0,"","AI "),e(4,6,"ر","")]).unwrap().source,"AI نو");
    }
    #[test]
    fn bounds_and_noop(){
        assert_eq!(patch("abc",&[]),Err(PatchError::Limit));
        assert_eq!(patch("abc",&[e(0,1,"a","a")]),Err(PatchError::NoChange));
        assert_eq!(patch("abc",&[e(0,1,"a","\0")]),Err(PatchError::InvalidText));
        assert_eq!(patch("abc",&[e(0,1,"a",&"x".repeat(MAX_REPLACEMENT+1))]),Err(PatchError::Limit));
        assert_eq!(patch(&"x".repeat(MAX_SOURCE),&[e(0,0,"","y")]),Err(PatchError::Limit));
    }
}
