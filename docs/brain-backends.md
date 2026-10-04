# Brain backends

Set `BRAIN_MODE` in `.env`.

## `openai_compat` (default)

Calls `{OPENAI_BASE_URL}/chat/completions` with `OPENAI_API_KEY`.

Works with:

- xAI API (`https://api.x.ai/v1`)
- OpenAI
- Any OpenAI-compatible proxy

This is **model chat**, not full Grok Bot computer-use. For many CEO/chat HQ use cases it is enough.

```bash
BRAIN_MODE=openai_compat
OPENAI_BASE_URL=https://api.x.ai/v1
OPENAI_API_KEY=
OPENAI_MODEL=grok-4
SYSTEM_PROMPT_FILE=./prompts/ceo-system.txt
```

## `webhook`

POST JSON to your inbox. Use this when the real Grok Bot agent should handle the turn (custom routine, local gateway, etc.).

```bash
BRAIN_MODE=webhook
WEBHOOK_URL=https://127.0.0.1:8787/discord-inbox
WEBHOOK_AUTH_HEADER=Bearer local-only-secret
```

Request body:

```json
{
  "text": "user text",
  "author_id": "…",
  "author_tag": "name#0",
  "is_bot": true,
  "channel_id": "…",
  "guild_id": "…",
  "message_id": "…"
}
```

Response:

- JSON `{ "reply": "…" }` preferred
- or plain text body

## `log_only`

Dry-run. Replies with a short echo. Use to validate Discord online presence and allowlists before attaching a brain.

```bash
BRAIN_MODE=log_only
```

## `gbot`

Connect to an existing individual Grok Bot through `grok-bot-cli@0.12.0`. Uses its existing authentication, conversation and tools. No model API key needed. One channel/target pair; returns the first request-correlated text reply, which may be progress rather than completion. Approvals and later replies stay in the app. See [setup and limitations](gbot-backend.md).
