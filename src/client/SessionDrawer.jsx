// One customer's check, answer by answer: what was said, how it was judged,
// why, and whether the rules or the AI decided.

import { useEffect, useRef, useState } from 'react';
import { MARKS } from './parts.jsx';

const JUDGES = {
  ai: ['AI', 'bg-indigo-100 text-indigo-900'],
  rules: ['Rules safety check', 'bg-amber-100 text-amber-900'],
  'built-in': ['Built-in scorer', 'bg-slate-200 text-slate-800'],
  sample: ['Sample data', 'bg-slate-100 text-slate-600'],
};

const WORDS = {
  understood: 'Understood',
  partly: 'Partly',
  wrong: 'Wrong',
  unscored: 'Not scored',
};

const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
    : 'Not recorded';

export default function SessionDrawer({ id, onClose }) {
  const [state, setState] = useState({ detail: null, error: false });
  const closeButton = useRef(null);

  useEffect(() => {
    let live = true;
    setState({ detail: null, error: false });
    fetch(`/api/sessions/${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((detail) => live && setState({ detail, error: false }))
      .catch(() => live && setState({ detail: null, error: true }));
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    const opener = document.activeElement;
    closeButton.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  const { detail, error } = state;

  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Check ${id}`}
        className="slide-in relative flex h-full w-full max-w-xl flex-col overflow-y-auto bg-paper shadow-2xl"
      >
        <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-ink/15 bg-white p-4">
          <div>
            <h2 className="text-xl font-black">{id}</h2>
            {detail && (
              <p className="text-sm text-ink/70">
                {detail.agent} · {detail.branch} · {detail.language} · {detail.date}
              </p>
            )}
          </div>
          <button ref={closeButton} type="button" onClick={onClose} className="rounded-lg border-2 border-ink px-3 py-1 font-bold">
            Close
          </button>
        </header>

        {error && <p className="p-4">This check could not be loaded.</p>}
        {!detail && !error && <p className="p-4">Loading…</p>}

        {detail && (
          <div className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 font-bold text-white ${detail.status === 'verified' ? 'bg-good' : 'bg-bad'}`}>
                {detail.status === 'verified' ? '✓ Verified' : '! Flagged'}
              </span>
              <span className="text-ink/70">Consent given: {when(detail.consentAt)}</span>
              {!detail.live && <span className="rounded-full bg-slate-200 px-3 py-1 font-semibold">Invented sample data</span>}
            </div>

            {detail.answers.map((answer) => (
              <article key={answer.factId} className="rounded-xl border border-ink/15 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold">{answer.point}</h3>
                  <span className={`whitespace-nowrap text-sm font-bold ${MARKS[answer.final].text}`}>
                    {MARKS[answer.final].symbol} {WORDS[answer.final]}
                  </span>
                </div>
                <p className="text-sm text-ink/70">Correct fact: {answer.fact}</p>
                <ol className="mt-2 flex flex-col gap-2">
                  {answer.attempts.map((a, i) => {
                    const [judge, tone] = JUDGES[a.source] ?? ['Not recorded', 'bg-slate-100 text-slate-600'];
                    return (
                      <li key={i} className={`rounded-lg border-l-4 p-3 ${MARKS[a.verdict].box}`}>
                        <p className="text-xs font-semibold uppercase text-ink/60">
                          Answer {i + 1} · {a.typed ? 'typed' : 'spoken'}
                          {!detail.live && ' (sample)'}
                        </p>
                        <p className="text-lg">“{a.transcript}”</p>
                        <p className="text-sm">
                          <strong>{WORDS[a.verdict]}:</strong> {a.reason}
                        </p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${tone}`}>
                          Judged by: {judge}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
