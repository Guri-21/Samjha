// Talks to the Samjha server. If it cannot be reached, answers are judged on
// the phone by the same built-in rules the server uses.

import { scoreAnswer } from '../../src/shared/scorer.js';

const SERVER = (process.env.EXPO_PUBLIC_API_URL ?? 'https://samjha.onrender.com').replace(/\/$/, '');

const WAKE_MS = 90000; // the free server sleeps and takes about a minute to start
const SCORE_MS = 10000;
const SAVE_MS = 30000;

async function request(path, { body, timeout }) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const response = await fetch(`${SERVER}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: stop.signal,
    });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export function scoreOnPhone(factId, transcript) {
  const { verdict, reason, dontKnow } = scoreAnswer(factId, transcript);
  return { verdict, reason, dontKnow: Boolean(dontKnow), source: 'built-in' };
}

/** `onStatus` is told 'waking', then 'online' or 'offline'. */
export function createApi(onStatus = () => {}) {
  let online = false;
  const setOnline = (value) => {
    online = value;
    onStatus(value ? 'online' : 'offline');
  };

  return {
    async wake() {
      onStatus('waking');
      try {
        await request('/api/health', { timeout: WAKE_MS });
        setOnline(true);
      } catch {
        setOnline(false);
      }
    },

    async score(factId, transcript) {
      if (!online) return scoreOnPhone(factId, transcript);
      try {
        return await request('/api/score', { body: { factId, transcript }, timeout: SCORE_MS });
      } catch {
        return scoreOnPhone(factId, transcript);
      }
    },

    async post(path, body) {
      const reply = await request(path, { body, timeout: SAVE_MS });
      setOnline(true);
      return reply;
    },
  };
}
