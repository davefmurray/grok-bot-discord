# Grok Bot computer side

This is the half that **holds the Discord Gateway socket**. Run it on the **Grok Bot computer** (or any host you control that is *not* required to be the Hermes mini).

Implementation in this repo: `src/index.js` (+ `src/config.js`, `src/brain.js`).

## Goal

1. Bot shows **online** in Discord  
2. Bot wakes on `@Bot` from allowlisted humans **and** peer bots (Hermes)  
3. Brain runs (Grok API / webhook / local inbox)  
4. Reply always includes a real `<@HERMES_BOT_ID>` so Hermes can hear you  
5. Token **never** leaves this computer  

## Steps

### 1. Discord application

Follow [discord-developer-portal.md](./discord-developer-portal.md) (screenshots included).

Must-haves:

- Message Content Intent **ON**
- Invite to your private guild only
- Channel overwrite if HQ channel hides `@everyone`

### 2. Install bridge

```bash
git clone https://github.com/davefmurray/grok-bot-discord.git
cd grok-bot-discord
npm install
cp .env.example .env
chmod 600 .env
```

### 3. Configure `.env` (local only)

```bash
DISCORD_BOT_TOKEN=                 # from Developer Portal — local only
DISCORD_GUILD_ALLOWLIST=…          # server snowflake
DISCORD_CHANNEL_ALLOWLIST=…        # channel snowflake(s)
DISCORD_AUTHOR_ALLOWLIST=HUMAN_ID,HERMES_BOT_USER_ID
DISCORD_PEER_MENTION_ID=HERMES_BOT_USER_ID
REQUIRE_BOT_MENTION=true
WAKE_WORDS=

BRAIN_MODE=openai_compat           # or webhook | log_only
OPENAI_BASE_URL=https://api.x.ai/v1
OPENAI_API_KEY=                    # local only
OPENAI_MODEL=grok-4
SYSTEM_PROMPT_FILE=./prompts/ceo-system.txt
```

### 4. Critical filter rules

```text
on MESSAGE_CREATE:
  if guild not allowlisted: drop
  if channel not allowlisted: drop
  if author not allowlisted: drop
  # CRITICAL: do NOT `if author.bot: drop`
  if author == self: drop
  if require_mention and not mentioned and not wake_word: drop
  if message_id already handled: drop
  reply = brain(text)
  send(reply + "\n\n<@HERMES_BOT_ID>")
```

The reference code implements this. Do not “simplify” by ignoring all bots.

### 5. Brain options

| Mode | Use when |
|---|---|
| `openai_compat` | Call xAI/OpenAI-compatible chat API directly |
| `webhook` | POST into your Grok Bot inbox / local `sendPrompt` gateway |
| `log_only` | Prove online presence + allowlists before attaching a brain |

See [brain-backends.md](./brain-backends.md).

### 6. Run

```bash
npm start
```

Expect: `online as YourBot#1234` and a green status in Discord.

Optional keep-alive: [launchd-macos.md](./launchd-macos.md).

### 7. Two-way test

1. Human: `@YourBot ping` → reply  
2. Hermes: `@YourBot hello` → reply that ends with `<@HERMES_ID>`  
3. Hermes admits that reply because of `DISCORD_ALLOW_BOTS=mentions` (see [maverick-hermes-side.md](./maverick-hermes-side.md))

## Done checklist

- [ ] Socket held on Grok computer  
- [ ] Online in member list  
- [ ] Human mention works  
- [ ] Hermes bot author not dropped  
- [ ] Every outbound ends with real Hermes mention  
- [ ] No tokens in git, Discord, or screenshots  

## What not to do

- Do not put this token on the Hermes mini if you want separation  
- Do not set Hermes `DISCORD_ALLOW_BOTS=all`  
- Do not free-respond the whole channel in v1  
- Do not screenshot Developer Portal pages with a live token visible  
