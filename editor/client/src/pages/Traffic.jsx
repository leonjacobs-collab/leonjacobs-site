import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import StatusBar from "../components/StatusBar.jsx";
import SECTIONS from "../../../../lib/sections.json";
import "../styles/traffic.css";

const RANGES = [
  { id: 7, label: "7 days" },
  { id: 30, label: "30 days" },
  { id: 90, label: "90 days" },
  { id: 0, label: "All" },
];
const LONGEST_DAILY_CHART = 100; // beyond this many days, a bar is a month
const DAY = 86_400_000;

const number = (n) => n.toLocaleString("en-GB");
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
const formatDay = (day, options = { weekday: "short", day: "numeric", month: "short" }) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

/** Every day from start to end, whether or not anyone visited */
function listDays(start, end) {
  const days = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += DAY) days.push(isoDay(t));
  return days;
}

/** [views, visitors] on one day, for the whole site or one page */
function countOn(entry, page) {
  if (!entry) return [0, 0];
  return page === null ? [entry.views, entry.visitors] : entry.pages[page] || [0, 0];
}

const total = (days, data, page) =>
  days.reduce(([v, u], d) => {
    const [views, visitors] = countOn(data[d], page);
    return [v + views, u + visitors];
  }, [0, 0]);

/** Add up one breakdown over a range, biggest first */
function rank(days, data, breakdown) {
  const sums = new Map();
  for (const day of days) {
    for (const [name, [views, visitors]] of Object.entries(data[day]?.[breakdown] || {})) {
      const [v, u] = sums.get(name) || [0, 0];
      sums.set(name, [v + views, u + visitors]);
    }
  }
  return [...sums].map(([name, [views, visitors]]) => ({ name, views, visitors })).sort((a, b) => b.views - a.views);
}

function toBars(days, data, page) {
  const monthly = days.length > LONGEST_DAILY_CHART;
  const bars = new Map();
  for (const day of days) {
    const key = monthly ? day.slice(0, 7) : day;
    const [views, visitors] = countOn(data[day], page);
    const bar = bars.get(key) || { key, views: 0, visitors: 0 };
    bar.views += views;
    bar.visitors += visitors;
    bars.set(key, bar);
  }
  const label = (key) => (monthly ? formatDay(`${key}-01`, { month: "short", year: "numeric" }) : formatDay(key));
  return [...bars.values()].map((b) => ({ ...b, label: label(b.key) }));
}

