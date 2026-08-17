# Optional macOS launchd KeepAlive

Only if you run the bridge on a Mac you control (including a Grok Bot local helper). Prefer the Grok Bot computer’s own process supervisor when available.

**Do not** put secrets in the plist. Load them from a root-owned or user `600` env file.

## Example plist

`~/Library/LaunchAgents/com.example.grok-bot-discord.plist`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.grok-bot-discord</string>
  <key>WorkingDirectory</key>
  <string>/USERS/YOU/apps/grok-bot-discord</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/local/bin/node</string>
    <string>src/index.js</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>ENV_FILE</key>
    <string>/USERS/YOU/apps/grok-bot-discord/.env</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>/USERS/YOU/apps/grok-bot-discord/logs/stdout.log</string>
  <key>StandardErrorPath</key>
  <string>/USERS/YOU/apps/grok-bot-discord/logs/stderr.log</string>
</dict>
</plist>
```

```bash
mkdir -p logs
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.grok-bot-discord.plist
launchctl kickstart -k gui/$(id -u)/com.example.grok-bot-discord
```

Unload:

```bash
launchctl bootout gui/$(id -u)/com.example.grok-bot-discord
```
