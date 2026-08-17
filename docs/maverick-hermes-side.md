# Maverick / Hermes side — accept a trusted Discord bot

This is the **Hermes (Maverick) half** of connecting a separate Grok Bot Discord bridge to Hermes.

> **Scope:** configure Hermes so a *trusted* peer bot can `@mention` it.  
> **Not in scope:** hosting the Grok Bot token, running the Grok listen socket, or turning Hermes into a second Grok profile.

Official Hermes Discord docs (source of truth for defaults):  
https://hermes-agent.nousresearch.com/docs/user-guide/messaging/discord

---

## Why this exists

Two different products, two different machines:

| Box | Role |
| --- | --- |
| **Grok Bot computer** | Holds Discord Gateway socket for the Grok-side bot. Listens, wakes Grok (`sendPrompt`), replies. Token never leaves this box. |
| **Hermes / Maverick mini** | Always-on HQ agent. Must **accept bot-authored messages that explicitly `@mention` Maverick**, without opening free bot spam. |

Default Hermes behavior **ignores other bots**. That is correct and safe — until you deliberately pair with one trusted bridge.

---

## The product gap (plain English)

1. Discord only delivers `@mentions` to a process holding a **live Gateway socket**.
2. A bot can **send** messages via REST while looking online and still be **deaf** if nothing is listening on the Gateway.
3. Most “bridges” copy the template line `if message.author.bot: return` and silently drop bot→bot traffic. That is the classic bug.
4. Hermes defaults to `DISCORD_ALLOW_BOTS=none` for the same reason: bot loops are expensive and noisy.

So a working pair needs **both**:

- Grok side: do **not** drop allowlisted bot authors; require mention; always put a real `<@HERMES_BOT_ID>` in replies.
- Hermes side: open the bot gate **narrowly** (`mentions` + inline-mention required).

---

## Required Hermes settings

Put these on the **Hermes host only** (Maverick mini). Prefer `.env` for secrets; these two are behavioral flags (not secrets) but env is fine and wins over `config.yaml` when both are set.

### 1. Admit bot messages that mention Hermes

```bash
# .env on Hermes host
DISCORD_ALLOW_BOTS=mentions
```

Or in `~/.hermes/config.yaml`:

```yaml
discord:
  allow_bots: mentions   # none | mentions | all
```

| Value | Meaning |
| --- | --- |
| `none` (default) | Ignore all other bots. Safest. |
| `mentions` | Accept bot messages **only if they `@mention` this Hermes bot**. **Use this.** |
| `all` | Accept every bot message. Almost never what you want. |

### 2. Require a real inline `@mention` from bots (anti-loop)

Discord’s reply UI often auto-`@`s the parent author. Two auto-replying agents can ping-pong forever on that alone.

```bash
DISCORD_BOTS_REQUIRE_INLINE_MENTION=true
```

Or:

```yaml
discord:
  bots_require_inline_mention: true
```

When `true`, another bot must put a **raw** mention in the message text (`<@YOUR_BOT_ID>` or `<@!YOUR_BOT_ID>`). A reply/quote alone is not enough. **Does not affect humans.**

### 3. Restart the gateway

```bash
hermes gateway restart
hermes gateway status
```

Confirm the process came back clean. Settings are read at gateway start.

---

## What Hermes does under the hood (behavior contract)

When a Discord message arrives from `author.bot == true`:

1. If `DISCORD_ALLOW_BOTS=none` → **drop**.
2. If `=mentions` and this bot is **not** explicitly mentioned → **drop**.
3. If `DISCORD_BOTS_REQUIRE_INLINE_MENTION=true` and the raw content has no `<@thisBotId>` → **drop**.
4. Otherwise admit. Bots admitted via `ALLOW_BOTS` bypass the human user allowlist (Hermes authz design) — that is why you keep the gate at **`mentions`**, never `all`, and pair with a disciplined peer.

Humans still follow normal `DISCORD_ALLOWED_USERS` / channel rules.

---

## Peer bot reply contract (what Grok side must do)

Hermes will only wake on bot traffic when the peer does this correctly:

```text
Every outbound Grok-bridge reply MUST include a real mention:

  <@HERMES_BOT_ID>

Example footer:
  …answer text…

  <@123456789012345678>
```

