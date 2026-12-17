# Responding to questions about inner life

Studio uses the same text cues in the offline guide, public chat, configured gateway and on-device request builder. The cues cover examples in Persian and English. They select wording for a response. They have no clinical validation and cannot determine whether anyone is safe. A provider can ignore the guidance, especially a small on-device model.

## Response design

* Start with what the user asks for. Listening, exploring and taking one practical step need different responses. If someone asks just to be heard, avoid an exercise or an interview.
* For personal questions, separate the event, the emotion, and a possible interpretation. Invite correction. In a relationship, another person's motives remain unknown.
* Distinguish empirical questions about the mind from philosophical and faith perspectives on the soul. Allow a religious or secular reading. Avoid imposing meaning on a loss, claiming to know divine intent, or treating dreams as predictions. Keep natal data and sky-based tone out of recognized support requests.
* Distinguish education from personal assessment. Avoid diagnoses and medication changes. Acknowledge distress without confirming persecution, possession or other unverified explanations.
* For recognized danger statements, show immediate local help before waiting for a model. A local guide reply can be used without a network. A model request still requires explicit review, even with a previous direct-send grant. No automatic call, contact lookup, notification or intervention occurs. The application cannot monitor a person's safety.

## Calibrating a reply

The planner chooses a response style for the current turn. The online request carries guidance, while the offline guide chooses among fixed lines. The compact version retains the user's requested mode and boundaries when the public request is close to its byte limit or an on-device model is selected.

| Aim | Check a reply for |
| --- | --- |
| Validation | Connect the feeling to its context. Leave unsupported conclusions open. |
| Mirroring | Paraphrase a specific detail at the speaker’s level of intensity. Skip praise, imitation and claims of personal intimacy. |
| Recognition | Attend to an expressed need, contribution, value or limit. Accept a correction and retire the rejected label. |
| Mentalizing | Distinguish the event, the speaker’s experience and a possible interpretation. Leave room for uncertainty, including about someone else’s intentions. |

A request to listen takes precedence over routine exploration. A request for practical help gets one optional action or a way of saying something. A person describing overwhelm can get a brief pause without more questions. An explicit safety cue or essential medical guidance takes priority over these choices. Test “I feel unseen” alongside “I feel unseen. Just listen.” and “I feel unseen. What can I say?” to check for differences in the actual response.

If public chat is unavailable, an eligible support draft can offer a switch to the local guide. Choosing it answers locally and keeps subsequent turns in local mode until the user switches back. This cannot recall a message already sent online. It does not retry the message or silently insert a guide response. Editing the draft clears the offer. Urgent safety guidance remains immediate.

## Faith and comfort

The design draws on [gentleness and consultation](https://quran.com/3/159), [human dignity](https://quran.com/17/70) and [restraint about suspicion](https://quran.com/49/12). These inform tone and respect for agency. No belief is inferred from language, name or background.

For recognized invitations, the guide has a small set of passages. A paraphrase and a personal reflection are separate from the Arabic excerpt, which is included for a verse request. The references are [remembrance and rest](https://quran.com/13/28), [Jacob naming his sorrow](https://quran.com/12/86), [hope in mercy](https://quran.com/39/53), [nearness in prayer](https://quran.com/2/186) and [ease alongside hardship](https://quran.com/94/5). They are prompts for reflection. They do not predict outcomes or replace care.

Mentioning prayer or reporting a relative's advice does not by itself request a passage. The planner checks for common refusals, requests for secular wording and requests just to listen. It does not carry an invitation to quote scripture into the next reply. A short new invitation can use a topic from the preceding included exchange. The offline guide cannot verify arbitrary verse numbers or provide a full commentary.

## Boundaries

The planner reads the latest user text. For a small set of follow-ups it may consult the preceding user turn on the same branch. Public follow-ups can use only a complete exchange included from the same configuration. The planner ignores uploaded material, retrieved passages, other chats, stored preferences and assistant guesses. It creates no mental health profile, remote classification request or risk log.

Normal chat history, user-selected context and provider data policies still apply. The actual draft and recent messages may be sent when the user sends online. Fixed guidance appears in the review payload and may reveal the nature of the question. The immediate local notice contains no quotation and clears on editing and private reset. Offline answers are fixed examples. They do not perform an assessment or independently understand a person's history.

Cues can miss indirect statements, other languages, slang and spelling variants. A quotation can be mistaken for a disclosure. Translation and fiction are especially ambiguous. The guide does not substitute for emergency help or clinical care. Do not report the fixture pass rate as real-world accuracy.

## Verification

Run the following checks after rebuilding the standalone and static packages.

    node scripts/test-studio-core.mjs
    node scripts/test-studio-support.mjs
    node scripts/test-studio-public-refresh.mjs
    python3 scripts/test-studio-gateway-errors-browser.py
    python3 scripts/build-studio-static.py --check

The tests use synthetic messages and intercepted requests. For human review, compare equivalent English and Persian cases, including indirect language, ambiguous spiritual metaphors, reports about someone else and changes of topic. Check whether each response answers the question, preserves agency, treats uncertainty honestly and escalates proportionately. Review real model output separately from routing tests. Use fictional cases without identifying information.

## References for the response design

* [Motivational interviewing skills, including affirmation and reflective listening](https://www.ncbi.nlm.nih.gov/books/NBK603742/table/article-160730.table2/)
* [Health Education England curriculum for mentalisation-based training](https://www.hee.nhs.uk/sites/default/files/documents/National%20curriculum%20for%20mentalisation%20based%20training_0.pdf)
* [WHO psychological first aid and respect for culture](https://www.who.int/publications/i/item/9789241548205)
* [NIMH support during suicidal thoughts](https://www.nimh.nih.gov/health/publications/5-action-steps-for-helping-someone-in-emotional-pain)
* [NSW Health communication during psychosis](https://www.health.nsw.gov.au/mentalhealth/psychosocial/strategies/Pages/communicating-psychosis.aspx)
* [NHS urgent help for hallucinations and dangerous commands](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/hallucinations-hearing-voices/)
* [NHS poisoning](https://www.nhs.uk/conditions/poisoning/)
* [NHS bereavement](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/grief-bereavement-loss/)
* [NIMH anxiety](https://www.nimh.nih.gov/health/topics/anxiety-disorders), [depression](https://www.nimh.nih.gov/health/publications/depression) and [medications](https://www.nimh.nih.gov/health/topics/mental-health-medications)
