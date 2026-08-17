# Discord Developer Portal setup

Screenshots below are **generic diagrams** (no real tokens, no private server UI).

## 1. Create an application

1. Open [Discord Developer Portal → Applications](https://discord.com/developers/applications)
2. **New Application** → name it (example: `My Grok Agent`)
3. Save

![Create application](screenshots/02-create-application.png)

## 2. Add a bot user

1. Left sidebar → **Bot**
2. **Add Bot** / **Reset Token** when needed
3. Copy the token **once** into the Grok computer `.env` as `DISCORD_BOT_TOKEN`
4. Do **not** paste the token into Discord chat, GitHub, Slack, or email

Recommended bot settings:

- Public Bot: **off** (private ops) unless you intentionally want OAuth installs
- Requires OAuth2 Code Grant: off for simple bot invite

![Bot token panel](screenshots/03-bot-token.png)

## 3. Privileged Gateway Intents

Still on **Bot** page, enable:

| Intent | Required? |
|---|---|
| Presence Intent | No for this bridge |
| Server Members Intent | No for this bridge |
| **Message Content Intent** | **Yes** |

Save changes.

![Intents](screenshots/04-intents.png)

## 4. OAuth2 invite URL

1. Left sidebar → **OAuth2 → URL Generator**
2. Scopes: `bot` (and `applications.commands` if you want slash later)
3. Bot permissions:
   - View Channels
   - Send Messages
   - Read Message History
   - Embed Links (optional)
   - Add Reactions (optional)
4. Copy URL → open while logged into the target Discord account → pick **your private guild**

![Invite URL](screenshots/05-invite.png)

## 5. Channel permissions

If `@everyone` is denied **View Channel** on a private HQ channel, add an overwrite for:

- the **bot role**, or
- the **bot user**

Grant at least: View Channel, Send Messages, Read Message History.

## 6. Copy snowflakes

Discord → User Settings → Advanced → **Developer Mode** ON.

Then right-click:

| Thing | Env var |
|---|---|
| Server | `DISCORD_GUILD_ALLOWLIST` |
| Channel | `DISCORD_CHANNEL_ALLOWLIST` |
| Your user | first id in `DISCORD_AUTHOR_ALLOWLIST` |
| Peer Hermes bot | second id + `DISCORD_PEER_MENTION_ID` |
| This bot user | (auto from login; used for self-ignore) |

## 7. Verify online

```bash
npm start
```

Member list should show the bot green/online. If it stays offline, the Gateway process is not running or the token is wrong (reset token in portal; update `.env` only).
