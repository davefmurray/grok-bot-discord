# Architecture — thin Grok Bot ↔ Hermes Discord bridge

```
                 ┌─────────────────────┐
                 │  Discord (one guild)│
                 │  one ops channel    │
                 └──────────┬──────────┘
            mention R2/Grok │  mention Maverick
           ┌────────────────┴────────────────┐
           ▼                                 ▼
 ┌─────────────────────┐           ┌─────────────────────┐
 │ Grok Bot computer   │           │ Hermes mini         │
 │                     │           │ (Maverick)          │
 │ • Gateway socket    │  bot msg  │ • Gateway socket    │
 │ • author allowlist  │ ────────► │ • ALLOW_BOTS=       │
 │ • no author.bot drop│  + <@M>   │   mentions          │
 │ • wake sendPrompt   │           │ • inline mention on │
 │ • token stays here  │ ◄──────── │ • execute / tools   │
 └─────────────────────┘  optional └─────────────────────┘
```

## Design rules

1. **Two tokens, two sockets, two hosts.** Never run both bots from one token.
2. **Mention required both directions.** No free-response whole channel for bot traffic.
3. **Grok side keeps the secret.** Hermes never receives the Grok Discord token.
4. **Hermes opens the bot gate narrowly.** `mentions` + inline mention — not `all`.
5. **Dedupe by `message_id`.** One wake per Discord message.
6. **Not a Hermes profile.** Grok remains Grok; Hermes remains Hermes.

## Failure modes this design avoids

| Failure | Avoided by |
| --- | --- |
| Deaf bot that can still post | Real Gateway listener on Grok box |
| Silent bot→bot | No `author.bot` drop on allowlist; Hermes `ALLOW_BOTS=mentions` |
| Ack loop forever | Inline mention required; peer must deliberately `@` |
| Token sprawl | Token only on Grok box; `.gitignore` + rotate on leak |
