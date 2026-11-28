import { useEffect, useRef, useState } from 'react';
import { FACTS, LINES, PRODUCT, factById } from '../shared/policy.js';
import { createController, initialView } from './controller.js';
import { AnswerArea, Button, Dots, MARKS } from './parts.jsx';
import { UI } from './strings.js';
import { useScorer } from './useScorer.js';

// The customer's link can say who made the sale: /?agent=B&branch=Sikar
function readAssignment() {
  const query = new URLSearchParams(window.location.search);
  const agent = query.get('agent');
  return {
    agent: agent ? `Agent ${agent.toUpperCase()}` : undefined,
    branch: query.get('branch') ?? undefined,
  };
}

export default function Customer() {
  const [lang, setLang] = useState('hi');
  const [view, setView] = useState(initialView);
  const langRef = useRef(lang);
  const controller = useRef(null);
  const scorer = useScorer();
  const ui = UI[lang];

  useEffect(() => {
    langRef.current = lang;
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => () => controller.current?.cancel(), []);

  const start = () => {
    controller.current?.cancel();
    setView(initialView);
    controller.current = createController({
      update: setView,
      getLang: () => langRef.current,
      assignment: readAssignment(),
    });
    controller.current.run();
  };

  const caption = view.caption?.[lang];
  const fact = view.factId ? factById(view.factId) : null;
  const mark = view.verdict && MARKS[view.verdict.verdict];
  const number = FACTS.findIndex((f) => f.id === view.factId) + 1;
  const understood = view.results.filter((r) => r.final === 'understood').length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-4">
      <header className="flex items-center justify-between py-3">
        <p className="text-2xl font-black">
          Samjha <span className="font-semibold text-ink/60">समझा</span>
        </p>
        <button
          type="button"
          onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
          className="min-h-11 rounded-full border-2 border-ink px-4 text-lg font-bold"
        >
          {lang === 'hi' ? 'English' : 'हिंदी'}
        </button>
      </header>

      <main className="flex flex-1 flex-col gap-5 py-2">
        {view.stage === 'start' && (
          <div className="flex flex-1 flex-col justify-center gap-6">
            <h1 className="text-4xl font-black leading-tight">{ui.tagline}</h1>
            <p className="text-xl">{ui.intro}</p>
            <Button onClick={start} className="min-h-20 text-2xl">{ui.start}</Button>
            <p className="text-base text-ink/70">{ui.bestInChrome}</p>
          </div>
        )}

        {view.stage === 'consent' && (
          <>
            <h1 className="text-3xl font-black">{ui.consentTitle}</h1>
            <p className="rounded-2xl border-2 border-ink bg-white p-4 text-xl leading-relaxed">
              {LINES.consent[lang]}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => controller.current.answerConsent('yes')} disabled={!view.waiting && !view.speaking}>
                {ui.agree}
              </Button>
              <Button tone="plain" onClick={() => controller.current.answerConsent('no')} disabled={!view.waiting && !view.speaking}>
                {ui.decline}
              </Button>
            </div>
            <AnswerArea view={view} ui={ui} controller={controller.current} />
          </>
        )}

        {view.stage === 'card' && (
          <>
            <section className="shrink-0 overflow-hidden rounded-3xl border-2 border-ink bg-white">
              <div className="bg-ink p-4 text-white">
                <p className="text-sm uppercase tracking-wide text-saffron">{ui.yourPolicy}</p>
                <h1 className="text-2xl font-black">{PRODUCT.name[lang]}</h1>
                <p className="text-sm opacity-80">{PRODUCT.note[lang]}</p>
              </div>
              <ol className="divide-y divide-ink/15">
                {FACTS.map((f, i) => (
                  <li
                    key={f.id}
                    className={`flex gap-3 p-4 ${view.caption === f.fact ? 'bg-saffron/30' : ''}`}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-saffron font-bold">{i + 1}</span>
                    <div>
                      <h2 className="text-lg font-bold">{f.title[lang]}</h2>
                      <p className="text-lg leading-snug">{f.fact[lang]}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            <div className="sticky bottom-0 -mx-4 bg-paper px-4 py-3">
              <Button className="w-full" onClick={() => controller.current.ready()}>{ui.ready}</Button>
            </div>
          </>
        )}

        {view.stage === 'questions' && fact && (
          <>
            <Dots dots={view.dots} current={view.factId} />
            <p className="text-center text-base font-semibold text-ink/70">
              {ui.question} {number} / 5
            </p>
            <h1 className="text-center text-2xl font-black leading-snug">{fact.question[lang]}</h1>

            {view.explaining ? (
              <section className="rounded-2xl border-2 border-ink bg-white p-4">
                <h2 className="text-base font-bold uppercase text-ink/70">{ui.explainTitle}</h2>
                <p className="text-xl leading-relaxed">{fact.explain[lang]}</p>
              </section>
            ) : null}

            <div aria-live="polite" className="flex flex-col gap-3">
              {view.transcript && (
                <div className="rounded-2xl bg-white p-4 shadow-sm">
                  <p className="text-sm font-bold uppercase text-ink/60">{ui.youSaid}</p>
                  <p className="text-xl">{view.transcript}</p>
                </div>
              )}
              {caption && view.caption !== fact.question && view.caption !== fact.explain && (
                <div className={`rounded-2xl border-2 p-4 ${mark ? mark.box : 'border-ink/30 bg-white'}`}>
                  <p className="text-xl font-bold">
                    {mark && <span aria-hidden="true">{mark.symbol} </span>}
                    {caption}
                  </p>
                  {lang === 'en' && view.verdict && <p className="text-base">{view.verdict.reason}</p>}
                </div>
              )}
            </div>

            <div className="mt-auto">
              <AnswerArea view={view} ui={ui} controller={controller.current} />
            </div>
          </>
        )}

        {view.stage === 'summary' && (
          <>
            <Dots dots={view.dots} />
            <section
              className={`rounded-3xl p-6 text-center text-white ${view.status === 'verified' ? 'bg-good' : 'bg-bad'}`}
            >
              <h1 className="text-3xl font-black">
                {view.status === 'verified' ? `✓ ${ui.verified}` : `! ${ui.flagged}`}
              </h1>
              <p className="mt-2 text-xl">{ui.understoodCount(understood)}</p>
              <p className="mt-1 text-base" role="status">
                {view.saved === 'saved' ? ui.saved : view.saved === 'failed' ? ui.notSaved : ui.saving}
              </p>
            </section>
            {caption && <p className="text-center text-xl">{caption}</p>}
            <ul className="divide-y divide-ink/15 rounded-2xl bg-white">
              {view.results.map((r) => (
                <li key={r.factId} className="flex items-start justify-between gap-3 p-4">
                  <span className="text-lg font-semibold">{factById(r.factId).title[lang]}</span>
                  <span className={`text-right text-base font-bold ${MARKS[r.final].text}`}>
                    {MARKS[r.final].symbol} {ui.outcome[r.final]}
                  </span>
                </li>
              ))}
            </ul>
            <Button tone="plain" onClick={start}>{ui.again}</Button>
          </>
        )}

        {view.stage === 'declined' && (
          <div className="flex flex-1 flex-col justify-center gap-6">
            <h1 className="text-3xl font-black">{ui.declinedTitle}</h1>
            <p className="text-xl">{LINES.declined[lang]}</p>
            <Button onClick={start}>{ui.again}</Button>
          </div>
        )}
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/15 pt-3 text-sm text-ink/70">
        <span>{scorer}</span>
        <a href="/dashboard" className="font-semibold underline">Compliance dashboard →</a>
      </footer>
    </div>
  );
}
