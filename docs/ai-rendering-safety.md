# AI answer and citation safety

Assistant answers use plain React text, a small Markdown subset, and a strict
public-path allowlist. A URL must be an exact known public catalogue/guide route
or approved detail shape: no scheme, protocol-relative URL, backslash, encoded
path, query, fragment, whitespace, private settings, API or auth route.
Generated inline links activate only if they exactly match the safe sources
returned by the server, except the fixed contact and counselling links. Search
promotion entries are not treated as evidence. Source chips are validated,
deduplicated, bounded, and visually labelled as matched pages, not a verification
of every sentence. Source navigation to historical guides/hub remains available.

Final answer mode is reported separately from retrieval success. The completion
event records whether the actual answer is a reviewed guide, conversation,
unavailable, model with matched sources, source-only fallback, general model
guidance without a matched source, or general fallback. A provider failure before
the first released text can use the existing deterministic fallback; after live
text has been released, the request is treated as interrupted, not silently
completed. The NVIDIA stream requires a terminal event and rejects explicit
truncation; completed OpenAI/Anthropic responses must have normal finish/stop
reasons. The API and browser require explicit completion and discard interrupted
answers from displayed history, analytics completion and consented persistence.

New homepage questions use a one-use, 60-second in-memory handoff. The new
navigation never contains the question in the URL, referrer or browser storage.
Old query links do not auto-submit. Recognizable account capability URLs, bearer
credentials and assistant proofs are masked in questions/history and streamed
output (including split chunks). This is not a general personal-data detector;
the interface asks users not to enter secrets or personal IDs. An enabled external
model may process a question regardless of chat storage consent. The prior signed
session ownership, private proof, and explicit consent rules remain unchanged.

The conversation region is keyboard focusable and labelled; incremental text is
not announced on every token. A concise live status signals preparing, streaming,
and completed states. User and assistant messages have speaker labels, the submit
control has a visible/accessibility name, and IME composition does not trigger
submission. Errors are announced and partial responses are never passed off as
finished. Scoped tests use local synthetic provider responses only.
