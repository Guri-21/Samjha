import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createApp } from '../server/app.js';
import { createLlmScorer, MODEL } from '../server/llm.js';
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

test('an AI failure is reported, so the browser can mark the point unscored', async () => {
  const [s, url] = await listen(
    createApp({
      llm: async () => {
        throw new Error('boom');
      },
    }),
  );
  const res = await post(`${url}/api/score`, { factId: 'notfd', transcript: 'nahi' });
  s.close();
  assert.equal(res.status, 502);
});

test('the AI scorer sends the raw transcript and reads the structured reply', async () => {
  let sent;
  const client = {
    beta: {
      messages: {
        create: async (request) => {
          sent = request;
          return {
            stop_reason: 'end_turn',
            content: [
              { type: 'text', text: '{"verdict":"partly","reason":"ok","dont_know":false}' },
            ],
          };
        },
      },
    },
  };
  const score = createLlmScorer({ client });
  assert.deepEqual(await score('premium', 'पचास हज़ार'), {
    verdict: 'partly',
    reason: 'ok',
    dontKnow: false,
  });
  assert.equal(sent.model, MODEL);
  assert.equal(sent.output_config.format.type, 'json_schema');
  assert.match(sent.messages[0].content, /पचास हज़ार/);

  const refusing = createLlmScorer({
    client: { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } },
  });
  await assert.rejects(refusing('premium', 'x'));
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
