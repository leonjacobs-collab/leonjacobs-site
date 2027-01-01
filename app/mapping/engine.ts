import type { MapNode, SiteMap } from "@/lib/map";

/**
 * Draws the site map on a canvas using nothing but characters. Departure Mono is
 * drawn on a grid of 11 pixels, so type only comes in whole multiples of that:
 * things step up in size as they come closer, and their colour fades with distance.
 */

type Point = [number, number, number];
type Colour = [number, number, number];

const LEVELS = 16; // steps in each colour gradient
const AGES = 4; // gradients from ash (old) to ember (new)
const INK = AGES; // the gradient for tags, links and dust
const FONT = '"Departure Mono", monospace';
const FRAME = 1000 / 30; // thirty frames a second is plenty for a teletype
const TURN = Math.PI * 2;

const mix = (a: Colour, b: Colour, t: number) => a.map((x, i) => x + (b[i] - x) * t) as Colour;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 4;

interface Seen {
  x: number;
  y: number;
  z: number;
  /** Pixels for one unit at that distance */
  scale: number;
  /** 1 nearest, 0 furthest */
  near: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Word {
  text: string;
  k: number;
  box: Box;
}

export class AsciiMap {
  onSelect: (id: string | null) => void = () => {};
  onOpen: (id: string) => void = () => {};
  onTouch: () => void = () => {};

  private g: CanvasRenderingContext2D;
  private sheets = new Map<string, HTMLCanvasElement>();
  private ramps: Colour[][] = [];
  private ground = "#000";
  private near: Map<number, Set<number>> = new Map();
  private dust: { at: Point; ch: string }[] = [];
  private seen: Seen[] = [];
  private words: (Word | null)[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private reach = 10;

  private yaw = 0.5;
  private pitch = 0.22;
  private speed = { yaw: 0, pitch: 0 };
  private zoom = 1;
  private distance = 40;
  private target: Point = [0, 0, 0];
  private shift = { x: 0, y: 0 };
  private room = { right: 0, bottom: 0 };

  private chosen = -1;
  private hovered = -1;
  private section: string | null = null;
  private lit: Set<number> | null = null;
  private brightness: Float32Array;

  private born = 0;
  private last = 0;
  private request = 0;
  private dirty = true;
  private still: boolean;
  private stop = new AbortController();

  constructor(private canvas: HTMLCanvasElement, private map: SiteMap) {
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.brightness = new Float32Array(map.nodes.length).fill(1);
    this.reach = Math.max(6, ...map.nodes.map((n) => Math.hypot(n.at[0], n.at[1]))) * 0.92;
    map.nodes.forEach((_, i) => this.near.set(i, new Set([i])));
    for (const [a, b] of map.links) {
      this.near.get(a)!.add(b);
      this.near.get(b)!.add(a);
    }
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * TURN;
      const r = this.reach * (0.5 + 1.5 * Math.cbrt(rnd()));
      const s = Math.sqrt(1 - u * u);
      this.dust.push({ at: [Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], ch: "...··',+"[Math.floor(rnd() * 8)] });
    }
    this.listen();
    this.resize();
    document.fonts.load(`22px ${FONT}`).catch(() => {}).then(() => {
      if (this.stop.signal.aborted) return;
      this.recolour();
      this.born = this.last = performance.now();
      this.request = requestAnimationFrame(this.tick);
    });
  }

  destroy() {
    this.stop.abort();
    cancelAnimationFrame(this.request);
  }

  // ── What the page can ask for ─────────────────────────────

  /** Fly to a node, or with null back out to the whole map */
  select(id: string | null, tell = true) {
    this.chosen = id === null ? -1 : this.map.nodes.findIndex((n) => n.id === id);
    if (this.chosen >= 0) this.section = null;
    this.zoom = 1;
    this.light();
    if (tell) this.onSelect(this.chosen >= 0 ? id : null);
  }

  /** Light up one section's posts, or with null all of them */
  show(section: string | null) {
    this.section = section;
    if (section) this.chosen = -1;
    this.light();
  }

  /** Space taken by the panel, so what's chosen stays in view beside it */
  keepClear(right: number, bottom: number) {
    this.room = { right, bottom };
    this.dirty = true;
  }

  private light() {
    const centre = this.chosen >= 0 ? this.chosen : this.hovered;
    if (centre >= 0) this.lit = this.near.get(centre)!;
    else if (this.section) this.lit = new Set(this.map.nodes.flatMap((n, i) => (n.section === this.section ? [...this.near.get(i)!] : [])));
    else this.lit = null;
    this.dirty = true;
  }

