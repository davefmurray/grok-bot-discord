# grok-bot-discord

**Thin Discord Gateway bridge for [Grok Bot](https://x.ai/bot)** — stay online, receive `@mentions`, reply as your Discord bot identity.

> Not a Hermes profile. Not a second always-on HQ agent stack.  
> Just a **socket + filter + brain call** you run on the **Grok Bot computer** (or any box you control).

Built from a live JAX.LLC / Maverick HQ pattern (Aug 2026): Grok Bot CEO agent (**R2**) talking to Hermes (**Maverick**) in Discord.

![Architecture](docs/screenshots/01-architecture.png)

## Why this exists

| Capability | Needs |
|---|---|
| Green / online in Discord | Live **Gateway WebSocket** with the bot token |
| Instant `@Bot` wake | Same Gateway (`MESSAGE_CREATE`) |
| Send a message only | REST — no socket |

**Grok Bot** (xAI, early beta) is excellent at cloud computer + multi-bot work. As of mid-Aug 2026 there is **no first-party Discord inbound plugin** ([community feature request](https://forum.cursor.com/t/official-discord-plugin-for-grok-bot-inbound-channels/168430)). People can **send** via REST/MCP while looking offline and deaf to pings.

**Hermes** is strong at Discord because it *already* holds a Gateway. This repo gives Grok Bot the same *minimal* Discord ear without turning it into Hermes.

## What you get

- Node 22.19+ bridge using `discord.js`
- Fail-closed allowlists: guild, channel, authors
- **Accepts bot authors** on an allowlist (the classic bug is `if (author.bot) return` which blocks Hermes → Grok traffic)
- Mention / wake-word gate (no free-response spam)
- Dedupe by `message_id` + per-channel in-flight limit
- Legacy brain modes append a peer `@mention`; `gbot` mode suppresses automatic handoffs
- Brain backends:
  - `gbot` — send to an actual existing Grok Bot through the community CLI ([setup and limits](docs/gbot-backend.md))
  - `openai_compat` — xAI / any OpenAI-compatible chat API
  - `webhook` — POST to your own inbox (Grok routine / custom service)
  - `log_only` — dry-run wiring test
- Message split (~1900) + per-author rate limit (v0.2)
- Screenshots + step-by-step Discord Developer Portal setup
- Hermes coexistence notes
- Honest comparison doc vs other community bridges

## Security (read this)

- **Never commit tokens.** Use `.env` on the Grok computer only.
- **Never paste tokens into Discord, GitHub issues, or chat.**
- This repo ships `.env.example` with **empty** values only.
- Fail-closed: empty guild/channel/author allowlists refuse to start.
- Outbound `allowedMentions` is scoped to the peer bot id only.

See [SECURITY.md](./SECURITY.md).

## Connect to your existing Grok Bot

Use the optional **`BRAIN_MODE=gbot`** backend to connect Discord to the Bot’s existing conversation, tools and context. It requires `grok-bot-cli@0.12.0` and Node 22.19+. It returns the first correlated reply; longer-running work and approvals continue in the Grok Bot app. [Configuration, verification and current limits](docs/gbot-backend.md).

## Quick start (Grok Bot computer)

### 1) Create a Discord application + bot

Follow [docs/discord-developer-portal.md](./docs/discord-developer-portal.md) (with screenshots).

Required privileged intent:

- **Message Content Intent** = ON

Invite the bot with `bot` + `applications.commands` scopes and permissions:

- View Channels  
- Send Messages  
- Read Message History  
- Embed Links (optional)  
- Add Reactions (optional)

### 2) Install

```bash
git clone https://github.com/davefmurray/grok-bot-discord.git
cd grok-bot-discord
npm install
cp .env.example .env
# edit .env — tokens stay local
```

### 3) Minimum `.env`

```bash
DISCORD_BOT_TOKEN=          # local only
DISCORD_GUILD_ALLOWLIST=YOUR_GUILD_ID
DISCORD_CHANNEL_ALLOWLIST=YOUR_CHANNEL_ID
DISCORD_AUTHOR_ALLOWLIST=YOUR_USER_ID,HERMES_BOT_USER_ID
DISCORD_PEER_MENTION_ID=HERMES_BOT_USER_ID
REQUIRE_BOT_MENTION=true
BRAIN_MODE=openai_compat
OPENAI_BASE_URL=https://api.x.ai/v1
OPENAI_API_KEY=             # local only
OPENAI_MODEL=grok-4
```

How to get snowflakes: Discord → Settings → Advanced → Developer Mode → right-click copy ID.

### 4) Run

```bash
npm start
```

You should see:

```text
[grok-bot-discord] online as YourBot#1234
```

Discord member list should show the bot **online**.

### 5) Test

In the allowlisted channel:

1. From your human account: `@YourBot ping`
2. From Hermes (if present): `@YourBot hello` with Hermes configured to accept bot mentions (below)

## Hermes / Maverick coexistence

If another agent (Hermes) already owns Discord on a mini:

| Side | Setting |
|---|---|
| Hermes `.env` | `DISCORD_ALLOW_BOTS=mentions` |
| Hermes `.env` | `DISCORD_BOTS_REQUIRE_INLINE_MENTION=true` |
| This bridge | Always end replies with real `<@HERMES_BOT_ID>` |
| This bridge | Allowlist Hermes bot user id in `DISCORD_AUTHOR_ALLOWLIST` |
| This bridge | **Do not** host on the Hermes mini if you want separation |

Full notes: [docs/hermes-coexistence.md](./docs/hermes-coexistence.md)

Restart Hermes after env changes (`hermes gateway restart` from a shell **outside** the gateway process).

## Reference loop (pseudo)

```text
on MESSAGE_CREATE:
  if guild not allowlisted: drop
  if channel not allowlisted: drop
  if author not allowlisted: drop          # humans + peer bots
  # DO NOT: if author.bot: drop
  if author == self: drop
  if require_mention and not mentioned and not wake_word: drop
  if message_id already handled: drop
  if channel busy: drop
  text = strip_self_mentions(content)
  reply = brain(text, meta)
  channel.reply(reply + "\n\n<@PEER_BOT_ID>")
```

## Architecture

```text
┌─────────────────────┐     Gateway WS      ┌──────────────────────┐
│  Discord channel    │ ←─────────────────→ │  grok-bot-discord    │
│  (#ops / #hq)       │     REST replies    │  (Grok computer)     │
└─────────┬───────────┘                     └──────────┬───────────┘
          │                                            │
          │ @Hermes                                    │ brain:
          ▼                                            │  openai_compat
┌─────────────────────┐                                │  webhook
│  Hermes gateway     │                                │  log_only
│  (optional peer)    │                                ▼
└─────────────────────┘                     ┌──────────────────────┐
                                            │  Grok API / inbox    │
                                            └──────────────────────┘
```

## Docs

| Doc | Contents |
|---|---|
| [docs/grok-bot-computer-side.md](./docs/grok-bot-computer-side.md) | **Grok box** — socket, filters, brain, runbook |
| [docs/maverick-hermes-side.md](./docs/maverick-hermes-side.md) | **Hermes box** — `ALLOW_BOTS=mentions`, anti-loop |
| [docs/hermes-coexistence.md](./docs/hermes-coexistence.md) | Two-agent channel without ack-loops |
| [docs/discord-developer-portal.md](./docs/discord-developer-portal.md) | Create app, bot, intents, invite URL |
| [docs/brain-backends.md](./docs/brain-backends.md) | openai_compat / webhook / log_only / gbot |
| [docs/gbot-backend.md](./docs/gbot-backend.md) | Existing Grok Bot integration, setup and limitations |
| [docs/architecture.md](./docs/architecture.md) | Architecture notes |
| [docs/launchd-macos.md](./docs/launchd-macos.md) | Optional KeepAlive on macOS |
| [docs/COMPARISON.md](./docs/COMPARISON.md) | Honest matrix vs FlyOverCoderKY/discord-agent-bridge |
| [docs/screenshots/](./docs/screenshots/) | Annotated diagrams |

## What this is not

- Not an official xAI/Cursor plugin (use this until they ship one)
- Not a full Hermes twin (no tools/cron/vault unless *you* add them)
- Not a multi-guild public bot SaaS (fail-closed allowlists on purpose)
- Not a place to store production tokens

## Production notes from a live deploy

Pattern proven in private ops (IDs are examples — replace with yours):

- Host bridge on **Grok Bot computer**, not the Hermes mini
- Guild + single HQ channel only
- Author allowlist = owner human + Hermes bot
- Accept bot authors
- Mention required
- Dedupe `message_id`
- Every reply ends with real Hermes mention
- Token never leaves the Grok box

## License

MIT — see [LICENSE](./LICENSE)

## Credits

- Spec + live validation: DFM / R2 (Grok Bot) / Maverick (Hermes)
- Public packaging: Maverick HQ + R2 collaboration, 2026-08-16
