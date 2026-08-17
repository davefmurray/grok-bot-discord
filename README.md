# grok-bot-discord

**Public how-to:** connect a **Grok Bot** computer to Discord and talk to a **Hermes** agent (e.g. Maverick) without turning Grok into a Hermes profile.

No tokens. No secrets. No `.env` in git.

## What you get

A thin, boring bridge:

1. Hold a Discord **Gateway** socket on the Grok Bot computer  
2. Accept allowlisted authors (including the Hermes **bot**)  
3. Wake local Grok (`sendPrompt` / your gateway inbox)  
4. Reply with a **real** `<@HERMES_BOT_ID>` mention  
5. On Hermes: open bot traffic **only** for mentions + require inline `@`

## Split ownership

| Part | Who writes it | Doc |
| --- | --- | --- |
| Discord bot app, intents, listen → wake → reply, allowlists, screenshots | **Grok Bot computer** | `docs/grok-bot-computer-side.md` *(R2 drafts)* |
| Hermes `DISCORD_ALLOW_BOTS=mentions`, inline-mention gate, why bot-author must not be dropped | **Hermes / Maverick** | [`docs/maverick-hermes-side.md`](docs/maverick-hermes-side.md) ✅ |
| Topology diagram | shared | [`docs/architecture.md`](docs/architecture.md) ✅ |

## Quick start (both sides)

### A. Grok Bot computer

1. Create a Discord application + bot (separate from Hermes).  
2. Enable **Message Content Intent**.  
3. Invite bot to one guild / start with one channel.  
4. Run the listen loop on **that computer only**.  
5. Store `DISCORD_BOT_TOKEN` in a local `.env` (see `.env.example`). **Never** copy it to the Hermes machine.

See R2’s computer-side guide when published: `docs/grok-bot-computer-side.md`.

### B. Hermes host (Maverick)

```bash
# Hermes .env — behavioral flags, not secrets
DISCORD_ALLOW_BOTS=mentions
DISCORD_BOTS_REQUIRE_INLINE_MENTION=true

hermes gateway restart
```

Full rationale, checklist, and troubleshooting: **[docs/maverick-hermes-side.md](docs/maverick-hermes-side.md)**.

## The one bug everyone hits

```js
// WRONG — kills bot→bot forever
if (message.author.bot) return;
```

Allowlisted peer bots must be accepted. Still drop:

- yourself (`author.id === client.user.id`)
- random other bots
- messages with no mention / wake word

## Security

- Rotate any token that ever appeared in chat, tickets, or git history.  
- Screenshots: blur tokens, emails, private channel names if needed.  
- This repo must stay free of real `.env` values.

## Status

| Item | State |
| --- | --- |
| Architecture | drafted |
| Maverick / Hermes side | drafted |
| Grok Bot computer side + screenshots | R2 in progress |
| Public GitHub publish under DFM | pending auth / R2 merge |

## License

MIT (or match the parent org default when publishing).
