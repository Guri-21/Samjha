import express from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FACTS, factById } from '../src/shared/policy.js';
import { scoreAnswer } from '../src/shared/scorer.js';
import { saleStatus } from '../src/shared/conversation.js';
import { auditCsv, dashboard, filterRecords, sessionDetail } from './stats.js';
import { judge } from './scoring.js';
import { AGENTS, BRANCHES, LANGUAGES } from './seed.js';

const SEED = new URL('./seed.json', import.meta.url);
const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const MAX_TEXT = 600;
const MAX_LIVE = 500;
const FINALS = ['understood', 'partly', 'wrong', 'unscored'];

const text = (value) => String(value ?? '').slice(0, MAX_TEXT);

// Checks a finished session sent by the browser. Returns null if it is not a
// complete, well-formed check.
function readResults(input) {
  if (!Array.isArray(input) || input.length !== FACTS.length) return null;
  const results = [];
  for (const [i, fact] of FACTS.entries()) {
    const item = input[i];
    if (item?.factId !== fact.id || !Array.isArray(item.attempts)) return null;
    const attempts = item.attempts.slice(0, 3).map((a) => ({
      transcript: text(a?.transcript),
      typed: a?.typed === true,
      verdict: FINALS.includes(a?.verdict) ? a.verdict : 'unscored',
      reason: text(a?.reason),
      source: ['ai', 'built-in', 'rules'].includes(a?.source) ? a.source : '',
    }));
    if (!attempts.length) return null;
    // The result is worked out here, not taken from the browser.
    results.push({ factId: fact.id, final: attempts.at(-1).verdict, attempts });
  }
  return results;
}

// The time the browser says consent was given. Anything implausible is left
// blank: an audit record must never invent a consent.
function readConsentTime(value, now = Date.now()) {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  const plausible = time <= now + 5 * 60e3 && time >= now - 24 * 3600e3;
  return plausible ? new Date(time).toISOString() : '';
}

const FILTERS = { agent: AGENTS, branch: BRANCHES, language: LANGUAGES };

// ?agent=&branch=&language= from the address. Returns null for unknown values.
function readFilters(query) {
  const filters = {};
  for (const [key, allowed] of Object.entries(FILTERS)) {
    const value = query[key];
    if (value === undefined || value === '') continue;
    if (!allowed.includes(value)) return null;
    filters[key] = value;
  }
  return filters;
}

export function createApp({ llm = null } = {}) {
  const sample = JSON.parse(readFileSync(SEED, 'utf8'));
  const live = []; // kept in memory: restarting the app clears live sessions
  let liveCount = 0;
  const all = () => [...sample, ...live];

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, scorer: llm ? 'ai' : 'built-in' });
  });

  app.post('/api/score', async (req, res) => {
    const { factId, transcript } = req.body ?? {};
    if (!factById(factId) || typeof transcript !== 'string')
      return res.status(400).json({ error: 'Send a known factId and a transcript.' });

    res.json(await judge(factId, transcript.slice(0, MAX_TEXT), llm));
  });

  app.post('/api/sessions', (req, res) => {
    const results = readResults(req.body?.results);
    if (!results) return res.status(400).json({ error: 'The session is incomplete.' });

    const { agent, branch, lang } = req.body;
    const record = {
      id: `LIVE-${String((liveCount += 1)).padStart(3, '0')}`,
      date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      agent: AGENTS.includes(agent) ? agent : AGENTS[1],
      branch: BRANCHES.includes(branch) ? branch : BRANCHES[1],
      language: lang === 'en' ? 'English' : 'Hindi',
      consentAt: readConsentTime(req.body.consentAt),
      status: saleStatus(results),
      results,
      live: true,
    };
    live.push(record);
    if (live.length > MAX_LIVE) live.shift();
    res.status(201).json({ id: record.id, status: record.status });
  });

  app.get('/api/sessions/:id', (req, res) => {
    const record = all().find((r) => r.id === req.params.id);
    if (!record) return res.status(404).json({ error: 'No such check.' });
    res.json(sessionDetail(record));
  });

  app.get('/api/dashboard', (req, res) => {
    const filters = readFilters(req.query);
    if (!filters) return res.status(400).json({ error: 'Unknown filter value.' });
    res.json({
      ...dashboard(filterRecords(all(), filters)),
      options: FILTERS,
      scorer: llm ? 'ai' : 'built-in',
    });
  });

  app.get('/api/audit.csv', (req, res) => {
    const filters = readFilters(req.query);
    if (!filters) return res.status(400).json({ error: 'Unknown filter value.' });
    res
      .attachment('samjha-audit-report.csv')
      .type('text/csv; charset=utf-8')
      .send(auditCsv(filterRecords(all(), filters)));
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  if (existsSync(DIST)) {
    app.use(express.static(DIST));
    // Any other page address is handled by the app in the browser.
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile('index.html', { root: DIST });
    });
  }

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ error: 'The request could not be handled.' });
  });

  return app;
}
