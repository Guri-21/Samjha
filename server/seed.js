// Writes server/seed.json: 200 invented customers for the dashboard.
// Run with `npm run seed`. The random numbers are fixed, so the file is the
// same every time.

import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FACTS } from '../src/shared/policy.js';
import { scoreAnswer } from '../src/shared/scorer.js';
import { saleStatus } from '../src/shared/conversation.js';

export const AGENTS = ['Agent A', 'Agent B', 'Agent C'];
export const BRANCHES = ['Bathinda', 'Sikar', 'Satna', 'Gorakhpur'];
export const LANGUAGES = ['Hindi', 'Hinglish', 'English'];

export const SAMPLES = {
  premium: {
    understood: ['हर साल पचास हज़ार रुपये दस साल तक', 'pachaas hazaar har saal, das saal tak', 'Fifty thousand every year for ten years'],
    partly: ['हर साल पचास हज़ार रुपये', 'das saal tak bharna hai', 'Fifty thousand rupees every year'],
    wrong: ['पाँच हज़ार रुपये दस साल', 'har mahine pachaas hazaar', 'Fifty thousand for five years'],
  },
  lockin: {
    understood: ['नहीं, पाँच साल तक पैसा बंद है', 'nahi, penalty lagegi', 'No, it is locked for five years'],
    partly: ['नहीं', 'nahi', 'No'],
    wrong: ['हाँ निकाल सकते हैं', 'haan kabhi bhi nikal sakte hain', 'Yes, I can take it out anytime'],
  },
  stop: {
    understood: ['कुछ पैसा डूब जाएगा', 'kuch paisa kat jayega', 'I will lose part of my money'],
    partly: ['पॉलिसी बंद हो जाएगी', 'policy band ho jayegi', 'The policy will lapse'],
    wrong: ['कुछ नहीं होगा', 'sab paisa wapas mil jayega', 'Nothing happens'],
  },
  notfd: {
    understood: ['नहीं, यह बीमा है', 'nahi, ye insurance hai', 'No, it is an insurance policy'],
    partly: ['नहीं', 'haan, insurance wali FD', 'No'],
    wrong: ['हाँ, एफडी है', 'haan FD hai', 'Yes, it is a fixed deposit'],
  },
  health: {
    understood: ['क्लेम खारिज हो सकता है', 'claim reject ho jayega', 'The claim can be rejected'],
    partly: ['बाद में दिक्कत होगी', 'problem ho sakti hai', 'There could be a problem'],
    wrong: ['कुछ नहीं होगा', 'claim mil jayega', 'Nothing will happen'],
  },
};

// Chance that the first answer is already right.
const BASE = { premium: 0.82, lockin: 0.66, stop: 0.7, notfd: 0.76, health: 0.78 };

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeed(count = 200, seed = 7) {
  const random = mulberry32(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];

  return Array.from({ length: count }, (_, index) => {
    const agent = pick(AGENTS);
    const branch = pick(BRANCHES);
    const language = pick(LANGUAGES);
    const day = 1 + Math.floor((index / count) * 26);

    const results = FACTS.map((fact) => {
      let chance = BASE[fact.id];
      // Patterns for the compliance officer to find in the sample data.
      if (agent === 'Agent B' && fact.id === 'notfd') chance -= 0.38;
      if (branch === 'Satna' && fact.id === 'stop') chance -= 0.2;

      const answer = (verdict) => {
        const transcript = SAMPLES[fact.id][verdict][LANGUAGES.indexOf(language)];
        const { reason } = scoreAnswer(fact.id, transcript);
        return { transcript, typed: false, verdict, reason, source: 'sample' };
      };
      const miss = () => (random() < 0.55 ? 'partly' : 'wrong');

      const attempts = [answer(random() < chance ? 'understood' : miss())];
      if (attempts[0].verdict !== 'understood')
        attempts.push(answer(random() < 0.68 ? 'understood' : miss()));
      return { factId: fact.id, final: attempts.at(-1).verdict, attempts };
    });

    const date = `2026-11-${String(day).padStart(2, '0')}`;
    const two = (n) => String(n).padStart(2, '0');
    const consentAt = new Date(
      `${date}T${two(10 + (index % 8))}:${two((index * 7) % 60)}:00+05:30`,
    ).toISOString();

    return {
      id: `S-${String(index + 1).padStart(4, '0')}`,
      date,
      consentAt,
      agent,
      branch,
      language,
      status: saleStatus(results),
      results,
    };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = fileURLToPath(new URL('./seed.json', import.meta.url));
  const records = buildSeed();
  writeFileSync(file, `${JSON.stringify(records)}\n`);
  console.log(`Wrote ${records.length} sample customers to ${file}`);
}
