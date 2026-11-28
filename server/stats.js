// Dashboard numbers and the audit report, worked out from session records.

import { FACTS, factById } from '../src/shared/policy.js';

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

// Unscored facts are not counted as misunderstood: nobody judged them.
const scored = (result) => result.final !== 'unscored';
const missedFirst = (result) => result.attempts[0]?.verdict !== 'understood';
const missedFinal = (result) => result.final !== 'understood';

function factRates(records) {
  return FACTS.map((fact) => {
    const results = records
      .flatMap((r) => r.results)
      .filter((r) => r.factId === fact.id && scored(r));
    return {
      id: fact.id,
      label: fact.short,
      answered: results.length,
      firstAnswer: percent(results.filter(missedFirst).length, results.length),
      afterExplaining: percent(results.filter(missedFinal).length, results.length),
    };
  });
}

function group(records, key) {
  const names = [...new Set(records.map((r) => r[key]))];
  return names
    .map((name) => {
      const own = records.filter((r) => r[key] === name);
      const results = own.flatMap((r) => r.results).filter(scored);
      const worst = factRates(own).sort((a, b) => b.afterExplaining - a.afterExplaining)[0];
      return {
        name,
        customers: own.length,
        flagged: percent(own.filter((r) => r.status === 'flagged').length, own.length),
        misunderstood: percent(results.filter(missedFinal).length, results.length),
        worstFact: worst.afterExplaining ? worst.label : 'None',
        worstRate: worst.afterExplaining,
      };
    })
    .sort((a, b) => b.misunderstood - a.misunderstood || a.name.localeCompare(b.name));
}

export const filterRecords = (records, filters) =>
  records.filter((r) => Object.entries(filters).every(([key, value]) => r[key] === value));

const summary = (r) => ({
  id: r.id,
  date: r.date,
  agent: r.agent,
  branch: r.branch,
  language: r.language,
  status: r.status,
  live: Boolean(r.live),
  points: r.results.filter(missedFinal).map((x) => factById(x.factId).short),
});

/** One check with every answer, for the officer who follows it up. */
export function sessionDetail(record) {
  return {
    ...summary(record),
    consentAt: record.consentAt ?? '',
    answers: record.results.map((result) => ({
      factId: result.factId,
      point: factById(result.factId).short,
      fact: factById(result.factId).fact.en,
      question: factById(result.factId).question.en,
      final: result.final,
      attempts: result.attempts.map((a) => ({
        transcript: a.transcript,
        verdict: a.verdict,
        reason: a.reason,
        typed: Boolean(a.typed),
        source: a.source ?? '',
      })),
    })),
  };
}

/** `records` oldest first; live sessions come after the sample data. */
export function dashboard(records) {
  const verified = records.filter((r) => r.status === 'verified').length;
  const facts = factRates(records);
  const alerts = records
    .filter((r) => r.status === 'flagged')
    .slice(-8)
    .reverse();

  return {
    totals: {
      customers: records.length,
      verified,
      flagged: records.length - verified,
      verifiedPercent: percent(verified, records.length),
      live: records.filter((r) => r.live).length,
    },
    facts,
    agents: group(records, 'agent'),
    branches: group(records, 'branch'),
    languages: group(records, 'language'),
    alerts: alerts.map(summary),
    recentLive: records.filter((r) => r.live).slice(-5).reverse().map(summary),
  };
}

// Spreadsheet programs run cells that start with these characters as formulas,
// and transcripts come from whoever spoke or typed.
const cell = (value) => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function auditCsv(records) {
  const header = [
    'customer_id', 'date', 'agent', 'branch', 'language', 'sale_status', 'point',
    'attempt', 'transcript', 'verdict', 'reason', 'point_result', 'answered_by',
    'scored_by', 'consent_given_at',
  ];
  const rows = [...records].reverse().flatMap((record) =>
    record.results.flatMap((result) =>
      result.attempts.map((attempt, i) => [
        record.id, record.date, record.agent, record.branch, record.language,
        record.status, factById(result.factId).short, i + 1, attempt.transcript,
        attempt.verdict, attempt.reason, result.final,
        attempt.typed ? 'typing' : 'voice', attempt.source ?? '',
        record.consentAt ?? '',
      ]),
    ),
  );
  // The byte-order mark makes Excel read Hindi text correctly.
  return `﻿${[header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
