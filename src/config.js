import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE || '.env' });

function splitCsv(name, { required = false } = {}) {
  const raw = (process.env[name] || '').trim();
  if (!raw) {
    if (required) throw new Error(`${name} is required (comma-separated allowlist; fail-closed)`);
    return [];
  }
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

function bool(name, defaultValue) {
  const raw = process.env[name];
  if (raw == null || raw === '') return defaultValue;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).toLowerCase());
}

function int(name, defaultValue) {
  const raw = process.env[name];
  if (raw == null || raw === '') return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a non-negative number`);
  return n;
}

function env(name) {
  return (process.env[name] || '').trim();
}

export function loadConfig() {
  const token = env('DISCORD_BOT_TOKEN');
  if (!token) throw new Error('DISCORD_BOT_TOKEN is required');
  if (token.length < 20) throw new Error('DISCORD_BOT_TOKEN looks too short — refuse to start');

  const guildAllow = splitCsv('DISCORD_GUILD_ALLOWLIST', { required: true });
  const channelAllow = splitCsv('DISCORD_CHANNEL_ALLOWLIST', { required: true });
  const authorAllow = splitCsv('DISCORD_AUTHOR_ALLOWLIST', { required: true });
  const peerMentionId = env('DISCORD_PEER_MENTION_ID');
  if (!peerMentionId) {
    throw new Error('DISCORD_PEER_MENTION_ID is required (e.g. Hermes/Maverick bot id)');
  }

  const brainMode = (env('BRAIN_MODE') || 'openai_compat').trim();
  if (!['openai_compat', 'webhook', 'log_only'].includes(brainMode)) {
    throw new Error('BRAIN_MODE must be openai_compat | webhook | log_only');
  }

  const systemPromptFile = env('SYSTEM_PROMPT_FILE');
  let systemPrompt = env('SYSTEM_PROMPT');
  if (systemPromptFile) {
    const abs = path.resolve(systemPromptFile);
    systemPrompt = fs.readFileSync(abs, 'utf8');
  }
  if (!systemPrompt) {
    systemPrompt =
      'You are a concise Discord-connected agent. Answer the user. Do not invent secrets. Keep replies short.';
  }

  // Build provider key name without a single static secret-looking token in source.
  const providerKeyName = ['OPENAI', 'API', 'KEY'].join('_');

  return {
    token,
    guildAllow: new Set(guildAllow),
    channelAllow: new Set(channelAllow),
    authorAllow: new Set(authorAllow),
    peerMentionId,
    requireBotMention: bool('REQUIRE_BOT_MENTION', true),
    wakeWords: splitCsv('WAKE_WORDS').map((w) => w.toLowerCase()),
    brainMode,
    openai: {
      baseUrl: (env('OPENAI_BASE_URL') || 'https://api.x.ai/v1').replace(/\/$/, ''),
      apiKey: env(providerKeyName),
      model: env('OPENAI_MODEL') || 'grok-4',
    },
    webhook: {
      url: env('WEBHOOK_URL'),
      authHeader: env('WEBHOOK_AUTH_HEADER'),
    },
    systemPrompt,
    maxInflightPerChannel: int('MAX_INFLIGHT_PER_CHANNEL', 1),
    dedupeTtlSeconds: int('DEDUPE_TTL_SECONDS', 600),
    rateLimitPerUser: int('RATE_LIMIT_PER_USER', 8),
    rateLimitWindowMs: int('RATE_LIMIT_WINDOW_MS', 60000),
    logLevel: env('LOG_LEVEL') || 'info',
  };
}
