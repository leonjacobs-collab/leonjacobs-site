import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import StatusBar from "../components/StatusBar.jsx";
import "../styles/homepage.css";

const id = (p) => `${p.section}/${p.slug}`;

async function call(method, path = "", body) {
  const res = await fetch(`/api/home${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Couldn't reach the CMS server. Is it running?");
  return data;
}

/** The homepage's featured posts, laid out as on the site. Every change is saved here at once and goes live on Publish. */
export default function Homepage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { featured, others, unpublished, alsoSends }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [held, setHeld] = useState(null); // the post being dragged
  const before = useRef(null); // the order when the drag began
  const queue = useRef(Promise.resolve());

  const load = useCallback(() => {
    call("GET").then((d) => { setData(d); setError(""); }).catch((err) => setError(err.message));
  }, []);
  useEffect(load, [load]);

  // Saves run one after another, so quick changes can't land out of order
  function save(featured) {
    const joined = new Set(featured.map(id));
    setDone(false);
    setData((d) => ({ ...d, featured, others: [...d.others, ...d.featured].filter((p) => !joined.has(id(p)) && !p.draft).sort((a, b) => b.date.localeCompare(a.date)) }));
    setBusy(true);
    const turn = queue.current.then(async () => {
      try {
        const next = await call("PUT", "", { order: featured.map(({ section, slug }) => ({ section, slug })) });
        if (queue.current === turn) { setData(next); setError(""); }
      } catch (err) {
        setError(err.message);
      }
      if (queue.current === turn) setBusy(false);
    });
    queue.current = turn;
  }

  function moved(list, from, to) {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  }
  function dragOver(e, over) {
    if (!held) return;
    e.preventDefault();
    const from = data.featured.findIndex((p) => id(p) === held);
    const to = data.featured.findIndex((p) => id(p) === over);
    if (from === to) return;
    // Cards differ in size, so wait until the pointer is well inside the other one before swapping
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    if (x < 0.2 || x > 0.8 || y < 0.2 || y > 0.8) return;
    setData({ ...data, featured: moved(data.featured, from, to) });
  }
  function drop() {
    if (data.featured.map(id).join() !== before.current.map(id).join()) save(data.featured);
    setHeld(null);
  }

  async function publish() {
    setBusy(true);
    setError("");
    try {
      setData(await call("POST", "/publish"));
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const featured = data?.featured || [];

  return (
    <>
      <div className="topbar">
        <button className="hp-back" onClick={() => navigate("/")}>&larr; Posts</button>
        <button className="btn-primary" onClick={publish} disabled={busy || !data?.unpublished}>
          {busy ? "Working…" : done && !data?.unpublished ? "✓ Published" : "Publish"}
        </button>
      </div>

      <div className="hp-body">
        {error && <p className="hp-error" role="alert">{error}</p>}
        {data && (
          <>
            <h2>Homepage</h2>
            <p className="hp-quiet">
              {featured.length > 1 ? "Drag to change the order. The first one is shown large. " : ""}
              {data.unpublished ? "Your changes are saved on this computer. Publish to put them live." : "This is what's live now."}
            </p>
            {data.alsoSends.length > 0 && (
              <p className="hp-note">Publishing also sends other saved changes in: {data.alsoSends.join(", ")}.</p>
            )}

            {featured.length === 0 && <p className="hp-empty">Nothing is featured, so the homepage goes straight to the latest posts. Add one below.</p>}
            <ol className="hp-grid">
              {featured.map((post, i) => (
                <li
                  key={id(post)}
                  className="hp-card"
                  data-held={held === id(post)}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id(post)); before.current = featured; setHeld(id(post)); }}
                  onDragOver={(e) => dragOver(e, id(post))}
                  onDrop={(e) => e.preventDefault()}
                  onDragEnd={drop}
                >
                  {post.image ? <img src={post.image} alt="" draggable={false} /> : <div className="hp-blank">No picture</div>}
                  <div className="hp-text">
                    <h3>{post.title}</h3>
                    {post.draft && <p className="hp-note">Draft, so it isn't on the site yet</p>}
                    <div className="hp-row">
                      <button onClick={() => save(moved(featured, i, i - 1))} disabled={i === 0} aria-label={`Move ${post.title} earlier`}>&larr;</button>
                      <button onClick={() => save(moved(featured, i, i + 1))} disabled={i === featured.length - 1} aria-label={`Move ${post.title} later`}>&rarr;</button>
                      <button onClick={() => navigate(`/edit/${id(post)}`)}>{post.image ? "Edit post" : "Add a picture"}</button>
                      <button onClick={() => save(featured.filter((p) => p !== post))}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            <h2>Other posts</h2>
            <ul className="hp-others">
              {data.others.map((post) => (
                <li key={id(post)}>
                  {post.image ? <img src={post.image} alt="" /> : <span className="hp-thumb" />}
                  <span className="hp-title">{post.title}</span>
                  <span className="hp-quiet">{post.section}</span>
                  <button className="btn-secondary" onClick={() => save([...featured, post])} aria-label={`Feature ${post.title}`}>Feature</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <StatusBar />
    </>
  );
}
