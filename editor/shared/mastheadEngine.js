/**
 * The masthead's block style, as code. Shared by the CMS server and client.
 *
 * The style is a grid of solid squares (█) plus a drop outline (╗║╝═╚╔). Each
 * outline character depends only on whether the squares to its left, above it,
 * and diagonally above-left are filled. So a design only has to say which
 * squares are filled and in what colour; the outlines are always drawn here,
 * which is what keeps every masthead in the same hand.
 */

export const MAX_WIDTH = 52;
export const MAX_HEIGHT = 20;
/** Working canvas for composed designs. The name starts at row NAME_TOP. */
export const CANVAS = { width: 50, height: 17 };
export const NAME_TOP = 4;

export const BASE_ART = [
  "██╗     ███████╗ ██████╗ ███╗   ██╗",
  "██║     ██╔════╝██╔═══██╗████╗  ██║",
  "██║     █████╗  ██║   ██║██╔██╗ ██║",
  "██║     ██╔══╝  ██║   ██║██║╚██╗██║",
  "███████╗███████╗╚██████╔╝██║ ╚████║",
  "╚══════╝╚══════╝ ╚═════╝ ╚═╝  ╚═══╝",
  "     ██╗ █████╗  ██████╗ ██████╗ ██████╗ ███████╗",
  "     ██║██╔══██╗██╔════╝██╔═══██╗██╔══██╗██╔════╝",
  "     ██║███████║██║     ██║   ██║██████╔╝███████╗",
  "██   ██║██╔══██║██║     ██║   ██║██╔══██╗╚════██║",
  "╚█████╔╝██║  ██║╚██████╗╚██████╔╝██████╔╝███████║",
  " ╚════╝ ╚═╝  ╚═╝ ╚═════╝ ╚═════╝ ╚═════╝ ╚══════╝",
];

/** Where each letter's squares sit in BASE_ART: first row, first column, width */
export const LETTERS = {
  L: { row: 0, col: 0, width: 7 },
  E: { row: 0, col: 8, width: 7 },
  O1: { row: 0, col: 16, width: 8 },
  N: { row: 0, col: 25, width: 9 },
  J: { row: 6, col: 0, width: 7 },
  A: { row: 6, col: 8, width: 7 },
  C: { row: 6, col: 16, width: 7 },
  O2: { row: 6, col: 24, width: 8 },
  B: { row: 6, col: 33, width: 7 },
  S: { row: 6, col: 41, width: 7 },
};
const LETTER_HEIGHT = 5;

const FILL = "█";
const OUTLINE_CHARS = "╗║╝═╚╔";
/** Loose characters a design may scatter around the name */
export const SPARK_CHARS = "·*+°.'~░▒▓•★☆✦♥♪─│╱╲";

/** Characters Departure Mono can draw: Latin text plus box-drawing, blocks and the sparks */
function isSupportedChar(ch) {
  const cp = ch.codePointAt(0);
  return (
    (cp >= 0x20 && cp <= 0x7e) ||
    (cp >= 0xa1 && cp <= 0x17f) ||
    (cp >= 0x2500 && cp <= 0x259f) ||
    SPARK_CHARS.includes(ch)
  );
}

/* ── grids ──────────────────────────────────────────────── */
/* A grid is an array of rows; a cell is null or { ch, color }, where a null
   colour means the site's own accent. */

export function emptyGrid(width, height) {
  return Array.from({ length: height }, () => Array(width).fill(null));
}

export function linesToGrid(lines) {
  return lines.map((line) => {
    const row = [];
    for (const span of line.spans) {
      for (const ch of span.text) row.push(ch === " " ? null : { ch, color: span.color || null });
    }
    return row;
  });
}

export function gridToLines(grid) {
  return grid.map((row) => {
    let end = row.length;
    while (end > 0 && !row[end - 1]) end--;
    const spans = [];
    for (let x = 0; x < end; x++) {
      const cell = row[x];
      const last = spans[spans.length - 1];
      if (last && (!cell || last.color === cell.color)) last.text += cell ? cell.ch : " ";
      else spans.push({ text: cell ? cell.ch : " ", color: cell ? cell.color : null });
    }
    return { spans: spans.length ? spans : [{ text: "", color: null }] };
  });
}

