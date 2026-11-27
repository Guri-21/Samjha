// The teach-back conversation, kept free of any browser code so it can be
// tested. The screen plugs in through `io`:
//   io.lang()                  -> 'hi' | 'en'
//   io.say(text)               -> speaks, resolves when finished
//   io.listen(factId)          -> resolves { text, confidence, typed }
//   io.score(factId, text)     -> resolves { verdict, reason, source }
//   io.offerTyping()           -> switches the answer box to typing
//   io.show(patch)             -> updates what is on screen

import { FACTS, LINES } from './policy.js';
import { matcher } from './text.js';
import { prepare } from './scorer.js';

export const MIN_CONFIDENCE = 0.5;
export const VOICE_RETRIES = 2; // then typing is offered
export const OFF_TOPIC_RETRIES = 2;
export const ATTEMPTS = 2; // first answer, then once more after explaining

export class Cancelled extends Error {
  constructor() {
    super('cancelled');
    this.name = 'Cancelled';
  }
}

const AGREE = matcher([
  'haan', 'han', 'ha', 'ji', 'yes', 'yeah', 'agree', 'i agree', 'ok', 'okay',
  'theek hai', 'thik hai', 'sahmat', 'हां', 'जी', 'ठीक है', 'सहमत',
]);
const REFUSE = matcher(['nahi', 'no', 'not', 'dont', 'नहीं', 'मत']);

/** 'yes', 'no', or null when it is unclear. */
export function readConsent(text) {
  const t = prepare(text);
  if (REFUSE.test(t)) return 'no';
  return AGREE.test(t) ? 'yes' : null;
}

/** A sale is verified only if every fact was understood. */
export function saleStatus(results) {
  const all = FACTS.every((fact) =>
    results.some((r) => r.factId === fact.id && r.final === 'understood'),
  );
  return all ? 'verified' : 'flagged';
}

// Two tries. If both fail the fact goes to a person, unscored.
async function scoreTwice(io, factId, text) {
  for (let i = 0; i < 2; i += 1) {
    try {
      return await io.score(factId, text);
    } catch (error) {
      if (error.name === 'Cancelled') throw error;
    }
  }
  return null;
}

const isUnclear = ({ text, confidence, typed }) =>
  !text.trim() ||
  // Chrome often reports 0 when it has no confidence value at all.
  (!typed && confidence > 0 && confidence < MIN_CONFIDENCE);

/** Asks about one fact until it is settled. */
export async function askFact(fact, io) {
  const say = (line) => {
    io.show({ caption: line });
    return io.say(line[io.lang()]);
  };
  const attempts = [];
  const finish = (final) => {
    io.show({ settled: { factId: fact.id, final } });
    return { factId: fact.id, final, attempts };
  };
  let misses = 0;
  let offTopic = 0;

  io.show({ factId: fact.id, explaining: false, verdict: null, transcript: '' });
  await say(fact.question);

  for (;;) {
    const heard = await io.listen(fact.id);

    if (isUnclear(heard)) {
      misses += 1;
      if (misses > VOICE_RETRIES) {
        io.offerTyping();
        await say(LINES.typeOffer);
      } else {
        await say(LINES.miss);
      }
      continue;
    }

    const text = heard.text.trim();
    io.show({ checking: true });
    let result = await scoreTwice(io, fact.id, text);
    io.show({ checking: false });

    if (!result) {
      attempts.push({
        transcript: text,
        typed: Boolean(heard.typed),
        verdict: 'unscored',
        reason: 'Scoring failed twice. Needs human review.',
      });
      await say(LINES.unscored);
      return finish('unscored');
    }

    if (result.verdict === 'miss') {
      misses += 1;
      await say(LINES.miss);
      continue;
    }

    if (result.verdict === 'off_topic') {
      offTopic += 1;
      if (offTopic <= OFF_TOPIC_RETRIES) {
        await say(LINES.offTopic);
        await say(fact.question);
        continue;
      }
      result = { ...result, verdict: 'wrong', reason: 'Did not answer the question.' };
    }

    const attempt = {
      transcript: text,
      typed: Boolean(heard.typed),
      verdict: result.verdict,
      reason: result.reason,
      source: result.source,
    };
    attempts.push(attempt);
    io.show({ verdict: attempt });

    if (attempt.verdict === 'understood') {
      await say(LINES.understood);
      return finish('understood');
    }

    if (attempts.length >= ATTEMPTS) {
      await say(LINES[attempt.verdict]);
      await say(LINES.followUp);
      return finish(attempt.verdict);
    }

    await say(result.dontKnow ? LINES.dontKnow : LINES[attempt.verdict]);
    io.show({ explaining: true });
    await say(fact.explain);
    io.show({ verdict: null, transcript: '' });
    await say(LINES.askAgain);
    io.show({ explaining: false });
    await say(fact.question);
  }
}

export async function runCheck(io) {
  const results = [];
  for (const fact of FACTS) results.push(await askFact(fact, io));
  return { results, status: saleStatus(results) };
}
