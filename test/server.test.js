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

test('the consent time is kept in the audit record, and never invented', async () => {
  const [s, url] = await listen(createApp());
  const given = new Date(Date.now() - 60e3).toISOString();
  const send = async (consentAt) => {
    const res = await post(`${url}/api/sessions`, { results: session(), consentAt });
    const { id } = await res.json();
    return (await (await fetch(`${url}/api/sessions/${id}`)).json()).consentAt;
  };
  assert.equal(await send(given), given);
  assert.equal(await send(undefined), '');
  assert.equal(await send('yesterday'), '');
  assert.equal(await send('2020-01-01T00:00:00Z'), '');
  const csv = await (await fetch(`${url}/api/audit.csv`)).text();
  assert.match(csv.split('\r\n')[0], /"consent_given_at"$/);
  assert.ok(csv.includes(given));
  s.close();
});

test('one check can be opened with every answer and who judged it', async () => {
  const [s, url] = await listen(createApp());
  const results = session('wrong');
  results[0].attempts[0].source = 'rules';
  const { id } = await (await post(`${url}/api/sessions`, { results })).json();
  const detail = await (await fetch(`${url}/api/sessions/${id}`)).json();
  assert.equal(detail.answers.length, 5);
  assert.equal(detail.answers[0].attempts[0].source, 'rules');
  assert.equal(detail.status, 'flagged');
  assert.equal((await fetch(`${url}/api/sessions/NOPE`)).status, 404);
  const board = await (await fetch(`${url}/api/dashboard`)).json();
  assert.equal(board.recentLive[0].id, id);
  s.close();
});

test('the dashboard and report can be filtered', async () => {
  const [s, url] = await listen(createApp());
  const get = async (query) => (await fetch(`${url}/api/dashboard?${query}`)).json();
  const one = await get('agent=Agent%20B&branch=Satna');
  assert.deepEqual(one.agents.map((a) => a.name), ['Agent B']);
  assert.deepEqual(one.branches.map((b) => b.name), ['Satna']);
  assert.ok(one.totals.customers > 0 && one.totals.customers < 200);
  assert.ok(one.alerts.every((a) => a.agent === 'Agent B' && a.branch === 'Satna'));

  const hindi = await get('language=Hindi');
  const csv = await (await fetch(`${url}/api/audit.csv?language=Hindi`)).text();
  assert.ok(!csv.includes('"Hinglish"') && csv.includes('"Hindi"'));
  assert.ok(hindi.totals.customers < 200);

  assert.equal((await fetch(`${url}/api/dashboard?agent=Nobody`)).status, 400);
  assert.equal((await fetch(`${url}/api/audit.csv?branch=x`)).status, 400);
  assert.equal((await get('agent=')).totals.customers, 200);
  s.close();
});
