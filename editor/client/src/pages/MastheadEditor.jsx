import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ArtView from "../components/masthead/ArtView.jsx";
import DesignEditor from "../components/masthead/DesignEditor.jsx";
import MakeNew from "../components/masthead/MakeNew.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import StatusBar from "../components/StatusBar.jsx";
import { pickMasthead, today } from "../../../../lib/pickMasthead.js";
import "../styles/masthead.css";

const formatDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function formatDates({ from, until }) {
  if (from && until) return `${formatDay(from)} to ${formatDay(until)}`;
  return from ? `from ${formatDay(from)}` : `until ${formatDay(until)}`;
}

/** What a design is doing today, in words */
function statusOf(design, showing) {
  const day = today();
  const dates = design.from || design.until ? formatDates(design) : "";
  if (design.id === showing?.id) return { label: `Showing${dates ? ` ${dates}` : ""}`, tone: "live" };
  if (!design.on) return { label: "Not in use", tone: "off" };
  if (design.until && design.until < day) return { label: `Ended ${formatDay(design.until)}`, tone: "off" };
  if (design.from && design.from > day) return { label: `Scheduled ${dates}`, tone: "scheduled" };
  return { label: `On, behind “${showing?.name}”`, tone: "scheduled" };
}

/** Switch off everything that would show today; designs scheduled for later stay scheduled */
const clearToday = (designs) => {
  const day = today();
  return designs.map((d) => (d.on && !(d.from && d.from > day) ? { ...d, on: false } : d));
};

export default function MastheadEditor() {
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { base, designs, unpublished, hasKey }
  const [theme, setTheme] = useState("dark");
  const [play, setPlay] = useState(0);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(""); // "" | "saving" | "publishing"
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);

  useEffect(() => {
    fetch("/api/masthead")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error);
        setData(body);
      })
      .catch(() => setError("Couldn't load the mastheads. Is the CMS server running?"));
  }, []);

  /** Save the whole library to this computer. Returns whether it worked. */
  const save = useCallback(async (designs) => {
    setBusy("saving");
    setError("");
    setPublished(false);
    try {
      const res = await fetch("/api/masthead", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ designs }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setData((d) => ({ ...d, designs, unpublished: body.unpublished }));
      return true;
    } catch (err) {
      setError(`Not saved. ${err.message}`);
      return false;
    } finally {
      setBusy("");
    }
  }, []);

  const publish = async () => {
    setBusy("publishing");
    setError("");
    try {
      const res = await fetch("/api/masthead/publish", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setData((d) => ({ ...d, unpublished: false }));
      setPublished(true);
    } catch (err) {
      setError(`Not published. ${err.message}`);
    }
    setBusy("");
  };

  if (!data) {
    return (
      <>
        <div className="topbar"><span className="topbar-title">Masthead</span></div>
        <p className={error ? "mh-error mh-load" : "mh-hint mh-load"}>{error || "Loading…"}</p>
      </>
    );
  }

  const { base, designs, unpublished, hasKey } = data;
  const showing = pickMasthead(designs, today());

  const showNow = (design) => {
    const { from, until } = design;
    const day = today();
    const stillRunning = (!from || from <= day) && (!until || until >= day);
    save(clearToday(designs).map((d) => (d.id === design.id ? { ...d, on: true, ...(stillRunning ? {} : { from: "", until: "" }) } : d)));
  };

  const addDesign = async (design) => {
    const entry = { id: crypto.randomUUID(), captionLink: "", on: false, from: "", until: "", createdAt: new Date().toISOString(), ...design };
    if (await save([entry, ...designs])) {
      setEditing(entry);
      window.scrollTo(0, 0);
    }
  };

  const saveEdited = async (edited, takesOver) => {
    const others = takesOver ? clearToday(designs) : designs;
    if (await save(others.map((d) => (d.id === edited.id ? edited : d)))) setEditing(null);
  };

  return (
    <>
      <div className="topbar">
        <div className="mh-row">
          <button className="mh-link" onClick={() => navigate("/")}>← Posts</button>
          <span className="topbar-title">Masthead</span>
        </div>
        <div className="mh-row">
          <span className="mh-hint">{busy === "publishing" ? "" : unpublished ? "Changes not published yet" : published ? "Published. Live in about a minute." : "Everything is published"}</span>
          <div className="mh-tabs">
            <button aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>Dark</button>
            <button aria-pressed={theme === "light"} onClick={() => setTheme("light")}>Light</button>
          </div>
          <button className="btn-primary" onClick={publish} disabled={!unpublished || Boolean(busy) || Boolean(editing)}>{busy === "publishing" ? "Publishing…" : "Publish"}</button>
        </div>
      </div>

      <div className="mh-body">
        {editing ? (
          <DesignEditor key={editing.id} design={editing} theme={theme} onSave={saveEdited} onCancel={() => { setEditing(null); setError(""); }} saving={busy === "saving"} error={error} />
        ) : (
          <section className="mh-section">
            <div className="mh-head">
              <h2>{unpublished ? "On your homepage once published" : "On your homepage today"}</h2>
              <div className="mh-row">
                <button className="btn-secondary" onClick={() => setPlay((n) => n + 1)}>Play reveal</button>
                {showing && <button className="btn-secondary" onClick={() => save(clearToday(designs))} disabled={Boolean(busy)}>Back to base</button>}
              </div>
            </div>
            {error && <p className="mh-error" role="alert">{error}</p>}
            <ArtView lines={(showing ?? base).lines} theme={theme} size="var(--mh-large)" caption={showing?.caption} play={play} />
            <p className="mh-hint">
              {showing ? <>“{showing.name}”{showing.from || showing.until ? `, ${formatDates(showing)}` : ", until you change it"}.</> : "The base masthead."}
            </p>
          </section>
        )}

        <div hidden={Boolean(editing)}><MakeNew theme={theme} hasKey={hasKey} onUse={addDesign} /></div>

        {!editing && (
          <section className="mh-section">
            <div className="mh-head"><h2>Library</h2></div>
            <ul className="mh-cards">
              {designs.map((d) => {
                const status = statusOf(d, showing);
                return (
                  <li key={d.id} className="mh-card">
                    <ArtView lines={d.lines} theme={theme} size="var(--mh-thumb)" caption={d.caption} />
                    <h3>{d.name}</h3>
                    <p className={`mh-status mh-status-${status.tone}`}>{status.label}</p>
                    <div className="mh-row">
                      {status.tone !== "live" && <button className="btn-secondary" onClick={() => showNow(d)} disabled={Boolean(busy)}>Show now</button>}
                      <button className="btn-secondary" onClick={() => { setEditing(d); setError(""); }}>Edit</button>
                      <button className="mh-link" onClick={() => setDeleting(d)}>Delete</button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {!designs.length && <p className="mh-hint">Nothing saved yet. Designs you generate or paste are kept here.</p>}
          </section>
        )}
      </div>

      {deleting && (
        <ConfirmModal
          title={`Delete “${deleting.name}”?`}
          message="It disappears from your library. If you only want it off your homepage, use Back to base."
          onConfirm={() => { save(designs.filter((d) => d.id !== deleting.id)); setDeleting(null); }}
          onCancel={() => setDeleting(null)}
        />
      )}
      <StatusBar />
    </>
  );
}
