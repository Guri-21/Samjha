// The result screen, and the receipt that is printed from it.

import { PRODUCT, factById } from '../shared/policy.js';
import { Button, MARKS } from './parts.jsx';

function Score({ understood, total }) {
  const length = 2 * Math.PI * 42;
  return (
    <svg viewBox="0 0 100 100" className="mx-auto size-32" role="img" aria-label={`${understood} / ${total}`}>
      <circle cx="50" cy="50" r="42" fill="none" stroke="white" strokeOpacity="0.25" strokeWidth="10" />
      <circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke="white"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${(understood / total) * length} ${length}`}
        transform="rotate(-90 50 50)"
      />
      <text x="50" y="59" textAnchor="middle" fontSize="28" fontWeight="900" fill="white">
        {understood}/{total}
      </text>
    </svg>
  );
}

const time = (iso, lang) =>
  iso
    ? new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

function Receipt({ view, ui, lang }) {
  const words = ui.receipt;
  const rows = [
    [words.number, view.receipt?.id ?? words.notSent],
    [words.consent, time(view.receipt?.consentAt, lang)],
    [words.finished, time(view.receipt?.finishedAt, lang)],
    [words.result, view.status === 'verified' ? ui.verified : ui.flagged],
  ];
  return (
    <section className="hidden text-black print:block">
      <h1 className="text-2xl font-black">Samjha · {words.title}</h1>
      <p>
        {PRODUCT.name[lang]} ({PRODUCT.note[lang]})
      </p>
      <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <ol className="border-t border-black">
        {view.results.map((r) => (
          <li key={r.factId} className="border-b border-black/40 py-2">
            <p>{factById(r.factId).fact[lang]}</p>
            <p className="font-bold">
              {MARKS[r.final].symbol} {ui.outcome[r.final]}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm">
        {words.note} {ui.noAudio}
      </p>
    </section>
  );
}

export default function Summary({ view, ui, lang, caption, onAgain }) {
  const understood = view.results.filter((r) => r.final === 'understood').length;
  const verified = view.status === 'verified';

  return (
    <>
      <div className="flex flex-col gap-4 print:hidden">
        <section className={`pop rounded-3xl p-6 text-center text-white ${verified ? 'bg-good' : 'bg-bad'}`}>
          <Score understood={understood} total={view.results.length} />
          <h1 className="mt-2 text-3xl font-black">{verified ? `✓ ${ui.verified}` : `! ${ui.flagged}`}</h1>
          <p className="mt-1 text-xl">{ui.understoodCount(understood)}</p>
          <p className="mt-1 text-base" role="status">
            {view.saved === 'saved' ? ui.saved : view.saved === 'failed' ? ui.notSaved : ui.saving}
            {view.receipt?.id && ` · ${view.receipt.id}`}
          </p>
        </section>
        {caption && <p className="text-center text-xl">{caption}</p>}
        <ul className="flex flex-col gap-2">
          {view.results.map((r, i) => (
            <li
              key={r.factId}
              className={`pop flex items-start justify-between gap-3 rounded-2xl border-l-8 bg-white p-4 ${MARKS[r.final].box.split(' ')[1]}`}
              style={{ animationDelay: `${i * 0.08}s` }}
            >
              <span className="text-lg font-semibold">{factById(r.factId).title[lang]}</span>
              <span className={`text-right text-base font-bold ${MARKS[r.final].text}`}>
                {MARKS[r.final].symbol} {ui.outcome[r.final]}
              </span>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => window.print()} disabled={view.saved === 'saving'}>{ui.printReceipt}</Button>
          <Button tone="plain" onClick={onAgain}>{ui.again}</Button>
        </div>
      </div>
      <Receipt view={view} ui={ui} lang={lang} />
    </>
  );
}
