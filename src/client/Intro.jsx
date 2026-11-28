// The "how it works" steps: beside the check on a wide screen, and on the
// start screen of a phone.

export function Steps({ ui, className = '' }) {
  return (
    <ol className={`flex flex-col gap-3 ${className}`}>
      {ui.steps.map(([title, text], i) => (
        <li key={title} className="flex gap-3 rounded-2xl border border-ink/10 bg-white p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-saffron text-lg font-black">
            {i + 1}
          </span>
          <span>
            <span className="block text-lg font-bold leading-tight">{title}</span>
            <span className="block text-base text-ink/75">{text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function SidePanel({ ui }) {
  return (
    <aside className="hidden w-full max-w-sm flex-col justify-center gap-6 py-8 lg:flex print:hidden">
      <p className="text-5xl font-black">
        Samjha <span className="text-saffron">समझा</span>
      </p>
      <p className="text-2xl font-semibold leading-snug">{ui.tagline}</p>
      <div>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink/60">{ui.howTitle}</h2>
        <Steps ui={ui} />
      </div>
      <p className="text-base text-ink/70">{ui.noAudio}</p>
    </aside>
  );
}
