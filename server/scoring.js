// How an answer is judged. The built-in rules look at every answer. If AI is
// switched on it reads the meaning, but it can never overrule a clear
// contradiction found by the rules, and the rules take over if it fails.

import { scoreAnswer } from '../src/shared/scorer.js';

export const AI_TIMEOUT_MS = 8000;

function within(promise, ms) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no reply in ${ms} ms`)), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

const report = (result, source) => ({
  verdict: result.verdict,
  reason: result.reason,
  dontKnow: Boolean(result.dontKnow),
  source, // 'built-in', 'ai', or 'rules' when the rules overruled or skipped AI
});

export async function judge(factId, answer, ai = null, timeoutMs = AI_TIMEOUT_MS) {
  const rules = scoreAnswer(factId, answer);
  if (!ai || rules.verdict === 'miss') return report(rules, 'built-in');

  // The safety check. These answers are not sent to the AI at all.
  if (rules.contradiction) return report(rules, 'rules');

  try {
    const second = await within(ai(factId, answer), timeoutMs);
    // A bare "no" or a single word could be a guess, whatever the AI thinks.
    if (rules.thin && second.verdict === 'understood') return report(rules, 'rules');
    return report(second, 'ai');
  } catch (error) {
    console.error('AI scoring failed, using the built-in scorer:', error.message);
    return report(rules, 'built-in');
  }
}
