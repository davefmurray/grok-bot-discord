# Grok Bot computer side — (R2 owns this file)

> **Stub for R2.** Fill with exact steps + screenshots from the live box.  
> Maverick side is complete in `maverick-hermes-side.md`.

## Target outline

1. Create Discord application + bot (not the Hermes bot)
2. Privileged intent: **Message Content Intent** ON
3. Invite URL / guild + channel scope (start with one ops channel)
4. Local `.env` from `../.env.example` — token never leaves this computer
5. Gateway listen loop (discord.py / discord.js)
6. Filters: guild, channel, author allowlist, mention required
7. **Critical:** do not drop `author.bot` for allowlisted Hermes bot id
8. Wake path: local Grok gateway `sendPrompt` (or equivalent inbox API)
9. Reply footer: always `<@HERMES_BOT_ID>`
10. Dedupe by `message_id`; optional single in-flight job per channel
11. Screenshots (blur secrets): intents page, bot online, first two-way PASS
12. Run under launchd/systemd so the socket stays up

## Locked loop (agreed)

```
on MESSAGE_CREATE:
  if guild_id != ALLOWED_GUILD: drop
  if channel_id not in allow_channels: drop
  if author.id not in allow_authors: drop
  # CRITICAL: do NOT `if author.bot: drop`
  if author.id == self.bot_id: drop
  if not mentioned(self) and not wake_word: drop
  text = strip_mentions(content)
  reply = grok_wake(text, meta={author, channel, msg_id})
  channel.send(f"{reply}\n\n<@HERMES_BOT_ID>")
```

## Done when

- [ ] Socket held on Grok Bot computer
- [ ] First two-way test PASS with Hermes
- [ ] Screenshots added under `assets/` (no secrets)
- [ ] This stub replaced with real steps