export default function Traffic() {
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { hasToken, syncedAt, days, error? }
  const [titles, setTitles] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState(30);
  const [page, setPage] = useState(null); // a path, or null for the whole site

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/traffic");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setData(body);
      setError(body.error || "");
    } catch {
      setError("Couldn't load the numbers. Is the CMS server running?");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    fetch("/api/posts")
      .then((r) => r.json())
      .then((posts) => setTitles(Object.fromEntries(posts.map((p) => [`/${p.section}/${p.slug}`, p.title]))))
      .catch(() => {}); // paths are shown instead
  }, [load]);

  const nameOfPage = (path) => {
    if (path === "/") return "Homepage";
    if (SECTIONS.includes(path.slice(1))) return `All ${path.slice(1)}`;
    return titles[path] || path;
  };

  const hasDays = data && Object.keys(data.days).length > 0;

  return (
    <>
      <div className="topbar">
        <div className="tr-row">
          <button className="tr-link" onClick={() => navigate("/")}>← Posts</button>
          <span className="topbar-title">Traffic</span>
        </div>
        <div className="tr-row">
          {data?.syncedAt && <span className="tr-quiet">Updated {new Date(data.syncedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>}
          <button className="btn-secondary" onClick={load} disabled={loading}>{loading ? "Updating…" : "Update"}</button>
        </div>
      </div>

      <div className="tr-body">
        {error && <p className="tr-error" role="alert">{error}</p>}
        {!data && !error && <p className="tr-quiet">Loading…</p>}
        {data && !data.hasToken && <Setup />}
        {data?.hasToken && !hasDays && !error && (
          <p className="tr-quiet">No visits recorded yet. The first ones show up here a few minutes after someone opens the site.</p>
        )}
        {hasDays && <Report data={data.days} range={range} setRange={setRange} page={page} setPage={setPage} nameOfPage={nameOfPage} />}
        {data?.hasToken && (
          <p className="tr-quiet tr-foot">
            Your own visits count too. To leave them out, open <a href="https://leonmay.be/?notme" target="_blank" rel="noreferrer">leonmay.be/?notme</a> once in each browser you use.
            Days run on UTC. Someone who visits on two days counts as two visitors.
          </p>
        )}
      </div>
      <StatusBar />
    </>
  );
}

function Setup() {
  return (
    <section className="tr-setup">
      <h2>Connect to Vercel</h2>
      <p>Vercel counts the visits. To show them here, the CMS needs a token.</p>
      <ol>
        <li>Create one at <a href="https://vercel.com/account/settings/tokens" target="_blank" rel="noreferrer">vercel.com/account/settings/tokens</a>. Choose the team this site is in, and an expiry date.</li>
        <li>Add it to editor/.env on a line of its own: <code>VERCEL_TOKEN=your-token</code></li>
        <li>Press Update.</li>
      </ol>
    </section>
  );
}

function Report({ data, range, setRange, page, setPage, nameOfPage }) {
  const { days, before } = useMemo(() => {
    const today = isoDay(Date.now());
    const first = Object.keys(data).sort()[0];
    if (!range) return { days: listDays(first, today), before: null };
    const start = isoDay(Date.parse(today) - (range - 1) * DAY);
    const previousStart = isoDay(Date.parse(start) - range * DAY);
    // Compare only when the whole earlier period was being counted
    return { days: listDays(start, today), before: first <= previousStart ? listDays(previousStart, isoDay(Date.parse(start) - DAY)) : null };
  }, [data, range]);

  const [views, visitors] = total(days, data, page);
  const previous = before && total(before, data, page);

  return (
    <>
      <div className="tr-head">
        <div>
          <h2>{page === null ? "The whole site" : nameOfPage(page)}</h2>
          {page !== null && <button className="tr-link" onClick={() => setPage(null)}>Show the whole site</button>}
        </div>
        <div className="tr-tabs" role="group" aria-label="Period">
          {RANGES.map((r) => <button key={r.id} aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>)}
        </div>
      </div>

      <dl className="tr-totals">
        <Total label="Page views" value={views} previous={previous?.[0]} range={range} />
        <Total label="Visitors" value={visitors} previous={previous?.[1]} range={range} />
      </dl>

      <Bars bars={toBars(days, data, page)} />

      <Ranking title="Pages" rows={rank(days, data, "pages")} nameOf={nameOfPage} selected={page} onSelect={(name) => setPage(name === page ? null : name)} />
      <div className="tr-columns">
        <Ranking title="Came from" note={page !== null && "whole site"} rows={rank(days, data, "referrers")} nameOf={(n) => n || "Direct or unknown"} />
        <Ranking title="Countries" note={page !== null && "whole site"} rows={rank(days, data, "countries")} nameOf={countryName} />
        <Ranking title="Devices" note={page !== null && "whole site"} rows={rank(days, data, "devices")} nameOf={(n) => (n ? n[0].toUpperCase() + n.slice(1) : "Unknown")} />
      </div>
    </>
  );
}

const regions = new Intl.DisplayNames("en-GB", { type: "region" });
const countryName = (code) => (/^[A-Z]{2}$/.test(code) ? regions.of(code) : code || "Unknown");

function Total({ label, value, previous, range }) {
  let change = "";
  if (previous !== undefined && previous !== null) {
    const diff = value - previous;
    change = diff === 0 ? `same as the ${range} days before` : `${number(Math.abs(diff))} ${diff > 0 ? "more" : "fewer"} than the ${range} days before`;
  }
  return (
    <div>
      <dt>{label}</dt>
      <dd>{number(value)}</dd>
      {change && <dd className="tr-change">{change}</dd>}
    </div>
  );
}

function Bars({ bars }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...bars.map((b) => b.views), 1);
  const shown = bars.find((b) => b.key === active);
  const describe = (b) => `${b.label}: ${plural(b.views, "page view")}, ${plural(b.visitors, "visitor")}`;

  return (
    <figure className="tr-chart">
      <figcaption>{shown ? describe(shown) : `Page views, busiest: ${number(max)}`}</figcaption>
      <div className="tr-bars" onPointerLeave={() => setActive(null)}>
        {bars.map((b) => (
          <button key={b.key} className="tr-bar" aria-label={describe(b)} onPointerEnter={() => setActive(b.key)} onFocus={() => setActive(b.key)} onBlur={() => setActive(null)}>
            <span style={{ height: `${(b.views / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="tr-axis"><span>{bars[0].label}</span>{bars.length > 1 && <span>{bars[bars.length - 1].label}</span>}</div>
    </figure>
  );
}

function Ranking({ title, note, rows, nameOf, selected, onSelect }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 8);
  const max = rows[0]?.views || 1;
  return (
    <section className="tr-ranking">
      <table>
        <thead>
          <tr><th scope="col">{title}{note && <span className="tr-quiet"> · {note}</span>}</th><th scope="col">Views</th><th scope="col">Visitors</th></tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.name} className={r.name === selected ? "tr-selected" : undefined}>
              <td>
                <span className="tr-share" style={{ width: `${(r.views / max) * 100}%` }} />
                {onSelect && r.name !== "Others"
                  ? <button aria-pressed={r.name === selected} onClick={() => onSelect(r.name)} title={r.name}>{nameOf(r.name)}</button>
                  : <span>{nameOf(r.name)}</span>}
              </td>
              <td>{number(r.views)}</td>
              <td>{number(r.visitors)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="tr-quiet">Nothing in this period.</p>}
      {rows.length > 8 && <button className="tr-link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </section>
  );
}
