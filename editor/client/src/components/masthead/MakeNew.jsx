import { useEffect, useMemo, useState } from "react";
import ArtView from "./ArtView.jsx";
import { checkArt, cleanPastedText, linesToGrid, gridToLines, redrawOutlines, textToLines } from "../../../../shared/mastheadEngine.js";

/** Where new designs come from: generated from a keyword, or pasted in */
export default function MakeNew({ theme, hasKey, onUse }) {
  const [tab, setTab] = useState("generate");
  return (
    <section className="mh-section">
      <div className="mh-head">
        <h2>Make a new one</h2>
        <div className="mh-tabs">
          <button aria-pressed={tab === "generate"} onClick={() => setTab("generate")}>Generate</button>
          <button aria-pressed={tab === "paste"} onClick={() => setTab("paste")}>Paste</button>
        </div>
      </div>
      {/* Both stay mounted, so switching tabs doesn't lose results */}
      <div hidden={tab !== "generate"}><Generate theme={theme} hasKey={hasKey} onUse={onUse} /></div>
      <div hidden={tab !== "paste"}><Paste theme={theme} onUse={onUse} /></div>
    </section>
  );
}

function Generate({ theme, hasKey, onUse }) {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState(null); // { keyword, designs }
  const [seen, setSeen] = useState([]); // ideas already shown for this keyword
  const [startedAt, setStartedAt] = useState(null);
  const [error, setError] = useState("");
  const seconds = useSeconds(startedAt);

  const generate = async (word, avoid) => {
    setStartedAt(Date.now());
    setError("");
    try {
      const res = await fetch("/api/masthead/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: word, avoid }),
      });
      const body = await res.json().catch(() => ({ error: "The CMS stopped answering. Restart it and try again." }));
      if (!res.ok) throw new Error(body.error);
      setResults({ keyword: word, designs: body.designs });
      setSeen([...avoid, ...body.designs.map((d) => d.idea)]);
    } catch (err) {
      setError(err.message);
    }
    setStartedAt(null);
  };

  const busy = startedAt !== null;
  return (
    <>
      <form className="mh-row" onSubmit={(e) => { e.preventDefault(); if (keyword.trim() && !busy) generate(keyword.trim(), []); }}>
        <input className="mh-input mh-grow" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="a keyword, like carnival or first day of spring" aria-label="Keyword" maxLength={200} />
        <button className="btn-primary" disabled={busy || !keyword.trim()}>{busy ? `Drawing… ${seconds}s` : "Generate three"}</button>
      </form>
      {busy && <p className="mh-hint">Three designs can take a minute or two. You can keep using the rest of this page.</p>}
      {!hasKey && !error && !results && !busy && <p className="mh-hint">This needs an API key. Add ANTHROPIC_API_KEY to editor/.env; there's no need to restart.</p>}
      {error && <p className="mh-error" role="alert">{error}</p>}
      {results && (
        <div style={{ opacity: busy ? 0.4 : 1 }}>
          <ul className="mh-cards mh-cards-3">
            {results.designs.map((d, i) => (
              <li key={i} className="mh-card">
                <ArtView lines={d.lines} theme={theme} size="var(--mh-thumb)" caption={d.caption} />
                <h3>{d.title}</h3>
                <p>{d.idea}</p>
                <button className="btn-primary" onClick={() => onUse({ name: d.title, keyword: results.keyword, idea: d.idea, caption: d.caption, lines: d.lines })}>Use this one</button>
              </li>
            ))}
          </ul>
          <button className="btn-secondary" disabled={busy} onClick={() => generate(results.keyword, seen)}>Three more for “{results.keyword}”</button>
        </div>
      )}
    </>
  );
}

function Paste({ theme, onUse }) {
  const [text, setText] = useState("");
  const lines = useMemo(() => textToLines(cleanPastedText(text)), [text]);
  const problems = text.trim() ? checkArt(lines) : [];
  const blocked = problems.some((p) => p.blocking);

  return (
    <>
      <p className="mh-hint">Paste block art from anywhere. It comes in all orange; you colour it in the next step. To have another AI draw it, give it content/masthead-prompt-guide.md.</p>
      <textarea className="mh-input mh-textarea" rows={13} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Block art" />
      {text.trim() && (
        <>
          <Problems problems={problems} onFixOutlines={() => setText(lines2text(redrawOutlines(linesToGrid(lines))))} />
          {!blocked && <ArtView lines={lines} theme={theme} size="var(--mh-medium)" />}
          <button className="btn-primary" disabled={blocked} onClick={() => { onUse({ name: "Pasted design", keyword: "", idea: "", caption: "", lines }); setText(""); }}>Use this one</button>
        </>
      )}
    </>
  );
}

const lines2text = (grid) => gridToLines(grid).map((l) => l.spans.map((s) => s.text).join("")).join("\n");

export function Problems({ problems, onFixOutlines }) {
  return problems.map((p) => (
    <p key={p.message} className={p.blocking ? "mh-error" : "mh-warning"}>
      {p.message}{" "}
      {p.fix === "outlines" && <button className="mh-link" onClick={onFixOutlines}>Redraw the outlines</button>}
    </p>
  ));
}

function useSeconds(startedAt) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const update = () => setNow(Math.floor((Date.now() - startedAt) / 1000));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return now;
}