  // ── Hands on the map ──────────────────────────────────────

  private listen() {
    const on = { signal: this.stop.signal };
    const c = this.canvas;
    const fingers = new Map<number, { x: number; y: number }>();
    let travelled = 0;
    let spread = 0;
    const spot = (e: PointerEvent | WheelEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const apart = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    c.addEventListener("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, spot(e));
      if (fingers.size === 1) travelled = 0;
      if (fingers.size === 2) spread = apart();
      this.speed = { yaw: 0, pitch: 0 };
    }, on);
    c.addEventListener("pointermove", (e) => {
      const now = spot(e);
      const was = fingers.get(e.pointerId);
      if (!was) return this.hover(e.pointerType === "mouse" ? this.pick(now.x, now.y) : -1);
      fingers.set(e.pointerId, now);
      if (fingers.size === 2) {
        const wide = apart();
        this.closer(spread / wide);
        spread = wide;
        travelled = 99;
        return;
      }
      const dx = now.x - was.x;
      const dy = now.y - was.y;
      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled < 6) return;
      const pace = 3.4 / Math.min(this.w, this.h * 1.4);
      this.speed = { yaw: dx * pace, pitch: dy * pace };
      this.turn(this.speed.yaw, this.speed.pitch);
      this.onTouch();
    }, on);
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      if (e.type === "pointerup" && travelled < 6 && fingers.size === 0) {
        const { x, y } = spot(e);
        const hit = this.pick(x, y);
        this.onTouch();
        // A second tap on the same world opens it
        if (hit >= 0 && hit === this.chosen && this.map.nodes[hit].kind === "post") this.onOpen(this.map.nodes[hit].id);
        else this.select(hit >= 0 ? this.map.nodes[hit].id : null);
      }
    };
    c.addEventListener("pointerup", up, on);
    c.addEventListener("pointercancel", up, on);
    c.addEventListener("pointerleave", () => this.hover(-1), on);
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.closer(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -120, 120) * (e.ctrlKey ? 0.008 : 0.0022)));
      this.onTouch();
    }, { ...on, passive: false });
    c.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
      if (step) this.turn(step[0], step[1]);
      else if (e.key === "+" || e.key === "=") this.closer(0.85);
      else if (e.key === "-") this.closer(1.18);
      else return;
      e.preventDefault();
      this.onTouch();
    }, on);

    new ResizeObserver(() => !this.stop.signal.aborted && this.resize()).observe(c);
    const theme = new MutationObserver(() => this.recolour());
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    this.stop.signal.addEventListener("abort", () => theme.disconnect());
  }

  private turn(yaw: number, pitch: number) {
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, -1.35, 1.35);
    this.dirty = true;
  }
  private closer(by: number) {
    this.zoom = clamp(this.zoom * by, 0.22, 1.7);
    this.dirty = true;
  }
  private hover(i: number) {
    if (i === this.hovered) return;
    this.hovered = i;
    this.canvas.style.cursor = i >= 0 ? "pointer" : "grab";
    if (this.chosen < 0) this.light();
    this.dirty = true;
  }

  /** The nearest thing under the pointer: a world, its name, or a tag */
  private pick(x: number, y: number): number {
    const px = x * this.dpr;
    const py = y * this.dpr;
    const slack = 6 * this.dpr;
    let best = -1;
    let depth = Infinity;
    this.map.nodes.forEach((node, i) => {
      const s = this.seen[i];
      if (!s || s.z < 0.6 || s.z > depth) return;
      const box = this.words[i]?.box;
      const onWord = box && px > box.x - slack && px < box.x + box.w + slack && py > box.y - slack && py < box.y + box.h + slack;
      const r = node.kind === "post" ? node.size * s.scale : 0;
      if (onWord || Math.hypot(px - s.x, py - s.y) < r + slack) {
        best = i;
        depth = s.z;
      }
    });
    return best;
  }

  // ── Type and colour ───────────────────────────────────────

  private resize() {
    this.dpr = Math.min(3, devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.dirty = true;
  }

  private recolour() {
    const css = getComputedStyle(document.documentElement);
    const read = (name: string): Colour => {
      const hex = css.getPropertyValue(name).trim().replace("#", "");
      return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour;
    };
    const ground = read("--bg");
    const dark = ground[0] < 128;
    const ramp = (...stops: Colour[]) =>
      Array.from({ length: LEVELS }, (_, i) => {
        const t = (i / (LEVELS - 1)) * (stops.length - 1);
        const a = Math.min(stops.length - 2, Math.floor(t));
        return mix(stops[a], stops[a + 1], t - a);
      });
    const faint = (c: Colour) => mix(ground, c, 0.16);
    const ember = ramp(faint(read("--accent-dim")), read("--accent-dim"), read("--accent"), dark ? [255, 214, 150] : [110, 44, 0]);
    const ash = ramp(faint(read("--fg-faint")), read("--fg-faint"), read("--fg-muted"), read("--fg"));
    this.ramps = Array.from({ length: AGES }, (_, i) => ash.map((c, l) => mix(c, ember[l], i / (AGES - 1))));
    this.ramps.push(ramp(mix(ground, read("--fg-faint"), 0.22), read("--fg-faint"), read("--fg-muted"), read("--fg")));
    this.ground = `rgb(${ground})`;
    this.sheets.clear();
    this.dirty = true;
  }

  /** Draw one character, `k` times 11 pixels tall, with its cell's corner at x, y */
  private put(ch: number, k: number, ramp: number, level: number, x: number, y: number) {
    const l = clamp(Math.round(level * (LEVELS - 1)), 0, LEVELS - 1);
    const key = `${k}/${ramp}/${l}`;
    let sheet = this.sheets.get(key);
    if (!sheet) {
      sheet = document.createElement("canvas");
      sheet.width = 7 * k * 96;
      sheet.height = 14 * k;
      const g = sheet.getContext("2d")!;
      g.font = `${11 * k}px ${FONT}`;
      g.textBaseline = "alphabetic";
      g.fillStyle = `rgb(${this.ramps[ramp][l].map(Math.round)})`;
      for (let i = 0; i < 96; i++) g.fillText(i === 95 ? "·" : String.fromCharCode(32 + i), i * 7 * k, 10 * k);
      this.sheets.set(key, sheet);
    }
    const i = ch > 126 || ch < 32 ? 95 : ch - 32;
    this.g.drawImage(sheet, i * 7 * k, 0, 7 * k, 14 * k, Math.round(x), Math.round(y), 7 * k, 14 * k);
  }

  // ── Each frame ────────────────────────────────────────────

  private tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick);
    if (now - this.last < FRAME - 2) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const moved = this.move(dt, now);
    if (moved || this.dirty || !this.still) {
      this.dirty = false;
      this.draw(now);
    }
  };

  private move(dt: number, now: number): boolean {
    const nodes = this.map.nodes;
    if (!this.still) {
      this.yaw += this.speed.yaw;
      this.pitch = clamp(this.pitch + this.speed.pitch, -1.35, 1.35);
      const slow = Math.exp(-dt * 4);
      this.speed.yaw *= slow;
      this.speed.pitch *= slow;
      if (this.hovered < 0) this.yaw += dt * (this.chosen >= 0 ? 0.035 : 0.07);
    }

    // Stand back far enough for the whole map, or for what's chosen and everything tied to it
    const focal = this.focal();
    const clear = { w: this.w - this.room.right, h: this.h - this.room.bottom };
    let goal: Point = [0, 0, 0];
    let reach = this.reach;
    if (this.chosen >= 0) {
      goal = nodes[this.chosen].at;
      reach = clamp(Math.max(...[...this.near.get(this.chosen)!].map((i) => Math.hypot(...nodes[i].at.map((x, k) => x - goal[k])))) + 0.4, 2.6, 5.5);
    }
    const fits = Math.min(clear.w * (this.chosen >= 0 ? 0.5 : this.w < 760 ? 0.85 : 0.6), clear.h * (this.chosen >= 0 ? 0.5 : 0.56));
    const away = Math.max(4, ((reach * focal) / fits + (this.chosen >= 0 ? reach * 0.2 : 0)) * this.zoom);
    const follow = this.still ? 1 : 1 - Math.exp(-dt * 3.4);
    const before = [this.distance, ...this.target, this.shift.x, this.shift.y];
    this.distance += (away - this.distance) * follow;
    this.target = this.target.map((x, k) => x + (goal[k] - x) * follow) as Point;
    this.shift.x += (-this.room.right / 2 - this.shift.x) * follow;
    this.shift.y += (-this.room.bottom / 2 - this.shift.y) * follow;

    let fading = false;
    for (let i = 0; i < nodes.length; i++) {
      const aim = !this.lit || this.lit.has(i) ? 1 : 0.2;
      const gap = aim - this.brightness[i];
      if (Math.abs(gap) > 0.004) fading = true;
      this.brightness[i] += gap * (this.still ? 1 : 1 - Math.exp(-dt * 8));
    }
    const after = [this.distance, ...this.target, this.shift.x, this.shift.y];
    return fading || now - this.born < 2200 || after.some((x, i) => Math.abs(x - before[i]) > 0.002);
  }

  private focal() {
    return 0.72 * Math.max(this.w, this.h * 0.8); // a wide lens, so near things loom
  }

  private see([x, y, z]: Point, grown: number): Seen {
    x = x * grown - this.target[0];
    y = y * grown - this.target[1];
    z = z * grown - this.target[2];
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x1 = x * cy + z * sy;
    const z1 = z * cy - x * sy;
    const y1 = y * cp - z1 * sp;
    const deep = this.distance - (z1 * cp + y * sp);
    const scale = (this.focal() / Math.max(0.3, deep)) * this.dpr;
    // Depth is judged against the whole map, so flying in keeps what's behind dim
    const near = clamp(1 - (deep - this.distance + this.reach * 0.72) / (this.reach * 1.6));
    return { x: (this.w / 2 + this.shift.x) * this.dpr + x1 * scale, y: (this.h / 2 + this.shift.y) * this.dpr + y1 * scale, z: deep, scale, near };
  }

  private draw(now: number) {
    const { g, map, dpr } = this;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const age = this.still ? 99 : (now - this.born) / 1000;
    const grown = 0.04 + 0.96 * ease(age / 2);
    const one = Math.max(1, Math.round(dpr)); // the smallest type
    g.imageSmoothingEnabled = false;
    g.fillStyle = this.ground;
    g.fillRect(0, 0, W, H);

    for (const { at, ch } of this.dust) {
      const s = this.see(at, grown);
      if (s.z < 1.5) continue;
      this.put(ch.charCodeAt(0), s.near > 0.85 ? one + 1 : one, INK, (0.04 + s.near * 0.3) * (this.lit ? 0.6 : 1), snap(s.x, 7 * one), snap(s.y, 11 * one));
    }

    this.seen = map.nodes.map((n) => this.see(n.at, grown));
    this.place(one);

    // Everything in order from back to front, links in short pieces so they pass behind and before
    const jobs: { z: number; run: () => void }[] = [];
    for (const [a, b] of map.links) this.link(a, b, one, now, jobs);
    map.nodes.forEach((node, i) => {
      const s = this.seen[i];
      if (s.z < 0.9) return;
      const fade = clamp((s.z - 0.9) / 1.2);
      jobs.push({ z: s.z, run: () => (node.kind === "post" ? this.world(node, i, s, fade, now) : this.tag(i, s, one)) });
    });
    jobs.sort((a, b) => b.z - a.z);
    for (const job of jobs) job.run();

    // Names go over everything, so they can always be read; so does the tag that's picked
    map.nodes.forEach((node, i) => {
      if (node.kind === "tag" && (i === this.chosen || i === this.hovered)) this.tag(i, this.seen[i], one);
      if (node.kind === "post" && this.words[i]) this.write(this.words[i]!, INK, this.brightness[i] * (i === this.chosen || i === this.hovered ? 1 : 0.35 + this.seen[i].near * 0.65));
    });
  }

  /** Decide which names fit, what matters most first */
  private place(one: number) {
    const taken: Box[] = [];
    const { nodes } = this.map;
    this.words = nodes.map(() => null);
    const weight = (i: number) => (i === this.hovered ? 30 : 0) + (i === this.chosen ? 20 : 0) + (this.lit?.has(i) ? 8 : 0) + (nodes[i].kind === "post" ? 2.2 : Math.min(2, nodes[i].size * 0.45)) + this.seen[i].near * 2;
    const order = nodes.map((_, i) => i).sort((a, b) => weight(b) - weight(a));
    // Worlds are in the way of names too, apart from their own
    const worlds = nodes.flatMap((n, i) => (n.kind === "post" ? [{ i, s: this.seen[i], r: n.size * this.seen[i].scale * 0.8 }] : []));
    for (const i of order) {
      const s = this.seen[i];
      const node = nodes[i];
      if (s.z < 1.2 || (this.chosen >= 0 && !this.lit!.has(i))) continue; // once you choose, only its own company is named
      const post = node.kind === "post";
      const close = s.scale / this.dpr;
      let k = Math.round((clamp(close * (post ? 0.36 : 0.27 + Math.min(4, node.size - 1) * 0.045), 11, 34) * this.dpr) / 11);
      k = Math.max(one, k);
      if (i === this.hovered || i === this.chosen) k = Math.max(k, Math.ceil((15 * this.dpr) / 11));
      const text = post ? short(node.label) : `#${node.label}`;
      const w = text.length * 7 * k;
      const h = 12 * k;
      const box = { x: s.x - w / 2, y: post ? s.y + node.size * s.scale + 3 * k : s.y - h / 2, w, h };
      const strong = i === this.hovered || i === this.chosen;
      const pad = 3 * one;
      const clash = taken.some((t) => box.x < t.x + t.w + pad && box.x + w + pad > t.x && box.y < t.y + t.h + pad && box.y + h + pad > t.y);
      const behind = worlds.some((o) => o.i !== i && o.s.z < s.z && Math.abs(o.s.x - clamp(o.s.x, box.x, box.x + w)) < o.r && Math.abs(o.s.y - clamp(o.s.y, box.y, box.y + h)) < o.r);
      if (!strong && (clash || behind)) continue;
      taken.push(box);
      this.words[i] = { text, k, box };
    }
  }

  private write({ text, k, box }: Word, ramp: number, level: number) {
    this.g.fillStyle = this.ground;
    this.g.fillRect(Math.round(box.x - 2 * k), Math.round(box.y), Math.round(box.w + 4 * k), Math.round(box.h));
    for (let c = 0; c < text.length; c++) if (text[c] !== " ") this.put(text.charCodeAt(c), k, ramp, level, box.x + c * 7 * k, box.y);
  }

  private inFront(i: number) {
    return this.chosen >= 0 && !this.lit!.has(i) && this.seen[i].z < this.seen[this.chosen].z + 1;
  }

  private tag(i: number, s: Seen, one: number) {
    const word = this.words[i];
    const strong = i === this.chosen || i === this.hovered;
    const level = (this.inFront(i) ? 0.3 : 1) * this.brightness[i] * (0.16 + s.near * 0.74) * (this.map.nodes[i].size > 1 ? 1 : 0.8);
    if (word) this.write(word, strong ? AGES - 1 : INK, strong ? 0.9 : level);
    else this.put(43, one, INK, level, s.x - 3.5 * one, s.y - 7 * one); // no room for the word: a plus marks the spot
  }

  /** A link, drawn with whichever character leans the right way */
  private link(a: number, b: number, one: number, now: number, jobs: { z: number; run: () => void }[]) {
    const p = this.seen[a];
    const q = this.seen[b];
    if (p.z < 1 || q.z < 1) return;
    const cw = 7 * one;
    const ch = 11 * one;
    const across = (q.x - p.x) / cw;
    const down = (q.y - p.y) / ch;
    const steps = Math.ceil(Math.max(Math.abs(across), Math.abs(down)));
    if (steps < 2 || steps > 900) return;
    const centre = this.chosen >= 0 ? this.chosen : this.hovered;
    const live = centre === a || centre === b;
    const bright = Math.min(this.brightness[a], this.brightness[b]);
    const flat = Math.abs(down) < Math.abs(across) * 0.42;
    const steep = Math.abs(across) < Math.abs(down) * 0.36;
    const lean = across * down > 0 ? 92 : 47; // \ or /
    const from = centre === b ? 1 : 0;
    // Links stop at the surface of a world instead of crossing its face
    const ends = [a, b].flatMap((i) => (this.map.nodes[i].kind === "post" ? [{ ...this.seen[i], r: this.map.nodes[i].size * this.seen[i].scale + 3 * one }] : []));
    const beat = ((now / 1000) * 9) % 14;
    const piece = (start: number, end: number) => {
      for (let i = start; i < end; i++) {
        const t = (i + 0.5) / steps;
        const x = p.x + (q.x - p.x) * t;
        const y = p.y + (q.y - p.y) * t;
        if (x < 0 || y < 0 || x > this.canvas.width || y > this.canvas.height) continue;
        if (ends.some((e) => (x - e.x) ** 2 + (y - e.y) ** 2 < e.r * e.r)) continue;
        const near = p.near + (q.near - p.near) * t;
        if (!live && near < 0.45 && i % 2) continue; // far links thin out to dots
        const gx = Math.floor(x / cw);
        const gy = Math.floor(y / ch);
        const part = y / ch - gy;
        const onward = flat || steep ? false : Math.floor((p.y + (q.y - p.y) * ((i + 1.5) / steps)) / ch) === gy;
        let c = flat || onward ? (part < 0.3 ? 39 : part < 0.72 ? 45 : 95) : steep ? (near < 0.45 && !live ? 58 : 124) : lean;
        if (!live && near < 0.3) c = 46;
        let level = bright * (0.07 + near * 0.4);
        if (live) {
          level = 0.34 + near * 0.3;
          const along = from ? steps - i : i;
          if (!this.still && Math.floor((((along - beat) % 14) + 14) % 14) === 0) {
            c = 111; // a small o, travelling outward
            level = 1;
          }
        }
        this.put(c, one, live ? AGES - 1 : INK, level, gx * cw, gy * ch - 2 * one);
      }
    };
    for (let i = 0; i < steps; i += 6) {
      const t = Math.min(1, (i + 3) / steps);
      jobs.push({ z: p.z + (q.z - p.z) * t, run: () => piece(i, Math.min(steps, i + 6)) });
    }
  }

  /** A post: a ball with its own words written round it, lit from the upper left */
  private world(node: MapNode, i: number, s: Seen, fade: number, now: number) {
    const r = node.size * s.scale;
    if (s.x + r < 0 || s.y + r < 0 || s.x - r > this.canvas.width || s.y - r > this.canvas.height) return;
    const { g } = this;
    const least = Math.max(1, Math.round(this.dpr));
    const k = Math.max(least, Math.round(r / 74));
    const cw = 7 * k;
    const ch = 11 * k;
    const strong = i === this.chosen || i === this.hovered;
    const ramp = strong ? AGES - 1 : Math.round((node.heat ?? 1) * (AGES - 1));
    let light = this.brightness[i] * (strong ? 1 : 0.34 + s.near * 0.66) * fade;
    // What stands between us and the chosen one turns to a ghost
    const ghost = this.inFront(i);
    if (ghost) {
      const c = this.seen[this.chosen];
      if (Math.hypot(c.x - s.x, c.y - s.y) < r + 0.9 * (this.map.nodes[this.chosen].kind === "post" ? this.map.nodes[this.chosen].size * c.scale : 0)) return;
      light *= 0.35;
    } else {
      g.fillStyle = this.ground;
      g.beginPath();
      g.arc(s.x, s.y, r + 2 * k, 0, TURN);
      g.fill();
    }

    const words = node.words!;
    const cols = Math.ceil(r / cw);
    let start = 0;
    const rows = Math.ceil(r / ch);
    const spin = this.still ? i : i * 1.7 + (now / 1000) * (strong ? 0.22 : 0.1) * (i % 2 ? 1 : -1);
    for (let row = -rows; row <= rows; row++) {
      // Lines stay level so they can be read; each is as long as the ball is round at that height
      const waist = Math.sqrt(Math.max(0, 1 - ((row * ch) / r) ** 2));
      const round = Math.max(1, Math.round((TURN * r * waist) / cw));
      start += round;
      for (let col = -cols; col <= cols; col++) {
        const x = (col * cw) / r;
        const y = (row * ch) / r;
        const flat = x * x + y * y;
        if (flat > 1.02) continue;
        const z = Math.sqrt(Math.max(0, 1 - flat));
        // Which letter is written on this spot of the turning ball
        const turn = (Math.atan2(x, z) - this.yaw + spin) / TURN;
        const place = Math.floor((((turn % 1) + 1) % 1) * round);
        let c = words.charCodeAt((start + place) % words.length);
        const lit = clamp(x * -0.52 + y * -0.56 + z * 0.64);
        let level = (0.12 + 1.02 * lit ** 1.1) * light;
        if (c === 32) {
          c = 183;
          level *= 0.6;
        }
        if (lit < 0.07) c = flat > 0.8 ? 58 : 46; // the night side keeps an outline
        this.put(c, k, ramp, level, s.x + (col - 0.5) * cw, s.y + (row - 0.5) * ch - 1.5 * k);
      }
    }
  }
}

const snap = (x: number, step: number) => Math.floor(x / step) * step;

/** Names stay short enough to hang under their world; the panel has the whole one */
function short(label: string): string {
  const plain = label.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
  if (plain.length <= 26) return plain;
  return `${plain.slice(0, 24).replace(/\s+\S*$/, "")}...`;
}
