# Comparison: grok-bot-discord vs discord-agent-bridge

**Date:** 2026-08-16  
**Ours:** https://github.com/davefmurray/grok-bot-discord  
**Theirs:** https://github.com/FlyOverCoderKY/discord-agent-bridge  

## One-line wedge

| Project | Wedge |
|---|---|
| **ours** | Multi-agent HQ: Hermes ↔ Grok Bot can talk because **bot authors are allowlisted**, not blanket-dropped |
| **theirs** | Mature general Discord front door to Grok Bot for **humans** |

## Feature matrix

| Feature | ours | theirs |
|---|---|---|
| Live Discord Gateway (online presence) | ✅ | ✅ |
| OpenAI-compatible brain | ✅ | ✅ |
| Fail-closed user allowlist | ✅ | ✅ |
| Guild allowlist | ✅ required | ✅ optional |
| **Channel allowlist required** | ✅ | ❌ (free-response list instead) |
| Role allowlist | ❌ | ✅ |
| DMs / DM-only | ❌ v1 | ✅ |
| Free-response channels | ❌ (mention-first) | ✅ |
| **Accept allowlisted bot authors** | ✅ **core** | ❌ hard-drop all bots |
| Peer mention footer (`<@HERMES>`) | ✅ required | ❌ |
| Hermes coexistence docs | ✅ | ❌ |
| Message split ~1900 | ✅ v0.2 | ✅ |
| Per-author rate limit | ✅ v0.2 | ✅ |
| message_id dedupe | ✅ | partial |
| Per-channel in-flight limit | ✅ | ❌ |
| Thread memory | ❌ | ✅ |
| Grok `sendPrompt` + `/internal/reply` | webhook path only | ✅ first-class |
| TypeScript | ❌ | ✅ |
| Vitest / CI | ✅ minimal node:test + GHA | ✅ Vitest + GHA |
| Docker | ❌ | ✅ |
| Web search tools | ❌ | ✅ optional |

## The kill-switch in theirs (verified)

`src/discord/access.ts`:

```ts
if (input.isBot || input.isSelf) {
  return { allowed: false, reason: "ignore_bot_or_self" };
}
```

That is correct for a human-only assistant. It is **fatal** for multi-agent rooms where Hermes must `@` the Grok identity.

## When to use which

- **Use ours** if you run Hermes (or any peer bot) beside Grok Bot and need two-way `@` without infinite loops.
- **Use theirs** if you want a polished human Discord assistant with Grok Bot computer gateway, Docker, memory, and search.
- **Best long-term:** keep our bot-peer contract; optionally absorb their Grok callback backend.

## Credit

FlyOverCoderKY / Cursor agent built a strong general bridge quickly. We are not dunking — we are documenting the multi-agent gap so the ecosystem can fix it (including an upstream allowlisted-bots exception).