export function linesToText(lines) {
  return lines.map((l) => l.spans.map((s) => s.text).join("")).join("\n");
}

/** Drop empty rows from the top and bottom, and columns empty on the left */
export function trimGrid(grid) {
  let rows = grid.map((r) => [...r]);
  const isEmpty = (r) => r.every((c) => !c);
  while (rows.length && isEmpty(rows[0])) rows.shift();
  while (rows.length && isEmpty(rows[rows.length - 1])) rows.pop();
  while (rows.length && rows.every((r) => !r[0]) && rows.some((r) => r.length)) rows = rows.map((r) => r.slice(1));
  return rows;
}

/* ── the outline rule ───────────────────────────────────── */

function outlineAt(isFilled, y, x) {
  const left = isFilled(y, x - 1);
  const up = isFilled(y - 1, x);
  const diag = isFilled(y - 1, x - 1);
  if (left && up) return { ch: "╔", from: [y, x - 1] };
  if (left) return { ch: diag ? "║" : "╗", from: [y, x - 1] };
  if (up) return { ch: diag ? "═" : "╚", from: [y - 1, x] };
  if (diag) return { ch: "╝", from: [y - 1, x - 1] };
  return null;
}

/** Outlines for a map of filled squares: Map "y,x" → colour, returns Map "y,x" → cell */
function outlinesFor(fills) {
  const isFilled = (y, x) => fills.has(`${y},${x}`);
  const out = new Map();
  for (const key of fills.keys()) {
    const [y, x] = key.split(",").map(Number);
    for (const [ny, nx] of [[y, x + 1], [y + 1, x], [y + 1, x + 1]]) {
      const k = `${ny},${nx}`;
      if (fills.has(k) || out.has(k)) continue;
      const o = outlineAt(isFilled, ny, nx);
      out.set(k, { ch: o.ch, color: fills.get(o.from.join(",")) });
    }
  }
  return out;
}

/** Redraw every outline in a grid from its filled squares */
export function redrawOutlines(grid) {
  const fills = new Map();
  grid.forEach((row, y) => row.forEach((c, x) => c?.ch === FILL && fills.set(`${y},${x}`, c.color)));
  const width = Math.max(...grid.map((r) => r.length), 0) + 1;
  const out = emptyGrid(width, grid.length + 1);
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c && !OUTLINE_CHARS.includes(c.ch)) out[y][x] = c;
    })
  );
  for (const [key, cell] of outlinesFor(fills)) {
    const [y, x] = key.split(",").map(Number);
    if (!out[y][x]) out[y][x] = cell;
  }
  return trimTail(out);
}

function trimTail(grid) {
  const rows = [...grid];
  while (rows.length && rows[rows.length - 1].every((c) => !c)) rows.pop();
  return rows;
}

/* ── colour ─────────────────────────────────────────────── */

const BACKGROUND = { dark: "#1a1612", light: "#f5f0eb" };
const HEX = /^#[0-9a-f]{6}$/i;

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Shift a colour until it can be seen against that theme's background */
function makeVisible(hex, theme, minimum) {
  const target = theme === "light" ? [30, 26, 22] : [255, 250, 240];
  let rgb = toRgb(hex);
  for (let i = 0; i < 20 && contrast(toHex(rgb), BACKGROUND[theme]) < minimum; i++) {
    rgb = rgb.map((v, k) => v + (target[k] - v) * 0.1);
  }
  return toHex(rgb);
}

/** A colour that works in both themes, as one CSS value */
export function themedColor(dark, light = dark, minimum = 2) {
  return `light-dark(${makeVisible(light, "light", minimum)}, ${makeVisible(dark, "dark", minimum)})`;
}

