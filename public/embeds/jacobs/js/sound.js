// Wind, sea, fire and night insects, made in the browser. Off until asked for.
const Sound = (() => {
  let ax, out, N = {}, on = false;
  const mixes = { mark: [.5, .16, 0, 0], nord: [.1, .22, 0, 0], sail: [.55, .3, 0, 0], storm: [1, .95, 0, 0], atl: [.3, .25, 0, 0], cape: [.42, .14, 0, 0], valley: [0, .16, 0, .35], sa: [0, .2, 0, 0], sb: [0, .22, 0, 0], trek: [0, .3, 0, .1], laager: [.05, .22, .15, .22], gem: [0, .16, 0, .15], veld: [0, .34, .75, 0], camp: [0, .34, 0, .28], water: [.12, .1, 0, .3], rand: [0, .26, 0, .12], vote: [0, .16, 0, .18] };
  function start() {
    ax = new (window.AudioContext || window.webkitAudioContext)(); out = ax.createGain(); out.gain.value = 0; out.connect(ax.destination);
    const len = ax.sampleRate * 6, b = ax.createBuffer(1, len, ax.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = (l + .03 * (Math.random() * 2 - 1)) / 1.03; d[i] = l * 3.2; } for (let i = 0; i < 4000; i++) d[i] = mix(d[len - 4000 + i], d[i], i / 4000);
    const src = (type, f, q) => { const s = ax.createBufferSource(), k = ax.createBiquadFilter(), g = ax.createGain(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(out); s.start(0, Math.random() * 5); return { g, k }; };
    const lfo = (p, f, a) => { const o = ax.createOscillator(), g = ax.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g); g.connect(p); o.start(); };
    N.sea = src('lowpass', 520, .4); lfo(N.sea.k.frequency, .11, 260); N.wind = src('bandpass', 380, 1.4); lfo(N.wind.k.frequency, .07, 170); lfo(N.wind.k.frequency, .19, 70);
    const f = ax.createBuffer(1, ax.sampleRate * 4, ax.sampleRate), e = f.getChannelData(0); for (let i = 0; i < 260; i++) { const p = Math.random() * (e.length - 900) | 0, a = Math.random() ** 3; for (let j = 0; j < 700; j++) e[p + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 90); }
    const fs = ax.createBufferSource(), fg = ax.createGain(); fs.buffer = f; fs.loop = true; fg.gain.value = 0; fs.connect(fg); fg.connect(out); fs.start(); N.fire = { g: fg };
    const cg = ax.createGain(); cg.gain.value = 0; cg.connect(out); for (const [h, r] of [[4150, 17], [4480, 21]]) { const o = ax.createOscillator(), g = ax.createGain(), m = ax.createOscillator(), mg = ax.createGain(); o.frequency.value = h; g.gain.value = .012; m.type = 'square'; m.frequency.value = r; mg.gain.value = .012; m.connect(mg); mg.connect(g.gain); o.connect(g); g.connect(cg); o.start(); m.start(); } N.bug = { g: cg };
  }
  const set = s => { if (!on) return; const m = mixes[s] || [0, 0, 0, 0], t = ax.currentTime; [N.sea, N.wind, N.fire, N.bug].forEach((n, i) => n.g.gain.setTargetAtTime(m[i] * [.8, .9, .5, .5][i], t, 1)); };
  return { set, toggle(s) { if (!ax) start(); on = !on; ax.resume(); out.gain.setTargetAtTime(on ? .7 : 0, ax.currentTime, .4); if (on) set(s); return on; } };
})();
