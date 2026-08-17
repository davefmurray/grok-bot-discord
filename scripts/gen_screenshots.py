
from pathlib import Path
try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    import subprocess, sys
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', '--user', 'pillow', '-q'])
    from PIL import Image, ImageDraw, ImageFont

out = Path('docs/screenshots')
out.mkdir(parents=True, exist_ok=True)

def font(size=20, bold=False):
    candidates = [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf' if bold else '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/Library/Fonts/Arial.ttf',
    ]
    for c in candidates:
        try:
            return ImageFont.truetype(c, size)
        except Exception:
            continue
    return ImageFont.load_default()

def card(path, title, lines, size=(1200, 700), accent=(88, 101, 242)):
    img = Image.new('RGB', size, (18, 18, 24))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, size[0], 72], fill=accent)
    d.text((28, 20), title, fill='white', font=font(28, True))
    y = 110
    for line in lines:
        d.text((40, y), line, fill=(230, 230, 235), font=font(22))
        y += 36
    d.text((40, size[1] - 48), 'grok-bot-discord · no secrets in images · public docs', fill=(140, 140, 150), font=font(16))
    img.save(path)
    print('wrote', path, img.size)

card(out / '01-architecture.png', 'Architecture — Grok Bot Discord bridge', [
    'Discord channel  <—— Gateway WebSocket ——>  grok-bot-discord (Grok computer)',
    '       |                                              |',
    '       |  @Hermes (optional peer)                     +-- brain: openai_compat / webhook',
    '       v',
    'Hermes gateway (mini) listens when bot messages include real @Hermes',
    '',
    'Key rule: do NOT drop author.bot — allowlist peer bot ids instead.',
    'Fail-closed: guild + channel + author allowlists required.',
])

card(out / '02-create-application.png', 'Discord Developer Portal — Create Application', [
    '1. Open https://discord.com/developers/applications',
    '2. Click New Application',
    '3. Name it (example: My Grok Agent)',
    '4. Create then open the app dashboard',
    '',
    'You will get an Application ID (public).',
    'Tokens are created later on the Bot page — keep them offline.',
], accent=(87, 242, 135))

card(out / '03-bot-token.png', 'Bot page — Token (never publish)', [
    'Bot → Add Bot / Reset Token',
    'Copy token ONCE into Grok computer .env as DISCORD_BOT_TOKEN',
    '',
    'DO:',
    '  • store in local .env mode 600',
    '  • rotate if leaked',
    "DON'T:",
    '  • commit .env',
    '  • paste token into Discord / GitHub issues / chat screenshots',
], accent=(237, 66, 69))

card(out / '04-intents.png', 'Privileged Gateway Intents', [
    'Bot page → Privileged Gateway Intents',
    '',
    '  [ ] Presence Intent          (not required)',
    '  [ ] Server Members Intent    (not required)',
    '  [x] Message Content Intent   REQUIRED for reliable text',
    '',
    'Save Changes, then relaunch the bridge process.',
], accent=(254, 231, 92))

card(out / '05-invite.png', 'OAuth2 URL Generator — Invite', [
    'OAuth2 → URL Generator',
    'Scopes: bot   (+ applications.commands optional)',
    'Permissions:',
    '  • View Channels',
    '  • Send Messages',
    '  • Read Message History',
    '  • Embed Links (optional)',
    'Copy URL → open → pick your private guild only.',
    'For private HQ channels, add a channel overwrite for the bot role.',
], accent=(88, 101, 242))

card(out / '06-hermes-coexistence.png', 'Hermes coexistence checklist', [
    'Hermes environment:',
    '  DISCORD_ALLOW_BOTS=mentions',
    '  DISCORD_BOTS_REQUIRE_INLINE_MENTION=true',
    '  apply env then bounce Hermes service from external shell',
    '',
    'Bridge environment:',
    '  DISCORD_AUTHOR_ALLOWLIST=HUMAN_ID,HERMES_BOT_ID',
    '  DISCORD_PEER_MENTION_ID=HERMES_BOT_ID',
    '  every reply appends <@HERMES_BOT_ID>',
], accent=(235, 69, 158))
print('ALL_OK')