/** The variant of a stored colour for one theme, for the colour picker */
export function colorForTheme(color, theme) {
  const m = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/i.exec(color || "");
  return m ? m[theme === "light" ? 1 : 2] : color;
}

/* ── composing a design ─────────────────────────────────── */

function letterFills(name) {
  const { row, col, width } = LETTERS[name];
  return Array.from({ length: LETTER_HEIGHT }, (_, y) =>
    Array.from({ length: width }, (_, x) => (BASE_ART[row + y][col + x] === FILL ? "#" : ".")).join("")
  );
}

export const LETTER_ROWS = Object.fromEntries(Object.keys(LETTERS).map((n) => [n, letterFills(n)]));

/**
 * Turn a design spec into art. Throws when the spec can't be used.
 *
 * spec: {
 *   colors:  [{ key: "a", dark: "#rrggbb", light: "#rrggbb" }]
 *   letters: [{ letter: "O1", rows: ["..aa..", …] }]   redrawn letters
 *   objects: [{ x, y, rows }]                          drawn around the name
 *   sparks:  [{ x, y, char, color }]
 * }
 * In rows, "." is empty, "#" is the site's accent, other characters are colour keys.
 */
export function composeDesign(spec) {
  const palette = { "#": null };
  for (const c of spec.colors ?? []) {
    if (!/^[a-z]$/.test(c.key) || !HEX.test(c.dark) || !HEX.test(c.light)) throw new Error(`Unusable colour "${c.key}"`);
    palette[c.key] = c;
  }
  const inside = (y, x) => y >= 0 && y < CANVAS.height - 1 && x >= 0 && x < CANVAS.width - 1;
  const readRows = (rows, top, left, into, maxWidth = Infinity) => {
    let count = 0;
    rows.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        if (ch === "." || ch === " " || dx >= maxWidth) return;
        if (!(ch in palette)) throw new Error(`Unknown colour key "${ch}"`);
        if (!inside(top + dy, left + dx)) return;
        into.set(`${top + dy},${left + dx}`, ch);
        count++;
      })
    );
    return count;
  };

  // 1. The name. Letters are locked unless the design redraws them.
  const redrawn = new Map((spec.letters ?? []).map((l) => [l.letter, l.rows]));
  for (const name of redrawn.keys()) if (!(name in LETTERS)) throw new Error(`Unknown letter "${name}"`);
  const name = new Map();
  for (const [key, box] of Object.entries(LETTERS)) {
    const rows = (redrawn.get(key) ?? LETTER_ROWS[key]).slice(0, LETTER_HEIGHT);
    const count = readRows(rows, NAME_TOP + box.row, box.col, name, box.width);
    if (count < 8) throw new Error(`Letter ${key} is too thin to read`);
  }

  // 2. Objects go behind the name: they never cover a letter or its outline.
  const nameOutline = outlinesFor(name);
  const objects = new Map();
  for (const o of spec.objects ?? []) readRows(o.rows, Math.round(o.y), Math.round(o.x), objects);
  for (const key of [...objects.keys()]) if (name.has(key) || nameOutline.has(key)) objects.delete(key);

  // 3. Colours: anything seen mostly against the page has to stand out from it.
  const all = new Map([...objects, ...name]);
  const exposure = {};
  for (const [pos, key] of all) {
    const [y, x] = pos.split(",").map(Number);
    const open = [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => !all.has(`${y + a},${x + b}`));
    const e = (exposure[key] ??= { open: 0, total: 0 });
    e.total++;
    if (open) e.open++;
  }
  const css = (key) => {
    const c = palette[key];
    if (!c) return null;
    const e = exposure[key];
    const exposed = !e || e.open / e.total >= 0.5;
    return themedColor(c.dark, c.light, exposed ? 2 : 1);
  };

  // 4. Draw, back to front.
  const grid = emptyGrid(CANVAS.width, CANVAS.height);
  const put = (pos, cell) => {
    const [y, x] = pos.split(",").map(Number);
    if (grid[y] && x < CANVAS.width) grid[y][x] = cell;
  };
  for (const s of spec.sparks ?? []) {
    const ch = [...(s.char ?? "")][0];
    if (!ch || !SPARK_CHARS.includes(ch) || (s.color !== "#" && !(s.color in palette))) continue;
    if (s.y >= 0 && s.y < CANVAS.height && s.x >= 0 && s.x < CANVAS.width) put(`${Math.round(s.y)},${Math.round(s.x)}`, { ch, color: css(s.color) });
  }
  const drawLayer = (outline, fills) => {
    for (const [pos, c] of outline) put(pos, { ch: c.ch, color: css(c.color) });
    for (const [pos, key] of fills) put(pos, { ch: FILL, color: css(key) });
  };
  drawLayer(outlinesFor(objects), objects);
  drawLayer(nameOutline, name);

  // The original J leaves a gap the rule would close
  const gap = [NAME_TOP + 9, 2];
  if (!redrawn.has("J")) grid[gap[0]][gap[1]] = null;

  return gridToLines(trimTail(trimTop(grid)));
}

