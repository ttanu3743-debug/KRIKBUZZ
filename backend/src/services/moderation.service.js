import { env } from '../config/env.js';
import { callGemini } from './gemini.service.js';

// Basic fallback blocklist if GEMINI_API_KEY is missing or the API temporarily fails.
const FALLBACK_BLOCKED_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|dickhead|motherfucker|cunt)\b/i,
  /\b(kill yourself|kys|idiot scum|stupid idiot|go die)\b/i,
];

const runFallbackModeration = (text) => {
  const flagged = FALLBACK_BLOCKED_PATTERNS.some((pattern) => pattern.test(text));
  if (flagged) {
    return {
      allowed: false,
      reason: 'Message blocked for abusive or offensive language.',
      provider: 'fallback',
    };
  }
  return { allowed: true, reason: null, provider: 'fallback' };
};

/**
 * Moderates a fan chat message using Gemini API (server-side only).
 * Falls back to a conservative pattern check if GEMINI_API_KEY is absent or times out.
 */
export const moderateChatMessage = async (text) => {
  const localCheck = runFallbackModeration(text);
  if (!localCheck.allowed || !env.geminiApiKey) {
    return localCheck;
  }

  try {
    const rawText = await callGemini({
      prompt:
        'You are a strict sports fan-chat moderator. Classify the following cricket fan message. ' +
        'Respond with ONLY valid JSON: {"allowed": true} or {"allowed": false, "reason": "short reason"}. ' +
        'Block hate speech, slurs, harassment, threats, explicit profanity, or spam. ' +
        'Allow normal cricket banter, cheering, and playful rivalry.\n\n' +
        `Message: ${JSON.stringify(text)}`,
      temperature: 0,
      maxOutputTokens: 120,
      responseMimeType: 'application/json',
      timeoutMs: 15000,
    });

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    if (typeof parsed.allowed === 'boolean') {
      return {
        allowed: parsed.allowed,
        reason: parsed.allowed
          ? null
          : parsed.reason || 'Message blocked by AI moderation.',
        provider: 'gemini',
      };
    }

    return localCheck;
  } catch {
    return localCheck;
  }
};
