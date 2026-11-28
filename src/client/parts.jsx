import { useState } from 'react';
import { FACTS } from '../shared/policy.js';
import { canListen } from './speech.js';

// Each result has a symbol as well as a colour.
export const MARKS = {
  understood: { symbol: '✓', dot: 'bg-good border-good text-white', text: 'text-good', box: 'bg-green-100 border-good' },
  partly: { symbol: '!', dot: 'bg-saffron border-saffron text-ink', text: 'text-mid', box: 'bg-amber-100 border-mid' },
  wrong: { symbol: '✕', dot: 'bg-bad border-bad text-white', text: 'text-bad', box: 'bg-red-100 border-bad' },
  unscored: { symbol: '?', dot: 'bg-slate-500 border-slate-500 text-white', text: 'text-slate-700', box: 'bg-slate-100 border-slate-500' },
};

export function Button({ tone = 'main', className = '', ...props }) {
  const tones = {
    main: 'bg-ink text-white border-ink',
    plain: 'bg-white text-ink border-ink',
  };
  return (
    <button
      type="button"
      className={`min-h-14 rounded-2xl border-2 px-6 text-xl font-bold disabled:opacity-40 ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function Dots({ dots, current }) {
  return (
    <ol className="flex justify-center gap-3" aria-label="Progress">
      {FACTS.map((fact, i) => {
        const mark = MARKS[dots[fact.id]];
        return (
          <li
            key={fact.id}
            aria-label={`${i + 1}: ${dots[fact.id] ?? 'not answered'}`}
            className={`grid size-11 place-items-center rounded-full border-2 text-lg font-bold ${
              mark ? mark.dot : 'border-ink/30 bg-white text-ink/60'
            } ${current === fact.id ? 'ring-4 ring-ink/25' : ''}`}
          >
            {mark ? mark.symbol : i + 1}
          </li>
        );
      })}
    </ol>
  );
}

/** Three small bars that move while Samjha is talking. */
export function Speaking({ on }) {
  return (
    <span className={`flex h-4 items-center gap-0.5 ${on ? 'wave' : ''}`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`h-full w-1 rounded-full bg-saffron ${on ? '' : 'scale-y-[0.3]'}`}
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function Wave({ on }) {
  return (
    <div className={`flex h-10 items-center justify-center gap-1.5 ${on ? 'wave' : ''}`} aria-hidden="true">
      {Array.from({ length: 11 }, (_, i) => (
        <span
          key={i}
          className={`h-full w-1.5 rounded-full ${on ? 'bg-bad' : 'scale-y-[0.15] bg-ink/25'}`}
          style={{ animationDelay: `${(i % 5) * 0.12}s` }}
        />
      ))}
    </div>
  );
}

/** The microphone, or the typing box when voice cannot be used. */
export function AnswerArea({ view, ui, controller }) {
  const [draft, setDraft] = useState('');
  const status = view.checking
    ? ui.checking
    : view.speaking
      ? ui.speaking
      : view.listening
        ? ui.listening
        : view.waiting && view.mode === 'voice'
          ? ui.tapToSpeak
          : '';

  const send = (event) => {
    event.preventDefault();
    if (!view.waiting) return;
    controller.submitTyped(draft);
    setDraft('');
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {view.mode === 'voice' ? (
        <>
          <button
            type="button"
            onClick={controller.tapMic}
            disabled={!view.waiting}
            aria-label={ui.tapToSpeak}
            className={`grid size-28 place-items-center rounded-full text-white shadow-lg disabled:opacity-40 ${
              view.listening ? 'bg-bad ring-8 ring-bad/25' : 'bg-ink'
            }`}
          >
            <svg viewBox="0 0 24 24" className="size-14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
          <Wave on={view.listening} />
        </>
      ) : (
        <form onSubmit={send} className="flex w-full flex-col gap-3">
          {view.micProblem && <p className="rounded-xl bg-amber-100 p-3 text-base">{ui.micProblem}</p>}
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) send(e);
            }}
            rows={2}
            maxLength={600}
            placeholder={ui.typeHere}
            aria-label={ui.typeHere}
            className="w-full rounded-2xl border-2 border-ink bg-white p-4 text-xl"
          />
          <Button type="submit" disabled={!view.waiting || !draft.trim()}>
            {ui.send}
          </Button>
        </form>
      )}

      <p className="min-h-7 text-center text-lg font-semibold" role="status">{status}</p>

      {canListen && (
        <button
          type="button"
          onClick={view.mode === 'voice' ? controller.useTyping : controller.useVoice}
          className="min-h-11 text-lg underline underline-offset-4"
        >
          {view.mode === 'voice' ? ui.typeInstead : ui.useMic}
        </button>
      )}
    </div>
  );
}
