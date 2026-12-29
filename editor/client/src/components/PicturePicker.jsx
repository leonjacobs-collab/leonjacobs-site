import { useEffect, useRef, useState } from "react";
import "../styles/homepage.css";

const WIDTH = 1600;
const HEIGHT = 900;
const isPicture = (path) => /\.(jpe?g|png|gif|webp|avif|svg)$/i.test(path);

/**
 * Choose a card picture: one already in the post, or a new file, then frame it.
 * Hands back a 1600 by 900 JPEG as a data URL. Nothing is saved until the post is.
 */
export default function PicturePicker({ section, slug, body = "", onChoose, onClose }) {
  const [found, setFound] = useState([]);
  const [source, setSource] = useState(null); // { url, image }
  const [frame, setFrame] = useState({ x: 0.5, y: 0.5, zoom: 1 });
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const canvas = useRef(null);
  const drag = useRef(null);
  const input = useRef(null);

  // Pictures in the text, then any others uploaded for this post
  useEffect(() => {
    const inText = [...body.matchAll(/\/images\/[^\s)"']+/g)].map((m) => m[0]);
    const show = (more) => setFound([...new Set([...inText, ...more])].filter(isPicture));
    show([]);
    if (slug) {
      fetch(`/api/media/${section}/${slug}`).then((r) => r.json()).then((files) => show(files.map((f) => f.path))).catch(() => {});
    }
  }, [section, slug, body]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function open(url) {
    setError("");
    const image = new Image();
    image.onload = () => { setSource({ url, image }); setFrame({ x: 0.5, y: 0.5, zoom: 1 }); };
    image.onerror = () => setError("This browser can't open that file. Try a JPEG or PNG.");
    image.src = url;
  }
  function openFile(file) {
    if (file) open(URL.createObjectURL(file));
  }

  // The part of the original that fills the frame
  function cut() {
    const { image } = source;
    const w = image.naturalWidth || WIDTH;
    const h = image.naturalHeight || HEIGHT;
    const scale = Math.max(WIDTH / w, HEIGHT / h) * frame.zoom;
    const cw = WIDTH / scale;
    const ch = HEIGHT / scale;
    return { x: (w - cw) * frame.x, y: (h - ch) * frame.y, w: cw, h: ch, spareX: w - cw, spareY: h - ch };
  }

  useEffect(() => {
    if (!source || !canvas.current) return;
    const g = canvas.current.getContext("2d");
    const c = cut();
    g.fillStyle = "#eeeeee"; // behind see-through pictures
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.imageSmoothingQuality = "high";
    g.drawImage(source.image, c.x, c.y, c.w, c.h, 0, 0, WIDTH, HEIGHT);
  });

  const clamp = (n) => Math.min(1, Math.max(0, n));
  function move(dx, dy) { // in pixels of the finished picture
    const c = cut();
    const per = c.w / WIDTH;
    setFrame((f) => ({ ...f, x: c.spareX > 0.5 ? clamp(f.x - (dx * per) / c.spareX) : f.x, y: c.spareY > 0.5 ? clamp(f.y - (dy * per) / c.spareY) : f.y }));
  }
  function onPointerMove(e) {
    if (!drag.current) return;
    const k = WIDTH / canvas.current.clientWidth;
    move((e.clientX - drag.current.x) * k, (e.clientY - drag.current.y) * k);
    drag.current = { x: e.clientX, y: e.clientY };
  }
  function onArrow(e) {
    const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (step) { e.preventDefault(); move(...step); }
  }

  const soft = source && cut().w < 800;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="pp-box" role="dialog" aria-modal="true" aria-label="Card picture" onClick={(e) => e.stopPropagation()}>
        <h3>{source ? "Frame it" : "Card picture"}</h3>
        {error && <p className="hp-error" role="alert">{error}</p>}
        {source ? (
          <>
            <canvas
              ref={canvas}
              width={WIDTH}
              height={HEIGHT}
              tabIndex={0}
              role="img"
              aria-label="The picture as it will be cut. Drag, or use the arrow keys, to move it."
              onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={onPointerMove}
              onPointerUp={() => { drag.current = null; }}
              onKeyDown={onArrow}
            />
            <label className="pp-zoom">
              Zoom
              <input type="range" min="1" max="4" step="0.01" value={frame.zoom} onChange={(e) => setFrame({ ...frame, zoom: Number(e.target.value) })} />
            </label>
            <p className="hp-quiet">{soft ? "This is a small picture, so it may look soft on the site." : "Drag the picture to move it."}</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setSource(null)}>Back</button>
              <button className="btn-primary" onClick={() => onChoose(canvas.current.toDataURL("image/jpeg", 0.86))}>Use this picture</button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className="pp-drop"
              data-over={over}
              onClick={() => input.current.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); openFile(e.dataTransfer.files[0]); }}
            >
              Drop a picture here, or click to choose one
            </button>
            <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files[0]); e.target.value = ""; }} />
            {found.length > 0 && (
              <>
                <p className="hp-quiet">Or use one from this post</p>
                <div className="pp-found">
                  {found.map((path) => (
                    <button key={path} type="button" onClick={() => open(path)} title={path.split("/").pop()}>
                      <img src={path} alt={path.split("/").pop()} />
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="modal-actions">
              <button className="btn-secondary" onClick={onClose}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
