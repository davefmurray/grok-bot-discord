#!/usr/bin/env node
/**
 * grok-bot-discord — thin Discord Gateway bridge (v0.2)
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
 * 5. Legacy backends append a peer mention; gbot replies never auto-handoff
 * 6. Never log tokens
 * 7. Split long replies; rate-limit per author
 */

import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
} from 'discord.js';
import { loadConfig } from './config.js';
import { think } from './brain.js';
import { splitMessage } from './splitMessage.js';
import { RateLimiter } from './rateLimit.js';

const cfg = loadConfig();
const limiter = new RateLimiter(cfg.rateLimitPerUser, cfg.rateLimitWindowMs);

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
    .trim();
}

function appendPeerMention(text, peerId) {
  const mention = `<@${peerId}>`;
  if (text.includes(mention)) return text;
  return `${text.trim()}\n\n${mention}`;
}

async function sendSplitReply(message, fullText, handoff = true) {
  // Peer gateways may inspect literal mention syntax even without Discord notifications.
  if (!handoff) fullText = fullText.replace(/<@!?(\d+)>/g, '@user:$1');
  const chunks = splitMessage(fullText, 1900);
  const opts = {
    allowedMentions: {
      parse: [],
      users: handoff ? [cfg.peerMentionId] : [],
      repliedUser: false,
    },
  };
  // First chunk as reply; rest as follow-ups in-channel
  await message.reply({ content: chunks[0], ...opts });
  for (let i = 1; i < chunks.length; i++) {
    await message.channel.send({ content: chunks[i], ...opts });
  }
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
  log('info', `online as ${c.user.tag}`, { id: c.user.id, version: '0.2.0' });
  log('info', 'allowlists loaded', {
    guilds: [...cfg.guildAllow],
    channels: [...cfg.channelAllow],
    authors: [...cfg.authorAllow],
    requireBotMention: cfg.requireBotMention,
    brainMode: cfg.brainMode,
  });
});

client.on(Events.MessageCreate, async (message) => {
  let acquiredChannel;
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
    if ((cfg.requireBotMention || message.author.bot) && !mentioned && !wake) return;

    pruneSeen();
    if (seen.has(message.id)) return;

    if (!limiter.allow(message.author.id)) {
      log('warn', 'rate limited', { author: message.author.id });
      return;
    }

    const channelId = message.channel.id;
    const current = inflight.get(channelId) || 0;
    if (current >= cfg.maxInflightPerChannel) {
      log('warn', 'channel busy; drop', { channelId });
      if (!message.author.bot) {
        await message.reply({ content: 'The bridge is waiting for a reply. This message was not sent; try again when it finishes.', allowedMentions: { parse: [], repliedUser: false } });
      }
      return;
    }
    alreadyHandled(message.id);
    inflight.set(channelId, current + 1);
    acquiredChannel = channelId;

    const text = stripBotMention(message.content || '', client.user.id);
    if (!text) {
      return;
    }

    log('info', 'wake', {
      author: message.author.id,
      bot: message.author.bot,
      messageId: message.id,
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
    if (result.handoff !== false) reply = appendPeerMention(reply, cfg.peerMentionId);

    await sendSplitReply(message, reply, result.handoff !== false);
  } catch (err) {
    log('error', 'handler failed', { messageId: message.id, type: err?.name || 'Error' });
    try {
      await message.reply({
        content: 'The bridge could not finish this reply. Check the bridge host and Grok Bot conversation before resending.',
        allowedMentions: { parse: [], repliedUser: false },
      });
    } catch {
      /* ignore */
    }
  } finally {
    const channelId = acquiredChannel;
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
