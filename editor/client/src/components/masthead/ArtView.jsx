import { useEffect, useRef, useState } from "react";
import { colorForTheme, linesToGrid } from "../../../../shared/mastheadEngine.js";

const SCRAMBLE = [..."║═╔╗╚╝╬╣╠╦╩┼─│┌┐└┘├┤┬┴█▀▄░▒▓"];

/**
 * Draws a masthead as it looks on the site, in either theme.
 *   play    change this to replay the reveal
 *   onCell  makes the art paintable: called with (row, column) on press and drag
 */
export default function ArtView({ lines, theme = "dark", size, caption, play, onCell, onStrokeStart, minWidth = 0 }) {
  const grid = linesToGrid(lines);
  const width = Math.max(minWidth, ...grid.map((r) => r.length));
  const progress = useReveal(play);
  const painting = useRef(false);

  useEffect(() => {
    const stop = () => (painting.current = false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  const paint = (e) => {
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-cell]");
    if (cell) onCell(...cell.dataset.cell.split(",").map(Number));
  };

  return (
    <div className={`mh-art mh-art-${theme}`}>
      <pre
        style={{ fontSize: size, touchAction: onCell ? "none" : undefined, cursor: onCell ? "crosshair" : undefined }}
        onPointerDown={onCell && ((e) => { e.preventDefault(); painting.current = true; onStrokeStart?.(); paint(e); })}
        onPointerMove={onCell && ((e) => painting.current && paint(e))}
        aria-label={onCell ? "Masthead squares. Click or drag to change them." : "Masthead preview"}
      >
        {grid.map((row, y) => (
          <div key={y}>
            {Array.from({ length: width }, (_, x) => {
              const cell = row[x];
              const settled = progress >= 1 || y / grid.length < progress - ((x * 7 + y * 13) % 17) / 60;
              const reached = progress >= 1 || y / grid.length < progress + 0.15;
              const ch = !cell || !reached ? " " : settled ? cell.ch : SCRAMBLE[(x * 31 + y * 17 + Math.floor(progress * 40)) % SCRAMBLE.length];
              return (
                <span key={x} data-cell={onCell ? `${y},${x}` : undefined} style={{ color: cell?.color ? colorForTheme(cell.color, theme) : undefined }}>
                  {ch}
                </span>
              );
            })}
          </div>
        ))}
      </pre>
      {caption && <p className="mh-caption">{caption}</p>}
    </div>
  );
}

/** 0 → 1 over the reveal, restarted whenever `play` changes; 1 when never played */
function useReveal(play) {
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (!play) return;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / 1800, 1);
      setProgress(t < 1 ? (1 - (1 - t) ** 3) * 1.3 : 1);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [play]);
  return progress;
}
