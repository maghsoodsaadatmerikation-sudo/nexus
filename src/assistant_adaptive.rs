//! Project-scoped, bounded adaptation from explicit human feedback.
//! No training, inferred traits, authority changes, network or persistence.
use crate::assistant_memory::Mode;
use crate::assistant_router::Intent;
use serde::Serialize;

const MAX_FEEDBACK: usize = 64;
const RECENT_PER_INTENT: usize = 8;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Style { Compact, Standard, Detailed }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Feedback { TooLong, Appropriate, TooShort }

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Basis { CurrentRequest, ExplicitPreference, RecentFeedback, Default }

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Recommendation {
    pub style: Style,
    pub basis: Basis,
    pub observations: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AdaptiveError { InvalidId, WrongProject, TemporaryMode, Capacity, ConflictingIntent, NotFound }

struct Observation { id: String, intent: Intent, feedback: Feedback }

/// The host must bind each instance to an authenticated user's project and
/// record feedback only from the user about a real response in that project.
/// No response content, model text or credentials are stored.
pub struct AdaptiveProfile {
    project: String,
    preferences: Vec<(Intent, Style)>,
    observations: Vec<Observation>,
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 128 &&
        id.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

impl AdaptiveProfile {
    pub fn new(project: &str) -> Result<Self, AdaptiveError> {
        if !valid_id(project) { return Err(AdaptiveError::InvalidId); }
        Ok(Self { project: project.into(), preferences: Vec::new(), observations: Vec::new() })
    }

    fn scope(&self, project: &str) -> Result<(), AdaptiveError> {
        if project != self.project { return Err(AdaptiveError::WrongProject); }
        Ok(())
    }

    fn writable(&self, project: &str, mode: Mode) -> Result<(), AdaptiveError> {
        self.scope(project)?;
        if mode == Mode::Temporary { return Err(AdaptiveError::TemporaryMode); }
        Ok(())
    }

    /// The latest explicit preference overrides inferred style; None removes it.
    pub fn set_preference(&mut self, project: &str, mode: Mode, intent: Intent, style: Option<Style>)
        -> Result<(), AdaptiveError>
    {
        self.writable(project, mode)?;
        self.preferences.retain(|(i,_)| *i != intent);
        if let Some(style) = style { self.preferences.push((intent,style)); }
        Ok(())
    }

    /// One feedback item per response; a correction replaces the existing vote.
    /// No implicit learning from sensitive content, tool outcomes or model claims.
    pub fn record(&mut self, project: &str, mode: Mode, response_id: &str, intent: Intent, feedback: Feedback)
        -> Result<(), AdaptiveError>
    {
        self.writable(project, mode)?;
        if !valid_id(response_id) { return Err(AdaptiveError::InvalidId); }
        if let Some(previous) = self.observations.iter_mut().find(|o| o.id == response_id) {
            if previous.intent != intent { return Err(AdaptiveError::ConflictingIntent); }
            previous.feedback = feedback;
            return Ok(());
        }
        if self.observations.len() >= MAX_FEEDBACK { return Err(AdaptiveError::Capacity); }
        self.observations.push(Observation { id:response_id.into(),intent,feedback });
        Ok(())
    }

    pub fn remove(&mut self, project: &str, mode: Mode, response_id: &str) -> Result<(), AdaptiveError> {
        self.writable(project,mode)?;
        let index = self.observations.iter().position(|o| o.id == response_id).ok_or(AdaptiveError::NotFound)?;
        self.observations.remove(index);
        Ok(())
    }

    pub fn clear(&mut self, project: &str, mode: Mode) -> Result<(), AdaptiveError> {
        self.writable(project,mode)?;
        self.preferences.clear();
        self.observations.clear();
        Ok(())
    }

    /// Only changes presentation style, never correctness checks or permissions.
    /// Current explicit request > saved preference > recent feedback > default.
    /// Temporary mode never consults saved information.
    pub fn recommend(&self, project: &str, mode: Mode, intent: Intent, requested: Option<Style>)
        -> Result<Recommendation, AdaptiveError>
    {
        self.scope(project)?;
        if let Some(style) = requested {
            return Ok(Recommendation {style,basis:Basis::CurrentRequest,observations:0});
        }
        if mode == Mode::Temporary {
            return Ok(Recommendation {style:Style::Standard,basis:Basis::Default,observations:0});
        }
        if let Some((_,style)) = self.preferences.iter().find(|(i,_)| *i == intent) {
            return Ok(Recommendation {style:*style,basis:Basis::ExplicitPreference,observations:0});
        }
        let mut count=0;
        let mut score=0i32;
        for o in self.observations.iter().rev().filter(|o| o.intent==intent).take(RECENT_PER_INTENT) {
            count+=1;
            score += match o.feedback { Feedback::TooLong => -1, Feedback::Appropriate => 0, Feedback::TooShort => 1 };
        }
        let style=if score >= 2 { Style::Detailed } else if score <= -2 { Style::Compact } else { Style::Standard };
        let basis=if count>=2 && style!=Style::Standard {Basis::RecentFeedback} else {Basis::Default};
        Ok(Recommendation {style,basis,observations:count})
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const N: Mode = Mode::Normal;
    const T: Mode = Mode::Temporary;
    const I: Intent = Intent::DocumentExport;
    #[test]
    fn adaptation_is_intent_specific_and_requires_multiple_votes() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        p.record("p",N,"r1",I,Feedback::TooLong).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Standard);
        p.record("p",N,"r2",I,Feedback::TooLong).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Compact);
        assert_eq!(p.recommend("p",N,Intent::Study,None).unwrap().style,Style::Standard);
        p.record("p",N,"r2",I,Feedback::TooShort).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().style,Style::Standard);
        assert_eq!(p.record("p",N,"r2",Intent::Study,Feedback::TooShort),Err(AdaptiveError::ConflictingIntent));
    }
    #[test]
    fn explicit_choices_and_temporary_mode_override_learning() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        p.set_preference("p",N,I,Some(Style::Detailed)).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().basis,Basis::ExplicitPreference);
        assert_eq!(p.recommend("p",N,I,Some(Style::Compact)).unwrap().basis,Basis::CurrentRequest);
        assert_eq!(p.recommend("p",T,I,None).unwrap().style,Style::Standard);
        assert_eq!(p.record("p",T,"r",I,Feedback::TooLong),Err(AdaptiveError::TemporaryMode));
        assert_eq!(p.recommend("other",N,I,None),Err(AdaptiveError::WrongProject));
        assert_eq!(p.clear("other",N),Err(AdaptiveError::WrongProject));
    }
    #[test]
    fn recent_window_and_removal_are_effective() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        for n in 0..10 {
            p.record("p",N,&format!("r{n}"),I,if n<2 {Feedback::TooLong} else {Feedback::TooShort}).unwrap();
        }
        let r=p.recommend("p",N,I,None).unwrap();
        assert_eq!(r.style,Style::Detailed);
        assert_eq!(r.observations,8);
        p.remove("p",N,"r9").unwrap();
        p.clear("p",N).unwrap();
        assert_eq!(p.recommend("p",N,I,None).unwrap().observations,0);
    }
    #[test]
    fn bounded_and_revisable() {
        let mut p=AdaptiveProfile::new("p").unwrap();
        for n in 0..MAX_FEEDBACK {p.record("p",N,&format!("r{n}"),I,Feedback::Appropriate).unwrap();}
        assert_eq!(p.record("p",N,"extra",I,Feedback::TooLong),Err(AdaptiveError::Capacity));
        assert!(p.record("p",N,"r0",I,Feedback::TooShort).is_ok());
        p.remove("p",N,"r0").unwrap();
        assert!(p.record("p",N,"extra",I,Feedback::TooLong).is_ok());
        assert_eq!(p.record("p",N,"../x",I,Feedback::TooLong),Err(AdaptiveError::InvalidId));
    }
}
