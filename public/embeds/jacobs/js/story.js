// Scroll drives everything: text, year, latitude, camera and scene changes. Then the family tree.
{
  const steps = $$('.s').map(el => ({ el, box: $('.txt', el), s: el.dataset.s, y: +el.dataset.y, get yl() { return Lang.af() && el.dataset.ylaf || el.dataset.yl; }, get p() { return Lang.af() && el.dataset.paf || el.dataset.p; }, lat: +el.dataset.lat }));
  { let n = {}, prev; for (const a of steps) { if (a.s !== prev && n[a.s] === undefined) n[a.s] = 0; a.k = n[a.s]++; prev = a.s; } }
  const count = steps.reduce((m, a) => (m[a.s] = Math.max(m[a.s] || 0, a.k), m), {});
  let H = 1, W = 1, tops = [], hs = [], end = 0, pale = 1e9;
  const measure = () => { H = innerHeight; W = innerWidth; const y = scrollY; tops = steps.map(a => a.el.getBoundingClientRect().top + y); hs = steps.map(a => a.el.offsetHeight); end = $('#line').getBoundingClientRect().top + y; pale = $('#notes').getBoundingClientRect().top + y; };
  const root = document.body, yr = $('#yr'), pl = $('#pl'), lat = $('#lat'), latT = $('#lat span'), scrim = $('#scrim');
  let shownP = '', shownY = 0, cur = 0, frac = 0;

  function read() {
    const y = scrollY; let i = 0; while (i < steps.length - 1 && y >= tops[i + 1] - 1) i++;
    cur = i; frac = clamp((y - tops[i]) / hs[i]);
    for (let j = 0; j < steps.length; j++) {
      const a = steps[j]; if (Math.abs(j - i) > 1) { if (a.on !== 0) { a.box.style.opacity = 0; a.box.style.visibility = 'hidden'; a.on = 0; } continue; }
      const top = Math.max(tops[j] - y, 0), bot = Math.max(y + H - tops[j] - hs[j], 0), d = top > 0 ? top / H : -bot / H, o = 1 - smooth(.1, .46, Math.abs(d));
      a.box.style.opacity = o.toFixed(3); a.box.style.visibility = o < .01 ? 'hidden' : 'visible'; a.box.style.transform = CALM ? '' : `translate3d(0,${(-d * H * .74).toFixed(1)}px,0)`; a.on = 1;
    }
    const n = frac > .66 && i < steps.length - 1 ? i + 1 : i, A = steps[n]; if (A.p !== shownP) { pl.textContent = shownP = A.p; Sound.set(A.s); }
    const b = steps[Math.min(i + 1, steps.length - 1)], f = smooth(.4, .95, frac), Y = A.yl || Math.round(mix(steps[i].y, b.y, f)); if (Y !== shownY) yr.textContent = shownY = Y;
    const L = mix(steps[i].lat, b.lat, f); lat.style.top = ((52 - L) / (52 + 35.2) * 100).toFixed(2) + '%'; latT.textContent = Math.abs(L).toFixed(1) + '°' + (L >= 0 ? 'N' : 'S');
    root.classList.toggle('past', y > end - H * .35); root.classList.toggle('pale', y > pale - 40);
  }
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { measure(); read(); }); addEventListener('load', () => { measure(); read(); }); measure(); read();

  // chapters
  const toc = $('#toc'), menu = $('#menu'), show = v => { toc.hidden = !v; menu.setAttribute('aria-expanded', v); menu.textContent = Lang.t(v ? 'close' : 'menu'); };
  menu.onclick = () => show(toc.hidden); toc.onclick = e => { if (e.target.closest('a')) show(false); }; addEventListener('keydown', e => e.key === 'Escape' && show(false));
  const snd = $('#snd'); snd.onclick = () => { try { const v = Sound.toggle(steps[cur].s); snd.setAttribute('aria-pressed', v); snd.textContent = Lang.t(v ? 'snd1' : 'snd0'); } catch { snd.textContent = Lang.t('snd2'); } };

  // the picture
  const canvas = $('#gl');
  async function world() {
    const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = true;
    const cam = new T.PerspectiveCamera(40, 1, .02, 1400), sc = new T.Scene();
    const names = ['mark', 'nord', 'atl', 'valley', 'sa'], files = ['img/mark.png', 'geo/nord.png', 'geo/atl.png', 'geo/valley.png', 'geo/sa.png'], P = {};
    const [rv, ...px] = await Promise.all([fetch('geo/rivers.json').then(r => r.json()), ...files.map(pixels)]); names.forEach((n, i) => P[n] = px[i]); P.rivers = rv;
    const S = build(sc, P), lab = $('#labels'); window.STORY = { S, cam, R };
    // ink that closes over one place and opens on the next
    const ink = new T.Mesh(new T.PlaneGeometry(2, 2), mat({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uK: { value: 0 }, uC: { value: C('#081f22') }, uA: { value: 1 } }, vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 vU;uniform float uK,uA;uniform vec3 uC;void main(){vec2 p=vU*vec2(uA,1.);float n=fbm(p*3.2+4.)*.72+noise(p*19.)*.12+noise(p*60.)*.05;float a=smoothstep(n-.05,n+.05,uK*1.12-.06);float e=smoothstep(n-.16,n,uK*1.12-.06)-a;gl_FragColor=vec4(uC,max(a,e*.5));}` })); ink.frustumCulled = false; ink.renderOrder = 99; sc.add(ink);
    for (const n in S) { const s = S[n]; if (!s.lb) continue; s.lb = s.lb.map(([t, p, a, b, c]) => { const el = document.createElement('span'), em = document.createElement('em'); em.textContent = Lang.place(t); em.dataset.n = t; el.className = c || ''; el.append(em); lab.append(el); return { el, p, a, b }; }); }
    const E = { top: C('#000'), hor: C('#000'), sun: V(0, 1, 0), sunC: C('#fff'), amb: C('#fff'), fog: .01, cloud: 0, star: 0, sc: '0,0,0' };
    let live = null, px2 = 0, py2 = 0, mx = 0, my = 0, w0 = 0, h0 = 0, q = 1; const A = V(0, 0, 0), B = V(0, 0, 0), tmp = V(0, 0, 0);
    const size = () => { const w = innerWidth, h = canvas.clientHeight || innerHeight; if (w === w0 && Math.abs(h - h0) < 2) return; w0 = w; h0 = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, w < 760 ? 1.75 : 1.5) * q); R.setSize(w, h, false); cam.aspect = w / h; };
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / W - .5; my = e.clientY / H - .5; } });
    let dx = null; addEventListener('pointerdown', e => dx = e.clientX); addEventListener('pointermove', e => { if (dx !== null && steps[cur].s === 'gem') { S.gem.drag += (e.clientX - dx) * .011; dx = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => dx = null);
    let s0 = cur + frac, last = 0, slow = 0, t = 0;
    function frame(now) {
      requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
      if (scrollY > end + 40 || document.hidden) return;
      size(); t += CALM ? 0 : dt; U.uT.value = t;
      const target = cur + frac; s0 = CALM || Math.abs(target - s0) > 1.6 ? target : s0 + (target - s0) * (1 - Math.exp(-dt * 9));
      let i = clamp(Math.floor(s0), 0, steps.length - 1), f = s0 - i; const a = steps[i], b = steps[Math.min(i + 1, steps.length - 1)], cut = a.s !== b.s || b.k !== a.k + 1;
      let e = smooth(.2, 1, f), sN = a.s, k = a.k + e, kc = k; if (cut && i < steps.length - 1) { if (f > .62) { sN = b.s; k = b.k - 1 + smooth(.2, 1, f); kc = b.k + (f - 1) * .5; } else { k = a.k + f * .6; kc = k; } }
      const s = S[sN]; if (live !== s) { if (live) { live.g.visible = false; if (live.lb) for (const l of live.lb) l.el.style.opacity = 0; } live = s; s.g.visible = true; }
      // camera
      const tall = w0 <= 760, c = s.cam, n = c.length, k0 = clamp(Math.floor(kc), 0, n - 1), k1 = Math.min(k0 + 1, n - 1), kf = kc < 0 ? 0 : clamp(kc - k0), over = kc < 0 ? kc : k0 === n - 1 ? kc - k0 : 0;
      A.lerpVectors(c[k0].p, c[k1].p, kf); B.lerpVectors(c[k0].l, c[k1].l, kf); if (tall && s.tall) { tmp.subVectors(A, B); A.addScaledVector(tmp, mix(s.tall[Math.min(k0, s.tall.length - 1)], s.tall[Math.min(k1, s.tall.length - 1)], kf) - 1); } tmp.subVectors(A, B); const dist = tmp.length(); A.addScaledVector(tmp, over < 0 ? -over * .5 : -over * .13);
      px2 += (mx - px2) * .04; py2 += (my - py2) * .04; const right = tmp.set(A.z - B.z, 0, B.x - A.x).normalize(); A.addScaledVector(right, (px2 * .13 + (CALM ? 0 : Math.sin(t * .17) * .012)) * dist); A.y += (-py2 * .05 + (CALM ? 0 : Math.sin(t * .13) * .005)) * dist;
      cam.position.copy(A); cam.up.set(0, 1, 0); cam.lookAt(B); const fov = mix(c[k0].f, c[k1].f, kf); cam.fov = tall ? fov * 1.34 : fov; // leave the side with the words free
      const ox = tall ? 0 : w0 > 760 ? -.17 : 0, oy = tall ? .19 : 0; cam.setViewOffset(w0, h0, ox * w0, oy * h0, w0, h0); cam.updateMatrixWorld();
      // light
      for (const x of ['top', 'hor', 'sun', 'sunC', 'amb']) E[x].copy(s.e[x]); E.fog = s.e.fog; E.cloud = s.e.cloud; E.star = s.e.star; E.sc = s.e.sc; U.uSunC.value.copy(E.sunC);
      s.up(k, t, E, cam); if (sN !== 'storm') U.uSunC.value.copy(E.sunC); U.uTop.value.copy(E.top); U.uFog.value.copy(E.hor); U.uSun.value.copy(E.sun); U.uAmb.value.copy(E.amb); U.uFogD.value = E.fog; S._sky.material.uniforms.uCl.value = E.cloud; S._sky.material.uniforms.uStar.value = E.star; root.style.setProperty('--sc', E.sc);
      const pp = h0 * R.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)); s.g.traverse(o => { if (o.isPoints) o.material.uniforms.uPx.value = pp; });
      const iw = cut && i < steps.length - 1 ? 1 - Math.abs(f - .62) / .2 : 0; ink.material.uniforms.uK.value = clamp(iw * 1.25); ink.visible = iw > 0; ink.material.uniforms.uA.value = w0 / h0;
      if (s.lb) for (const l of s.lb) { const v = tmp.copy(l.p).project(cam), o = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 ? smooth(l.a - .3, l.a - .02, k) * (1 - smooth(l.b, l.b + .25, k)) * (1 - clamp(iw * 2)) : 0; l.el.style.opacity = o.toFixed(2); if (o > 0) l.el.style.transform = `translate(${((v.x * .5 + .5) * w0).toFixed(1)}px,${((-v.y * .5 + .5) * h0).toFixed(1)}px)`; }
      R.render(sc, cam);
      if (dt > .034) slow++; else slow = Math.max(0, slow - 2); if (slow > 45 && q > .55) { q *= .82; slow = 0; w0 = 0; }
    }
    requestAnimationFrame(frame); requestAnimationFrame(() => canvas.classList.add('on')); setTimeout(() => { try { R.compileAsync(sc, cam).catch(() => {}); } catch {} }, 600);
  }
  let cueK = 'cue'; const cue = $('.cue'), cueT = () => cue.textContent = Lang.t(cueK); cueT(); if (T) { cueK = 'load'; cueT(); const done = () => { cueK = 'cue'; cueT(); }; world().then(done).catch(e => { console.error(e); root.classList.add('nogl'); done(); }); } else root.classList.add('nogl');

  // ---- the line
  const EN = [
    ['Fremin Jacob', 'Vieille-Église', 'Married to Marguerite de Nyelle', 'He signed his son’s marriage contract with an inverted V. Daughters Marie and Jeanne were there too. Nothing earlier has been found.'],
    ['Pierre Jacob', 'about 1640 to 1693', 'Married to Suzanne de Vos, 1667', 'Ploughman of Offekerque. Sailed on the Schelde in 1688. First Jacobs in Africa. Genealogists number him “a”; every line below starts from him.'],
    ['Daniel Jacob', '1673 to about 1712', 'Married to Louise Cordier, 1702', 'Fourteen when he sailed. Farmed Leeuwen Tuin near today’s Wellington. His children are the first to be written down as Jacobs.', ['Sara Jacob', '1677 to about 1720', 'Ten years old on the ship. Married Daniel Terrier, then Jean du Buis. Her great-grandson was Coenraad de Buys, and her descendants include the community of Buysdorp in Limpopo.', 'to Buysdorp']],
    ['Daniel Jacobs', 'born 1706', 'Married to Maria Nortje', 'Born in Drakenstein, one of five children. His son Philip was at least his eleventh child.', ['Pieter Jacobs', '1703 to 1768', 'Daniel’s elder brother. From him, four generations on, comes Erasmus Stephanus Jacobs, who picked up the Eureka diamond.', 'to the diamond']],
    ['Philip Jacobs', 'baptised 1762', 'Married to Anna Catharina Swanepoel, 1789', 'Burgher of Graaff-Reinet, then the far edge of the colony.'],
    ['Daniel Jacobs', '1791 to 1876', 'Married to Catharina Fouché, 1815', 'Farmed at Beaufort West, left the colony as a Voortrekker, and died at eighty-five on Quaggafontein in the Boshof district.', ['Pieter Daniel Jacobs', 'died 1859', 'A cousin. Led sixty men to the laager at Ncome in December 1838. Later settled where Heidelberg now stands; a street there is named after the family.', 'to Heidelberg']],
    ['Daniel Jacobus Jacobs', 'born 1820', 'Married to Francina Carolina Jacobs', 'Voortrekker. Settled in the Winburg district. Three of his children were baptised on the same day in December 1845.'],
    ['Salomon Jacobus Jacobs', 'born 1845', 'Married to Martha Badenhorst, 1867', 'Stock farmer, later a Cape Rebel alongside his son. Martha’s Bible, with her birth and confirmation written in it, is what let Willie prove the line.'],
    ['Salomon Jacobus Jacobs', '1877 to 1953', 'Married to Martha Magrieta Willemse, 1909', 'Cape Rebel at twenty-four. Farmed at Modder River. He made the tin trunk that kept the family’s papers safe.', ['Martha Magrieta Willemse', '1887 to 1983', 'Held in Kimberley camp from June 1901 to October 1902. Outlived her husband by thirty years.', '']],
    ['Seven children', '1909 to 1932', 'Solomon, Hendrik, Johannes, Daniel, Jacobus, Willem, Johanna', 'From Solomon, the eldest, the line goes on to Germiston and to the people who can still tell it.']
  ];
  const AF = [
    ['Fremin Jacob', 'Vieille-Église', 'Getroud met Marguerite de Nyelle', 'Hy het sy seun se huwelikskontrak met ’n omgekeerde V geteken. Sy dogters Marie en Jeanne was ook daar. Niks ouer is nog gevind nie.'],
    ['Pierre Jacob', 'omstreeks 1640 tot 1693', 'Getroud met Suzanne de Vos, 1667', 'Ploeër van Offekerque. Het in 1688 met De Schelde gevaar. Die eerste Jacobs in Afrika. In die familieregister is hy “a”; elke lyn hieronder begin by hom.'],
    ['Daniel Jacob', '1673 tot omstreeks 1712', 'Getroud met Louise Cordier, 1702', 'Veertien toe hulle vertrek het. Het op Leeuwen Tuin naby die huidige Wellington geboer. Sy kinders is die eerstes wat as Jacobs opgeskryf word.', ['Sara Jacob', '1677 tot omstreeks 1720', 'Tien jaar oud op die skip. Trou met Daniel Terrier, en later met Jean du Buis. Haar agterkleinseun was Coenraad de Buys, en onder haar nasate tel die gemeenskap van Buysdorp in Limpopo.']],
    ['Daniel Jacobs', 'gebore 1706', 'Getroud met Maria Nortje', 'Gebore in Drakenstein, een van vyf kinders. Sy seun Philip was minstens sy elfde kind.', ['Pieter Jacobs', '1703 tot 1768', 'Daniel se ouer broer. Vier geslagte later kom Erasmus Stephanus Jacobs uit sy lyn, die seun wat die Eureka-diamant opgetel het.']],
    ['Philip Jacobs', 'gedoop 1762', 'Getroud met Anna Catharina Swanepoel, 1789', 'Burger van Graaff-Reinet, destyds die verste rand van die kolonie.'],
    ['Daniel Jacobs', '1791 tot 1876', 'Getroud met Catharina Fouché, 1815', 'Het by Beaufort-Wes geboer, die kolonie as Voortrekker verlaat, en op vyf-en-tagtig op Quaggafontein in die distrik Boshof gesterf.', ['Pieter Daniel Jacobs', 'oorlede 1859', '’n Neef. Het in Desember 1838 sestig man na die laer by Ncome gelei. Het later gaan woon waar Heidelberg vandag staan; ’n straat daar is na die familie genoem.']],
    ['Daniel Jacobus Jacobs', 'gebore 1820', 'Getroud met Francina Carolina Jacobs', 'Voortrekker. Het in die distrik Winburg gaan woon. Drie van sy kinders is op dieselfde dag in Desember 1845 gedoop.'],
    ['Salomon Jacobus Jacobs', 'gebore 1845', 'Getroud met Martha Badenhorst, 1867', 'Veeboer, en later saam met sy seun ’n Kaapse rebel. Martha se Bybel, met haar geboorte en belydenis daarin geskryf, het Willie gehelp om die lyn te bewys.'],
    ['Salomon Jacobus Jacobs', '1877 tot 1953', 'Getroud met Martha Magrieta Willemse, 1909', 'Kaapse rebel op vier-en-twintig. Het by Modderrivier geboer. Hy het self die trommeltjie gemaak wat die familie se papiere veilig gehou het.', ['Martha Magrieta Willemse', '1887 tot 1983', 'Van Junie 1901 tot Oktober 1902 in die Kimberley-kamp aangehou. Het haar man dertig jaar oorleef.']],
    ['Sewe kinders', '1909 tot 1932', 'Solomon, Hendrik, Johannes, Daniel, Jacobus, Willem, Johanna', 'Van Solomon, die oudste, loop die lyn verder na Germiston en na die mense wat dit nog kan vertel.']
  ];
  const tree = $('#tree'), who = $('#who'), btns = [];
  const open = (b, n, d, m, x) => { btns.forEach(q => q.setAttribute('aria-current', q === b)); who.replaceChildren(...[['h3', n], ['p', d, 'd'], ['p', m], ['p', x]].filter(a => a[1]).map(([t, v, c]) => { const e = document.createElement(t); e.textContent = v; if (c) e.className = c; return e; })); };
  const grow = () => { const was = Math.max(0, btns.findIndex(b => b.getAttribute('aria-current') === 'true')); btns.length = 0; $$('.row', tree).forEach(r => r.remove());
  (Lang.af() ? AF : EN).forEach(([n, d, m, x, br]) => {
    const r = document.createElement('div'); r.className = 'row'; const mk = (n, d, c, f) => { const b = document.createElement('button'), s = document.createElement('small'); b.className = c; b.append(n, s); s.textContent = d; b.onclick = f; btns.push(b); r.append(b); return b; };
    const b = mk(n, d, '', () => open(b, n, d, m, x)); if (br) { const c = mk(br[0], br[1], 'br', () => open(c, br[0], br[1], '', br[2])); } tree.append(r);
  }); btns[was].click(); }; grow();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); tree.prepend(svg);
  const draw = () => { const o = tree.getBoundingClientRect(), pt = b => { const q = b.getBoundingClientRect(); return [q.left - o.left + 9.5, q.top - o.top + q.height / 2]; }; let s = '', p = null; $$('.row', tree).forEach(r => { const [a, b] = $$('button', r), c = pt(a); if (p) s += `<path d="M${p[0]} ${p[1]}L${c[0]} ${c[1]}" stroke="#e0a63c" stroke-width="2.5"/>`; if (b) { const d = pt(b), y = p ? (p[1] + c[1]) / 2 : c[1]; const w = r === tree.lastChild ? c[1] : y; s += `<path d="M${c[0]} ${w}H${d[0] - 22}Q${d[0]} ${w} ${d[0]} ${d[1] - (w === c[1] ? 0 : 7)}" stroke="#f4f2ea" stroke-width="1.5" opacity=".6" fill="none"/>`; } p = c; }); svg.innerHTML = s; };
  const treeRO = new ResizeObserver(() => { draw(); measure(); read(); }); treeRO.observe(tree);

  Lang.on(() => { shownP = ''; shownY = 0; cueT(); show(!toc.hidden); snd.textContent = Lang.t(snd.getAttribute('aria-pressed') === 'true' ? 'snd1' : 'snd0'); for (const e of $$('#labels em')) e.textContent = Lang.place(e.dataset.n); grow(); draw(); measure(); read(); });
  if (Lang.af()) { menu.textContent = Lang.t('menu'); snd.textContent = Lang.t('snd0'); }
}
