import { env } from '../config/env.js';

/**
 * Sends a prompt to the configured Gemini model (server-side only).
 * Returns the raw text response, or throws an Error with a clear message.
 */
export const callGemini = async ({
  prompt,
  systemInstruction,
  temperature = 0.2,
  maxOutputTokens = 256,
  responseMimeType,
  timeoutMs = 25000,
}) => {
  if (!env.geminiApiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in backend/.env.');
    err.statusCode = 503;
    throw err;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      maxOutputTokens,
      ...(responseMimeType ? { responseMimeType } : {}),
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const err = new Error(
        `Gemini API returned HTTP ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ''}`
      );
      err.statusCode = 502;
      throw err;
    }

    const payload = await response.json();
    const text =
      payload?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('')
        .trim() || '';

    if (!text) {
      const err = new Error('Gemini returned an empty response.');
      err.statusCode = 502;
      throw err;
    }

    return text;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI request timed out. Please try again.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
};
