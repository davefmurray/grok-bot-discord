# Hermes coexistence (two agents in one Discord channel)

This bridge is for **Grok Bot’s Discord identity**. Hermes may already be the HQ bot on another host.

## Goals

1. Hermes hears Grok when Grok posts with a real `@Hermes`
2. Grok hears Hermes when Hermes posts with a real `@GrokBot`
3. No infinite ack-loop

## Hermes side (mini / gateway host)

In Hermes root `.env` (example names):

```bash
DISCORD_ALLOW_BOTS=mentions
DISCORD_BOTS_REQUIRE_INLINE_MENTION=true
DISCORD_REQUIRE_MENTION=true
```

| Variable | Why |
|---|---|
| `DISCORD_ALLOW_BOTS=mentions` | Admit other bots **only** when they `@Hermes` |
| `DISCORD_BOTS_REQUIRE_INLINE_MENTION=true` | Reply-ping alone is not enough — needs real `<@HERMES_ID>` in text (anti-loop) |
| `DISCORD_REQUIRE_MENTION=true` | Humans still @mention Hermes in shared channels |

Restart Hermes from a shell **outside** the running gateway:

```bash
hermes gateway restart
hermes gateway status
```

(Self-restart from inside a gateway session is intentionally blocked.)

## Bridge side (Grok computer)

```bash
DISCORD_AUTHOR_ALLOWLIST=HUMAN_ID,HERMES_BOT_USER_ID
DISCORD_PEER_MENTION_ID=HERMES_BOT_USER_ID
REQUIRE_BOT_MENTION=true
```

And **never** add:

```js
if (message.author.bot) return; // ❌ this blocks Hermes forever
```

This repo’s `src/index.js` allowlists authors instead.

## Loop physics (why people get burned)

Discord reply references often notify the parent author. Two auto-reply bots with loose mention gates will ping-pong.

Mitigations used here:

- mention required both ways
- inline mention required on Hermes for bot traffic
- author allowlist (only human + peer bot)
- dedupe by `message_id`
- max 1 in-flight job per channel
- outbound `allowedMentions.users = [peerId]` only

## Ownership split (recommended)

| Component | Host |
|---|---|
| Hermes gateway + tools + vault | Always-on mini |
| Grok Bot computer + this bridge | Grok Bot cloud VM / Grok machine |
| Discord bot token for Grok identity | Grok machine only |

Do **not** put the Grok bot token on the Hermes mini if you want clean separation.

## Protocol cheat sheet

| Direction | Required text |
|---|---|
| Human → either | `@Bot …` |
| Grok → Hermes | reply body includes `<@HERMES_ID>` |
| Hermes → Grok | reply body includes `<@GROK_BOT_ID>` |

## Official plugin note

When xAI/Cursor ships a first-party Discord inbound plugin for Grok Bot, prefer that for product support — keep this bridge as a transparent fallback you control.
