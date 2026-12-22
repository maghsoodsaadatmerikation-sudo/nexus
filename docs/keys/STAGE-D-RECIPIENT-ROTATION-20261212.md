# Stage D recipient rotation — candidate only (2026-12-12)

Related: #104, #714. No activation or release authorization.

## Direct observations

- Owner handset reported a successful synthetic CMS round trip using the candidate certificate. This is not a production restore.
- Railway read-only service backup listing for service 0032fc74-2c52-475d-b9df-9dca59237d93, project 2ac7887b-d67a-48be-8a7b-bd54092893ae, production environment 56c4bc45-0e62-4aa9-832f-884bb1aa620c: returned volume instance e2d7afde-8f4c-428e-9d9e-ee60405192b7, backups=[], schedules=[].
- This does not establish that no off-provider copies exist. The original recipient private-key passphrase is unavailable. Historical ciphertext remains at risk of being unreadable.

- Independent local OpenSSL verification of supplied PEM: self-signature OK (time check disabled for signature-only verification); CA:FALSE; critical Key Encipherment. Validity dates 2026-12-12 15:43:43 UTC to 2027-12-12 15:43:43 UTC. DER SHA-256 fingerprint matches handset: 8B:CA:89:44:E3:77:58:A4:89:34:08:69:55:FA:8D:86:D9:01:C9:10:73:E4:34:63:9A:CD:F3:0D:79:0F:FE:EA. PEM SHA-256 b3609fcf12be61c528c662bedc51601c159d3104e5144578c50ac597195ef5be; git blob 725159a0d102d790840d3642a9b6249f88697537 matches fetched branch blob.

## Observed dependency chain

- .github/workflows/stage-d-encrypted-volume-capture.yml pins the active PEM file SHA-256 and exact deployment/source/volume confirmations.
- scripts/stage-d-encrypted-escrow.py pins the same PEM SHA-256 and emits recipient_cert_sha256.
- scripts/stage-d-run-log-anchor.py imports the escrow pin and checks receipts and run anchors.
- scripts/verify-stage-d-uploaded-artifact.py checks transport through the anchor module, not private recovery.
- Preserve the legacy recipient and exact historical revision for verification; do not silently reinterpret old receipts under the candidate.

## Gates before activation

1. Independently validate the candidate PEM file digest, DER fingerprint, self-signature, validity, and key usage. Owner retains encrypted key and passphrase separately, with an independent secure copy.
2. Inventory historical encrypted artifacts and owner-held off-provider copies; never delete legacy ciphertext or certificates. Document any recovery uncertainty.
3. Re-observe exact provider deployment, source revision, original volume identity and account/credential/cost eligibility. Distinguish provider volume instance ID from volume ID. No paid action or mutation.
4. Implement a versioned recipient selection with immutable allowlisted fingerprints and explicit owner confirmation. Keep historical receipt verification bound to its capture revision. Add synthetic old/new, mismatch, unknown and tampered recipient rejection tests; preserve current fail-closed behavior.
5. Review and test exact PR head before any main merge or activation; explicit owner approval of recipient and capture target remains necessary.
6. Only then perform separately approved read-only capture, ciphertext transfer, private owner decryption and isolated integrity/restore verification. Never restore over production.

No production data, secret, token, private key or passphrase belongs in this document, repository, chat or CI. No backup was created, and no provider restore or deploy was performed.
