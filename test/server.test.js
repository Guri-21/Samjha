import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createApp } from '../server/app.js';
import { createLlmScorer, DEFAULT_MODEL } from '../server/llm.js';
import { judge } from '../server/scoring.js';
import { buildSeed, SAMPLES } from '../server/seed.js';
import { auditCsv } from '../server/stats.js';
import { FACTS } from '../src/shared/policy.js';
import { scoreAnswer } from '../src/shared/scorer.js';

let server;
let base;
const listen = (app) =>
  new Promise((resolve) => {
    const s = app.listen(0, () => resolve([s, `http://127.0.0.1:${s.address().port}`]));
  });
const post = (url, body) =>
  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

before(async () => ([server, base] = await listen(createApp())));
after(() => server.close());

const session = (verdict = 'understood') =>
  FACTS.map((f) => ({
    factId: f.id,
    final: 'understood',
    attempts: [{ transcript: 'x', verdict, reason: 'r' }],
  }));

test('works with no API key', async () => {
  assert.equal((await (await fetch(`${base}/api/health`)).json()).scorer, 'built-in');
  const res = await post(`${base}/api/score`, { factId: 'notfd', transcript: 'haan FD hai' });
  const body = await res.json();
  assert.equal(body.verdict, 'wrong');
  assert.equal(body.source, 'built-in');
});

test('rejects bad requests', async () => {
  assert.equal((await post(`${base}/api/score`, { factId: 'x', transcript: 'a' })).status, 400);
  assert.equal((await post(`${base}/api/score`, { factId: 'notfd' })).status, 400);
  assert.equal((await post(`${base}/api/sessions`, { results: [] })).status, 400);
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
});

test('a live session reaches the dashboard and the audit report', async () => {
  const start = await (await fetch(`${base}/api/dashboard`)).json();
  assert.equal(start.totals.customers, 200);
  assert.equal(start.agents.length, 3);
  assert.equal(start.branches.length, 4);
  assert.equal(start.languages.length, 3);

  // The browser claims "understood", but the attempts say otherwise.
  const res = await post(`${base}/api/sessions`, { lang: 'hi', results: session('wrong') });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).status, 'flagged');

  const end = await (await fetch(`${base}/api/dashboard`)).json();
  assert.equal(end.totals.customers, 201);
  assert.equal(end.alerts[0].id, 'LIVE-001');
  assert.equal(end.alerts[0].points.length, 5);

  const csv = await (await fetch(`${base}/api/audit.csv`)).text();
  assert.match(csv, /LIVE-001/);
});

test('five understood points verify the sale', async () => {
  const res = await post(`${base}/api/sessions`, { results: session() });
  assert.equal((await res.json()).status, 'verified');
});

// A stand-in for the AI that records what it was asked.
function standIn(reply) {
  const asked = [];
  const ai = async (factId, answer) => {
    asked.push(answer);
    if (reply instanceof Error) throw reply;
    return reply;
  };
  return { ai, asked };
}
const passes = { verdict: 'understood', reason: 'AI says yes.', dontKnow: false };

test('the AI can read wording the rules do not know', async () => {
  const { ai } = standIn(passes);
  const result = await judge('stop', 'मेरे पैसे का कुछ हिस्सा चला जाएगा', ai);
  assert.equal(result.verdict, 'understood');
  assert.equal(result.source, 'ai');
});

test('the AI can never overrule a clear contradiction', async () => {
  const { ai, asked } = standIn(passes);
  for (const [factId, answer] of [
    ['stop', 'no money will be lost'],
    ['health', 'claim reject nahi hoga'],
    ['lockin', 'haan nikal sakte hain'],
    ['notfd', 'haan FD hai'],
    ['premium', 'five thousand for ten years'],
    ['premium', 'pata nahi'],
  ]) {
    const result = await judge(factId, answer, ai);
    assert.equal(result.verdict, 'wrong', answer);
    assert.equal(result.source, 'rules', answer);
  }
  assert.equal(asked.length, 0);
});