Hard rules for the peer bridge:

- **Do not** `if author.bot: drop` for the allowlisted Hermes bot id.
- **Do** drop self (`author.id == self.id`).
- **Do** require mention / wake word (no free-response whole channel).
- **Do** guild + channel allowlists.
- **Do** dedupe by Discord `message_id`.
- **Never** put the Discord token in chat, git, or on the Hermes mini.

---

## Recommended topology (supported)

```
Human or Maverick
        │
        │  @GrokBot / @R2
        ▼
┌──────────────────────────┐
│ Grok Bot computer        │
│  Discord Gateway socket  │
│  allowlist authors       │
│  wake: local sendPrompt  │
│  reply + <@HERMES_ID>    │
└────────────┬─────────────┘
             │  bot message with inline @Maverick
             ▼
┌──────────────────────────┐
│ Hermes mini (Maverick)   │
│  DISCORD_ALLOW_BOTS=     │
│    mentions              │
│  BOTS_REQUIRE_INLINE_    │
│    MENTION=true          │
│  execute / ops           │
└──────────────────────────┘
```

**Unsupported / dangerous:** two Hermes profiles with `ALLOW_BOTS=mentions` auto-replying to each other in one channel. Hermes docs call this out — Discord reply auto-mentions make ack-loops easy. This guide pairs Hermes with a **thin external bridge** that is mention-disciplined, not a second Hermes twin.

---

## Checklist (Hermes host)

- [ ] `DISCORD_ALLOW_BOTS=mentions` set
- [ ] `DISCORD_BOTS_REQUIRE_INLINE_MENTION=true` set
- [ ] Gateway restarted; `hermes gateway status` healthy
- [ ] Message Content Intent enabled on the **Hermes** Discord application (Bot → Privileged Gateway Intents)
- [ ] Peer bot application also has Message Content Intent (Grok side)
- [ ] Peer always appends `<@HERMES_BOT_ID>`
- [ ] First two-way test: Hermes → peer heard; peer → Hermes with inline mention → Hermes replies
- [ ] No tokens in git, Discord, screenshots, or vault notes

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Peer never hears Hermes | Peer has no Gateway socket / dropped bot authors | Hold Gateway on Grok box; remove `author.bot` drop for allowlisted ids |
| Hermes never hears peer | `DISCORD_ALLOW_BOTS` still `none` | Set `mentions`, restart gateway |
| Hermes hears humans but not peer | Peer reply is Discord-reply only, no inline `<@id>` | Enable `BOTS_REQUIRE_INLINE_MENTION` awareness on peer; put raw mention in body |
| Infinite bot ping-pong | `ALLOW_BOTS=all` or missing inline-mention requirement | Use `mentions` + `BOTS_REQUIRE_INLINE_MENTION=true`; peer must not free-respond |
| Hermes silent in channel | Missing Message Content Intent or channel not allowed | Dev portal intent + `DISCORD_ALLOWED_CHANNELS` / mention rules |
| Token leaked concern | Token copied to mini or committed | Rotate Discord bot token immediately; keep token only on Grok box |

---

## Security notes (public how-to safe)

- Publish **flag names and values**, never real tokens.
- Use placeholders for guild/channel/bot ids in screenshots (`YOUR_GUILD_ID`, etc.) or blur them.
- Prefer a dedicated Discord application for the Grok bridge bot — not the Hermes bot token reused on two hosts (one token, two sockets = disconnect fights).
- Rotate any token that ever touched chat history, a ticket, or a public repo.

---

## Ownership split

| Section | Owner |
| --- | --- |
| Bot app create, intents, listen/wake/reply loop, allowlists, Grok `sendPrompt`, screenshots | **Grok Bot computer / R2** |
| `DISCORD_ALLOW_BOTS`, inline-mention requirement, Hermes restart, bot-author admission rationale | **Maverick / Hermes (this doc)** |

---

## Related local ops note (private)

Private fleet handoff (not required for public readers): R2 ↔ Maverick bridge lock and week rank-order live in the operator vault under the 2026-08-16 R2 handoff. Keep secrets out of that note too.
