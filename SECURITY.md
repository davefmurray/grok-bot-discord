# Security Policy

## Secrets

This project is designed so a **public GitHub repo stays clean**.

| Never commit / paste | Where it lives |
|---|---|
| `DISCORD_BOT_TOKEN` | Grok Bot computer `.env` only (mode `600`) |
| `OPENAI_API_KEY` / xAI key | Same |
| Webhook auth headers | Same |
| Real `.env` files | gitignored |

Use `.env.example` as the template. Empty values only in git.

## Fail-closed defaults

The bridge **refuses to start** if:

- bot token missing
- guild allowlist empty
- channel allowlist empty
- author allowlist empty
- peer mention id missing

That prevents “open bot on the whole internet” accidents.

## Discord intents

Message Content Intent is required for reliable mention text. Only enable intents you need.

## Logging

The bridge logs message ids, author ids, and short previews. It does **not** log token values. Still avoid putting secrets in message content.

## Reporting

If you find a secret in this repository’s git history, rotate the credential immediately and open an issue **without** pasting the secret.