test('a single word or a bare "no" is not passed, even if the AI would pass it', async () => {
  const { ai } = standIn(passes);
  for (const [factId, answer] of [
    ['lockin', 'penalty'],
    ['notfd', 'no'],
    ['lockin', 'नहीं निकाल सकते'],
    ['lockin', 'No I cannot'],
    ['health', 'family cream will be rejected'],
    ['stop', 'jurmana lagega'],
  ]) {
    const result = await judge(factId, answer, ai);
    assert.equal(result.verdict, 'partly', answer);
    assert.equal(result.source, 'rules', answer);
  }
  // A longer answer in unfamiliar words is still the AI's to judge.
  const longer = await judge('lockin', 'nahi, mera paisa wahin atka rahega', ai);
  assert.deepEqual([longer.verdict, longer.source], ['understood', 'ai']);
});

test('the built-in scorer takes over when the AI fails or is too slow', async () => {
  const failed = await judge('notfd', 'nahi ye bima hai', standIn(new Error('quota')).ai);
  assert.deepEqual([failed.verdict, failed.source], ['understood', 'built-in']);

  const slow = await judge('notfd', 'haan insurance wali FD', () => new Promise(() => {}), 20);
  assert.deepEqual([slow.verdict, slow.source], ['partly', 'built-in']);
});

test('the server answers even when the AI is down', async () => {
  const [s, url] = await listen(createApp({ llm: standIn(new Error('down')).ai }));
  const res = await post(`${url}/api/score`, { factId: 'notfd', transcript: 'nahi' });
  s.close();
  assert.equal(res.status, 200);
  assert.equal((await res.json()).source, 'built-in');
});

test('the AI scorer sends the raw transcript and reads the structured reply', async () => {
  let sent;
  const client = {
    interactions: {
      create: async (request) => {
        sent = request;
        return {
          status: 'completed',
          output_text: '{"verdict":"partly","reason":"ok","dont_know":false}',
        };
      },
    },
  };
  const score = createLlmScorer({ client });
  assert.deepEqual(await score('premium', 'पचास हज़ार'), {
    verdict: 'partly',
    reason: 'ok',
    dontKnow: false,
  });
  assert.equal(sent.model, DEFAULT_MODEL);
  assert.equal(sent.store, false);
  assert.equal(sent.response_format.mime_type, 'application/json');
  assert.match(sent.input, /पचास हज़ार/);

  const rejected = Object.assign(new Error('{"httpMeta":{}}'), {
    status: 400,
    body: '[{"error":{"message":"API key not valid."}}]',
  });
  const refused = createLlmScorer({
    client: { interactions: { create: async () => Promise.reject(rejected) } },
  });
  await assert.rejects(refused('premium', 'x'), { message: '400 API key not valid.' });

  for (const reply of [{ status: 'failed' }, { status: 'completed', output_text: '' }]) {
    const broken = createLlmScorer({ client: { interactions: { create: async () => reply } } });
    await assert.rejects(broken('premium', 'x'));
  }
});

test('sample data matches the committed file and agrees with the scorer', () => {
  const file = JSON.parse(readFileSync(new URL('../server/seed.json', import.meta.url)));
  assert.deepEqual(file, buildSeed());
  for (const [factId, verdicts] of Object.entries(SAMPLES)) {
    for (const [verdict, answers] of Object.entries(verdicts)) {
      for (const answer of answers)
        assert.equal(scoreAnswer(factId, answer).verdict, verdict, `${factId} "${answer}"`);
    }
  }
});

test('the audit report cannot smuggle in spreadsheet formulas', () => {
  const [record] = buildSeed(1);
  record.results[0].attempts[0].transcript = '=HYPERLINK("http://bad")';
  assert.match(auditCsv([record]), /"'=HYPERLINK\(""http:\/\/bad""\)"/);
});
