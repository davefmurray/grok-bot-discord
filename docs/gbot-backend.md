# Connect Discord to an existing Grok Bot

`BRAIN_MODE=gbot` connects this bridge to [ScriptedAlchemy/grok-bot-cli](https://github.com/ScriptedAlchemy/grok-bot-cli), using the bot's existing conversation and capabilities.

```text
Allowlisted Discord message
  → this bridge (author/channel checks, one active request)
  → gbot send (existing Grok Bot authentication)
  → selected Grok Bot
  → gbot thread (match the original request ID)
  → reply to the original Discord message
```

The CLI owns Grok authentication and gateway access. The bridge owns Discord authentication, filtering and delivery. No private gateway implementation is copied into this repository. No OpenAI/xAI API key is required for this mode.

## Current scope

This is an opt-in first integration, checked against **grok-bot-cli 0.12.0**. It sends once and waits up to two minutes for the first visible, correlated text reply. That reply may be an acknowledgment or progress update, so it is labeled **work may continue in the app**. It is not proof the task finished. Later replies are not automatically forwarded after the wait ends or a reply is returned.

- Exactly one allowlisted guild and channel, one configured individual bot ID, one active bridge request. A group target is rejected before sending.
- Every allowed author in that channel shares the selected bot's existing context and access. Use a dedicated bot whose context and tools are appropriate for everyone who can read the Discord channel. All channel readers can see replies, even if they cannot invoke the bot.
- A human message received while busy gets a visible “not sent” response; it is not queued. Bot messages while busy are ignored.
- Approval cards produce a notice to open Grok Bot. The bridge never approves actions.
- Unknown delivery is never automatically resent. A timeout ends observation, not the work running in Grok.
- Tool traces, uncorrelated replies and unsupported message types are not forwarded. Long replies are capped at 12,000 characters.
- No automatic Hermes handoff: peer mentions are not appended, literal Discord user mentions are neutralized, and notification mentions are disabled. Explicit peer routing is future work.
- No persistent jobs/restart recovery, unsolicited bot-message forwarding, cancellation command, file transfer or per-thread target mapping yet.

## Configure on the existing bridge host

Use **Node 22.19+** (prefer a maintained Node 22/24 release). Install the pinned CLI in an isolated prefix so an existing `gbot` wrapper is not overwritten:

```bash
npm install --prefix "$HOME/.local/share/grok-discord-cli" --ignore-scripts grok-bot-cli@0.12.0
```

In the bridge's local `.env`, retain your Discord token and author/guild/channel allowlists, and set:

```dotenv
BRAIN_MODE=gbot
GBOT_BIN=/absolute/path/to/.local/share/grok-discord-cli/node_modules/.bin/gbot
GBOT_TARGET_ID=STABLE_INDIVIDUAL_BOT_ID
GBOT_TIMEOUT_MS=120000
GBOT_POLL_MS=2000
MAX_INFLIGHT_PER_CHANNEL=1
REQUIRE_BOT_MENTION=true
```

Use an absolute executable path; `~` is not expanded. `DISCORD_PEER_MENTION_ID` is optional in this mode. Use `gbot bots list --json` in the intended authenticated session to identify the exact bot ID. Names are deliberately not used for routing. Resolve/sign in before running under a background service; the review did not prove headless Keychain access on your host.

The pinned CLI can use the existing Grok Bot app session. If the deployment already uses a localhost gateway/tunnel, the current CLI requires `GROK_BOT_ALLOW_LOCAL_GATEWAY=1` alongside its existing locally configured gateway URL/token. Keep credentials on the host. Do not enable the unrestricted-gateway escape hatch or copy production tokens to another machine.

Setting the environment does not start a bot. When deploying, replace the existing bridge process; do not launch a second process for the same Discord identity. The code branch has not been deployed or configured against a live account.

## How replies are matched

1. Verify the CLI version and resolve/read the configured individual target.
2. Run `gbot send --json --gateway --no-history --reply-mode manual TARGET PROMPT` once.
3. Require `delivery=accepted`, the expected target, and a `messageId` receipt.
4. Read the last 200 transcript entries. Find the source entry by that exact `messageId`, then its `requestId`.
5. Forward only `send-message` entries with that same `requestId` and `message.type=text`.

No “latest reply” guessing. Missing correlation, schema changes, or a lost history window produce a status message. CLI processes have time/output bounds; arguments are passed without a shell. The subprocess does not inherit the Discord token, alternate-brain credentials, or a Codex source thread. CLI plaintext history is disabled for bridge calls; this does not disable the Grok application's own conversation storage.

## Validation

Run `npm test` and `npm run check`. Tests cover correlation, unrelated messages, approvals, unknown sends, timeout handling, CLI process argument safety, configuration bounds and handler concurrency. A separate smoke check used the published 0.12.0 executable against a loopback-only mock gateway, proving the actual command/JSON contract without logging in to Discord or contacting a live Grok bot.

Upstream source contract: [send](https://github.com/ScriptedAlchemy/grok-bot-cli/blob/v0.12.0/src/cli/send.tsx), [thread](https://github.com/ScriptedAlchemy/grok-bot-cli/blob/v0.12.0/src/cli/thread.tsx), [gateway](https://github.com/ScriptedAlchemy/grok-bot-cli/blob/v0.12.0/src/core/gateway.js), [reply correlation](https://github.com/ScriptedAlchemy/grok-bot-cli/blob/v0.12.0/src/core/relay/intake.js). Review these before changing the version pin.

Repeat the packaged CLI smoke test without live credentials or Discord traffic:

```bash
GBOT_SMOKE_BIN=/absolute/path/to/gbot node scripts/verify-gbot-cli.mjs
```

The script forces a loopback-only test gateway and synthetic credentials in its own process.
