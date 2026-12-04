# NEXUS Cognitive Resilience v1

The Studio chat now checks the browser's explicit offline signal before
dispatching a reviewed remote inference request. On-device inference and
loopback gateways are not blocked by this signal. The browser signal is a
heuristic, not a proof of provider availability; an online browser can still
experience a connection failure.

When the offline guard fires, it retains the draft and existing conversation,
revokes direct-send permission, clears the previous request review and shows
a specific non-dispatch notice. The recovery button prepares a fresh review
without sending anything. Reconnection does not queue or automatically
replay any prompt. The guard precedes public quota decrement and provider
dispatch. Generic incomplete streaming failures also offer fresh review,
not an automatic retry. Existing quota errors still require readiness review.

No additional local model is installed, provider switch is performed, or
paid service is provisioned. The draft remains tab-local under existing
privacy and archive rules; closing the tab can lose unsaved work. The
offline guard does not provide durable delivery, verify actual provider
health or guarantee that a remote request failed before reaching a provider
when the network drops after dispatch. The existing no-refund policy applies
to attempted requests.

The existing browser gateway-error witness now includes four synthetic
assertions for offline non-dispatch, draft preservation, no replay after
reconnection and explicit recovery review. English and Persian notices are
included; existing locale fallback rules apply. Standalone and public
Studio bundles and offline integrity values are updated.

Verification: python scripts/test-studio-gateway-errors-browser.py;
python scripts/build-studio.py --check;
python scripts/build-studio-static.py --check.
Fresh CI and separate deployment verification are required.