/** Trim empty rows above the art; columns stay put so the name keeps its place */
function trimTop(grid) {
  const rows = [...grid];
  while (rows.length && rows[0].every((c) => !c)) rows.shift();
  return rows;
}

/* ── pasted art ─────────────────────────────────────────── */

/** Clean up pasted text: code fences, tabs, trailing spaces, shared indentation */
export function cleanPastedText(text) {
  let rows = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((r) => !/^\s*```/.test(r))
    .map((r) => r.replace(/\t/g, "    ").replace(/\u00a0/g, " ").trimEnd());
  while (rows.length && !rows[0]) rows.shift();
  while (rows.length && !rows[rows.length - 1]) rows.pop();
  const indent = Math.min(...rows.filter(Boolean).map((r) => r.length - r.trimStart().length));
  if (Number.isFinite(indent) && indent > 0) rows = rows.map((r) => r.slice(indent));
  return rows.join("\n");
}

export function textToLines(text) {
  return text.split("\n").map((t) => ({ spans: [{ text: t, color: null }] }));
}

/** Problems with a piece of art, in plain words. `blocking` ones would break the page. */
export function checkArt(lines) {
  const grid = linesToGrid(lines);
  const problems = [];
  if (!grid.some((r) => r.some(Boolean))) return [{ blocking: true, message: "There's nothing here yet." }];

  const width = Math.max(...grid.map((r) => r.length));
  if (width > MAX_WIDTH) problems.push({ blocking: true, message: `It's ${width} characters wide. More than ${MAX_WIDTH} won't fit on a phone.` });
  if (grid.length > MAX_HEIGHT) problems.push({ blocking: true, message: `It's ${grid.length} rows tall. The limit is ${MAX_HEIGHT}.` });

  const bad = new Set();
  grid.forEach((r) => r.forEach((c) => c && !isSupportedChar(c.ch) && bad.add(c.ch)));
  if (bad.size) problems.push({ blocking: true, message: `The site's font can't draw: ${[...bad].join(" ")}` });

  // Outlines that disagree with the rule mean a square is missing or a row has slipped
  const isFilled = (y, x) => grid[y]?.[x]?.ch === FILL;
  const offRows = [];
  let blocks = 0;
  grid.forEach((row, y) => {
    let off = 0;
    row.forEach((c, x) => {
      if (c?.ch === FILL) blocks++;
      if (c && OUTLINE_CHARS.includes(c.ch) && outlineAt(isFilled, y, x)?.ch !== c.ch) off++;
    });
    if (off > 2) offRows.push(y + 1);
  });
  if (blocks > 20 && offRows.length) {
    problems.push({
      blocking: false,
      message: `${offRows.length === 1 ? `Row ${offRows[0]} doesn't` : `Rows ${offRows.join(", ")} don't`} line up with the block style.`,
      fix: "outlines",
    });
  }
  return problems;
}

export const BASE_LINES = textToLines(BASE_ART.join("\n"));
