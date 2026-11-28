import { useCallback, useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import SessionDrawer from './SessionDrawer.jsx';
import { useScorer } from './useScorer.js';

// Checked for colour-blind separation and contrast on a white surface.
const FIRST = '#2a78d6';
const AFTER = '#eb6834';
const REFRESH_MS = 4000;

function useDashboard(query) {
  const [state, setState] = useState({ data: null, error: false });
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(`/api/dashboard${query}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
        .then((data) => live && setState({ data, error: false }))
        .catch(() => live && setState((s) => ({ ...s, error: true })));
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [query]);
  return state;
}

const FILTER_LABELS = { agent: 'All agents', branch: 'All branches', language: 'All languages' };

// The chosen filters, kept in the page address so a view can be shared.
function readFilters() {
  const params = new URLSearchParams(window.location.search);
  return Object.fromEntries(
    Object.keys(FILTER_LABELS).map((key) => [key, params.get(key) ?? '']),
  );
}

const toQuery = (filters) => {
  const used = Object.entries(filters).filter(([, value]) => value);
  return used.length ? `?${new URLSearchParams(used)}` : '';
};

function Filters({ filters, options, onChange }) {
  const active = Object.values(filters).some(Boolean);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      {Object.entries(FILTER_LABELS).map(([key, all]) => (
        <select
          key={key}
          aria-label={all}
          value={filters[key]}
          onChange={(e) => onChange({ ...filters, [key]: e.target.value })}
          className={`rounded-lg border-2 bg-white px-3 py-2 font-semibold ${filters[key] ? 'border-ink' : 'border-ink/25'}`}
        >
          <option value="">{all}</option>
          {options[key].map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
      ))}
      {active && (
        <button type="button" onClick={() => onChange({ agent: '', branch: '', language: '' })} className="font-semibold underline">
          Clear filters
        </button>
      )}
    </div>
  );
}

function CheckList({ checks, onOpen, empty }) {
  if (!checks.length) return <p className="text-sm text-ink/70">{empty}</p>;
  return (
    <ul className="max-h-96 divide-y divide-ink/10 overflow-y-auto">
      {checks.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onOpen(c.id)} className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-ink/5">
            <span className="flex items-start justify-between gap-2 font-bold">
              <span>
                {c.id} · {c.agent} · {c.branch}
                {c.live && <span className="ml-2 rounded bg-saffron px-1.5 py-0.5 text-xs">NEW · live</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap text-xs underline">See answers →</span>
            </span>
            <span className="block text-ink/70">{c.date} · {c.language}</span>
            <span className={`block ${c.points.length ? '' : 'text-good'}`}>
              {c.points.length ? `Follow up on: ${c.points.join(', ')}` : '✓ Verified: all five points understood'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const SampleBadge = () => (
  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">Sample data</span>
);

// The agent or branch furthest above the overall rate on its weakest point.
function standout(data) {
  const overall = Object.fromEntries(data.facts.map((f) => [f.label, f.afterExplaining]));
  return [...data.agents, ...data.branches]
    .filter((g) => g.customers >= 10 && g.worstFact in overall)
    .map((g) => ({ ...g, gap: g.worstRate - overall[g.worstFact], overall: overall[g.worstFact] }))
    .sort((a, b) => b.gap - a.gap)[0];
}

function Tile({ label, value, note }) {
  return (
    <div className="rounded-xl border border-ink/15 bg-white p-4">
      <p className="text-sm text-ink/70">{label}</p>
      <p className="text-3xl font-black">{value}</p>
      {note && <p className="text-sm text-ink/70">{note}</p>}
    </div>
  );
}

function Panel({ title, children, className = '' }) {
  return (
    <section className={`min-w-0 rounded-xl border border-ink/15 bg-white p-4 ${className}`}>
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

const isNumber = (value) => /^\d+%?$/.test(String(value));

function Table({ head, rows, caption }) {
  const align = (i) => (rows.length && isNumber(rows[0][i]) ? 'text-right' : 'text-left');
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b-2 border-ink/20">
            {head.map((h, i) => (
              <th key={h} className={`py-2 pr-3 font-semibold ${align(i)}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-ink/10">
              {row.map((value, i) => (
                <td key={head[i]} className={`py-2 pr-3 tabular-nums ${align(i)} ${i ? '' : 'whitespace-nowrap font-semibold'}`}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ranking = (title, name, groups) => (
  <Panel title={title}>
    <Table
      caption={title}
      head={[name, 'Customers', 'Sales flagged', 'Points not understood', 'Weakest point']}
      rows={groups.map((g) => [
        g.name,
        g.customers,
        `${g.flagged}%`,
        `${g.misunderstood}%`,
        g.worstRate ? `${g.worstFact} (${g.worstRate}%)` : 'None',
      ])}
    />
  </Panel>
);

export default function Dashboard() {
  const [filters, setFilters] = useState(readFilters);
  const query = toQuery(filters);
  const { data, error } = useDashboard(query);
  const [openId, setOpenId] = useState(null);
  const close = useCallback(() => setOpenId(null), []);
  const scorer = useScorer();

  useEffect(() => {
    window.history.replaceState(null, '', `/dashboard${query}`);
  }, [query]);

  if (!data)
    return <p className="p-8 text-lg">{error ? 'Could not reach the server.' : 'Loading dashboard…'}</p>;

  const { totals, facts } = data;
  const hardest = [...facts].sort((a, b) => b.firstAnswer - a.firstAnswer)[0];
  const notable = standout(data);

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Samjha · Compliance dashboard</h1>
          <p className="text-ink/70">
            {totals.customers - totals.live} invented sample customers
            {totals.live > 0 && ` + ${totals.live} live from this demo`} · Guaranteed Savings Plan (fictional){' '}
            <SampleBadge />
          </p>
        </div>
        <div className="flex gap-3">
          <a href="/" className="rounded-lg border-2 border-ink px-4 py-2 font-bold">Customer check</a>
          <a href={`/api/audit.csv${query}`} download className="rounded-lg border-2 border-ink bg-ink px-4 py-2 font-bold text-white">
            Download audit report (CSV)
          </a>
        </div>
      </header>

      {error && <p className="mb-4 rounded-lg bg-amber-100 p-3">Could not refresh. Showing the last numbers received.</p>}

      <Filters filters={filters} options={data.options} onChange={setFilters} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Customers checked" value={totals.customers} />
        <Tile label="Sales verified" value={`${totals.verifiedPercent}%`} note={`${totals.verified} sales`} />
        <Tile label="Sales flagged" value={totals.flagged} note="Need a person to follow up" />
        <Tile
          label="Hardest point"
          value={`${hardest.firstAnswer}%`}
          note={hardest.firstAnswer ? `missed "${hardest.label}" first time` : 'No misses in this view'}
        />
      </div>

      {notable && notable.gap >= 10 && (
        <p className="mb-4 rounded-xl border-2 border-bad bg-red-50 p-4 text-lg">
          <strong>! Look at {notable.name}:</strong> {notable.worstRate}% of their customers still miss “
          {notable.worstFact}” after an explanation, against {notable.overall}% overall. <SampleBadge />
        </p>
      )}

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Misunderstanding rate for each point" className="lg:col-span-2">
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={facts} layout="vertical" barGap={2} margin={{ left: 8, right: 44 }}>
                <CartesianGrid horizontal={false} stroke="#e4e4e0" />
                <XAxis type="number" unit="%" domain={[0, (max) => Math.max(10, Math.ceil(max / 10) * 10)]} />
                <YAxis type="category" dataKey="label" width={150} tick={{ fill: '#12263f', fontSize: 13 }} />
                <Tooltip formatter={(v) => `${v}%`} cursor={{ fill: '#12263f0d' }} />
                <Legend itemSorter={null} formatter={(v) => <span style={{ color: '#12263f' }}>{v}</span>} />
                <Bar dataKey="firstAnswer" name="First answer" fill={FIRST} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey="firstAnswer" position="right" formatter={(v) => `${v}%`} fill="#12263f" fontSize={12} />
                </Bar>
                <Bar dataKey="afterExplaining" name="After one explanation" fill={AFTER} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey="afterExplaining" position="right" formatter={(v) => `${v}%`} fill="#12263f" fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Follow-up alerts: latest flagged sales">
          <CheckList checks={data.alerts} onOpen={setOpenId} empty="No flagged sales in this view." />
        </Panel>
      </div>

      {data.recentLive.length > 0 && (
        <Panel title="Checks done in this demo" className="mb-4">
          <CheckList checks={data.recentLive} onOpen={setOpenId} empty="" />
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {ranking('Agents, weakest first', 'Agent', data.agents)}
        {ranking('Branches, weakest first', 'Branch', data.branches)}
        {ranking('Languages', 'Language', data.languages)}
        <Panel title="The same numbers by point">
          <Table
            caption="Misunderstanding rate for each point"
            head={['Point', 'Answers', 'First answer', 'After explanation']}
            rows={facts.map((f) => [f.label, f.answered, `${f.firstAnswer}%`, `${f.afterExplaining}%`])}
          />
        </Panel>
      </div>

      <footer className="mt-4 text-sm text-ink/70">
        {scorer} · No audio is stored, only transcripts. Live sessions clear when the app restarts.
      </footer>

      {openId && <SessionDrawer id={openId} onClose={close} />}
    </div>
  );
}
