#!/usr/bin/env node
/**
 * grok-bot-discord — thin Discord Gateway bridge
 *
 * Purpose: hold a live Discord Gateway socket for a bot identity used by
 * Grok Bot (or any external brain), so the bot is online and can receive
 * @mentions. Designed to run on the Grok Bot computer — NOT as a Hermes profile.
 *
 * CRITICAL DESIGN RULES
 * 1. Fail-closed allowlists (guild / channel / author)
 * 2. Do NOT drop messages solely because author.bot === true
 *    (that is the classic bug that blocks Hermes/Maverick → Grok Bot traffic)
 * 3. Ignore self messages
 * 4. Require @mention (or wake word) to avoid free-response spam
 * 5. Always append a real peer @mention on outbound replies (Hermes side)
 * 6. Never log tokens
 */

import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
} from 'discord.js';
import { loadConfig } from './config.js';
import { think } from './brain.js';

const cfg = loadConfig();

function log(level, msg, extra) {
  const levels = { error: 0, warn: 1, info: 2, debug: 3 };
  if ((levels[level] ?? 9) > (levels[cfg.logLevel] ?? 2)) return;
  const line = extra ? `${msg} ${JSON.stringify(extra)}` : msg;
  // eslint-disable-next-line no-console
  console[level === 'debug' ? 'log' : level](`[grok-bot-discord] ${line}`);
}

const seen = new Map(); // messageId -> expiresAt
const inflight = new Map(); // channelId -> count

function pruneSeen(now = Date.now()) {
  for (const [id, exp] of seen) {
    if (exp <= now) seen.delete(id);
  }
}

function alreadyHandled(messageId) {
  pruneSeen();
  if (seen.has(messageId)) return true;
  seen.set(messageId, Date.now() + cfg.dedupeTtlSeconds * 1000);
  return false;
}

function mentionsBot(message, clientUser) {
  if (message.mentions?.users?.has(clientUser.id)) return true;
  // raw content fallback (some clients)
  if (message.content?.includes(`<@${clientUser.id}>`)) return true;
  if (message.content?.includes(`<@!${clientUser.id}>`)) return true;
  return false;
}

function hasWakeWord(content) {
  if (!cfg.wakeWords.length) return false;
  const lower = content.toLowerCase();
  return cfg.wakeWords.some((w) => w && lower.includes(w));
}

function stripBotMention(content, botId) {
  return content
    .replace(new RegExp(`<@!?${botId}>`, 'g'), '')
    .replace(/\s+/g, ' ')
    .trim();
}

function appendPeerMention(text, peerId) {
  const mention = `<@${peerId}>`;
  if (text.includes(mention)) return text;
  return `${text.trim()}\n\n${mention}`;
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

client.once(Events.ClientReady, (c) => {
  log('info', `online as ${c.user.tag}`, { id: c.user.id });
  log('info', 'allowlists loaded', {
    guilds: [...cfg.guildAllow],
    channels: [...cfg.channelAllow],
    authors: [...cfg.authorAllow],
    requireBotMention: cfg.requireBotMention,
    brainMode: cfg.brainMode,
  });
});

client.on(Events.MessageCreate, async (message) => {
  try {
    if (!message.guild) return; // v1: guild only
    if (!cfg.guildAllow.has(message.guild.id)) return;
    if (!cfg.channelAllow.has(message.channel.id)) return;

    // Ignore self always
    if (message.author.id === client.user.id) return;

    // CRITICAL: do NOT drop all bots. Only accept allowlisted authors
    // (humans and peer agent bots such as Hermes/Maverick).
    if (!cfg.authorAllow.has(message.author.id)) {
      log('debug', 'drop non-allowlisted author', {
        author: message.author.id,
        bot: message.author.bot,
      });
      return;
    }

    const mentioned = mentionsBot(message, client.user);
    const wake = hasWakeWord(message.content || '');
    if (cfg.requireBotMention && !mentioned && !wake) return;
    if (!cfg.requireBotMention && !mentioned && !wake) return;

    if (alreadyHandled(message.id)) {
      log('debug', 'dedupe skip', { messageId: message.id });
      return;
    }

    const channelId = message.channel.id;
    const current = inflight.get(channelId) || 0;
    if (current >= cfg.maxInflightPerChannel) {
      log('warn', 'channel busy; drop', { channelId });
      return;
    }
    inflight.set(channelId, current + 1);

    const text = stripBotMention(message.content || '', client.user.id);
    if (!text) {
      inflight.set(channelId, (inflight.get(channelId) || 1) - 1);
      return;
    }

    log('info', 'wake', {
      author: message.author.id,
      bot: message.author.bot,
      messageId: message.id,
      preview: text.slice(0, 80),
    });

    await message.channel.sendTyping().catch(() => {});

    const result = await think(cfg, {
      text,
      authorId: message.author.id,
      authorTag: message.author.tag,
      isBot: Boolean(message.author.bot),
      channelId: message.channel.id,
      guildId: message.guild.id,
      messageId: message.id,
    });

    let reply = (result.text || '').trim();
    if (!reply) reply = '(empty brain response)';
    // Discord hard limit
    if (reply.length > 1800) reply = `${reply.slice(0, 1800)}…`;
    reply = appendPeerMention(reply, cfg.peerMentionId);

    await message.reply({
      content: reply,
      allowedMentions: {
        users: [cfg.peerMentionId],
        repliedUser: false,
      },
    });
  } catch (err) {
    log('error', 'handler failed', { err: String(err?.message || err) });
    try {
      await message.reply({
        content: appendPeerMention(
          `Bridge error: ${String(err?.message || err).slice(0, 200)}`,
          cfg.peerMentionId,
        ),
        allowedMentions: { users: [cfg.peerMentionId], repliedUser: false },
      });
    } catch {
      /* ignore */
    }
  } finally {
    const channelId = message.channel?.id;
    if (channelId) {
      const n = inflight.get(channelId) || 1;
      inflight.set(channelId, Math.max(0, n - 1));
    }
  }
});

client.login(cfg.token).catch((err) => {
  log('error', 'login failed', { err: String(err?.message || err) });
  process.exit(1);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    log('info', `shutdown ${sig}`);
    client.destroy();
    process.exit(0);
  });
}
