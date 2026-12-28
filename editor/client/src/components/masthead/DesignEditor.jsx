import { useMemo, useState } from "react";
import ArtView from "./ArtView.jsx";
import { Problems } from "./MakeNew.jsx";
import { CANVAS, checkArt, colorForTheme, gridToLines, linesToGrid, redrawOutlines, themedColor } from "../../../../shared/mastheadEngine.js";

const TOOLS = [
  { id: "color", label: "Colour" },
  { id: "add", label: "Add square" },
  { id: "erase", label: "Erase" },
];

const whenOf = (d) => (!d.on ? "off" : d.from || d.until ? "dates" : "now");

/** Touch up one design: its squares, its words and when it shows */
export default function DesignEditor({ design, theme, onSave, onCancel, saving, error }) {
  const [draft, setDraft] = useState(design);
  const [when, setWhen] = useState(whenOf(design));
  const [tool, setTool] = useState("color");
  const [color, setColor] = useState(null); // null is the site's orange
  const [custom, setCustom] = useState("#5fc8f0");
  const [history, setHistory] = useState([]);

  const set = (changes) => setDraft((d) => ({ ...d, ...changes }));
  const problems = checkArt(draft.lines);
  const swatches = useMemo(() => {
    const used = draft.lines.flatMap((l) => l.spans.map((s) => s.color));
    return [null, ...new Set([...design.lines.flatMap((l) => l.spans.map((s) => s.color)), ...used].filter(Boolean))];
  }, [design, draft.lines]);

  const applyTool = (y, x) =>
    setDraft((d) => {
      const grid = linesToGrid(d.lines);
      const cell = grid[y]?.[x];
      if (tool === "color") {
        if (!cell || cell.color === color) return d;
        grid[y][x] = { ...cell, color };
        return { ...d, lines: gridToLines(grid) };
      }
      if (tool === "add" ? cell?.ch === "█" && cell.color === color : !cell) return d;
      while (grid[y].length <= x) grid[y].push(null);
      grid[y][x] = tool === "add" ? { ch: "█", color } : null;
      return { ...d, lines: gridToLines(redrawOutlines(grid)) };
    });

  const save = () =>
    onSave(
      {
        ...draft,
        name: draft.name.trim() || "Untitled",
        on: when !== "off",
        // Turned off, a design keeps its dates for next time
        from: when === "now" ? "" : draft.from,
        until: when === "now" ? "" : draft.until,
      },
      when === "now"
    );
  const datesMissing = when === "dates" && !draft.from && !draft.until;

  return (
    <section className="mh-section">
      <div className="mh-head">
        <h2>Editing “{draft.name}”</h2>
        <div className="mh-row">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving || datesMissing || problems.some((p) => p.blocking)}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
      {error && <p className="mh-error" role="alert">{error}</p>}

      <div className="mh-row mh-tools">
        <div className="mh-tabs">
          {TOOLS.map((t) => <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>{t.label}</button>)}
        </div>
        {tool !== "erase" && (
          <div className="mh-swatches">
            {swatches.map((c) => (
              <button key={c ?? "site"} className="mh-swatch" aria-pressed={color === c} aria-label={c ? `Colour ${colorForTheme(c, theme)}` : "The site's orange"} title={c ? colorForTheme(c, theme) : "The site's orange"} style={{ background: c ? colorForTheme(c, theme) : theme === "light" ? "#d45d00" : "#f97316" }} onClick={() => setColor(c)} />
            ))}
            <label className="mh-custom">
              New colour
              <input type="color" value={custom} onChange={(e) => { setCustom(e.target.value); setColor(themedColor(e.target.value)); }} />
            </label>
          </div>
        )}
        <button className="btn-secondary" disabled={!history.length} onClick={() => { set({ lines: history[history.length - 1] }); setHistory((h) => h.slice(0, -1)); }}>Undo</button>
      </div>

      <ArtView lines={draft.lines} theme={theme} size="var(--mh-large)" caption={draft.caption} minWidth={CANVAS.width} onCell={applyTool} onStrokeStart={() => setHistory((h) => [...h.slice(-49), draft.lines])} />
      <Problems problems={problems} onFixOutlines={() => { setHistory((h) => [...h, draft.lines]); set({ lines: gridToLines(redrawOutlines(linesToGrid(draft.lines))) }); }} />
      <p className="mh-hint">Click or drag on the squares. Outlines redraw themselves.</p>

      <div className="mh-fields">
        <label>Name<input className="mh-input" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Caption<input className="mh-input" value={draft.caption} onChange={(e) => set({ caption: e.target.value })} placeholder="shown under the art" /></label>
        <label>Caption link<input className="mh-input" type="url" value={draft.captionLink || ""} onChange={(e) => set({ captionLink: e.target.value })} placeholder="optional" /></label>
      </div>

      <fieldset className="mh-when">
        <legend>When to show it</legend>
        <label><input type="radio" name="when" checked={when === "off"} onChange={() => setWhen("off")} /> Not now</label>
        <label><input type="radio" name="when" checked={when === "now"} onChange={() => setWhen("now")} /> Now, until I change it</label>
        <label><input type="radio" name="when" checked={when === "dates"} onChange={() => setWhen("dates")} /> Between dates</label>
        {when === "dates" && (
          <div className="mh-row">
            <label>From<input className="mh-input" type="date" value={draft.from || ""} max={draft.until || undefined} onChange={(e) => set({ from: e.target.value })} /></label>
            <label>Up to and including<input className="mh-input" type="date" value={draft.until || ""} min={draft.from || undefined} onChange={(e) => set({ until: e.target.value })} /></label>
            <span className="mh-hint">{datesMissing ? "Pick at least one date." : "Leave one empty to start now or run on."}</span>
          </div>
        )}
      </fieldset>
    </section>
  );
}
