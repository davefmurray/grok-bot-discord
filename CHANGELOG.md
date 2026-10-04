# Changelog

## 0.3.0 — 2026-10-04

### Existing Grok Bot integration

- Add opt-in `BRAIN_MODE=gbot`, using `grok-bot-cli@0.12.0` to send Discord messages to an existing individual Grok Bot.
- Verify the configured target, send once, and match visible replies by the original request ID. Unknown sends are not retried.
- Keep approvals in the Grok Bot app and disable automatic peer mentions for this backend.
- Add setup instructions and a reproducible test using the published CLI with a local fake gateway.

### Reliability and privacy

- Fix ignored, duplicate and busy messages incorrectly releasing another request's channel slot.
- Tell humans when a busy bridge has not sent their message; busy rejections no longer mark the message completed.
- Preserve multiline text and indentation. Honor the human mention configuration while retaining a mention/wake-word requirement for peer bots.
- Stop posting raw backend errors and logging message previews.
- Patch locked `undici` from 6.28.0 to 6.29.0; correct the lockfile's root version metadata.

### Requirements and limits

- Node.js 22.19+; CI covers Node 22 and 24.
- The optional Grok Bot backend requires the pinned community CLI 0.12.0 and existing authenticated access. Other brain modes remain available.
- Initial scope: one guild/channel and one bot. The bridge returns the first correlated text response, which may be progress rather than task completion. Later background replies, persistent job recovery, queues, file transfer and cancellation controls are not included.
- This release does not restart or reconfigure running bots.

### Verification

- 22 automated tests and source syntax checks.
- Published CLI 0.12.0 verified against a loopback-only mock gateway: one send, correct reply correlation, no live Discord/Grok traffic.
- Production dependency audit: zero reported vulnerabilities at release preparation.
