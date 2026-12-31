// Every place in the story. A scene is: things to show, a sky, one camera key per step, labels, and an update.
function build(root, P) {
  const S = {}, sk = sky(); root.add(sk);
  const group = (...o) => { const g = new T.Group(); g.add(...o); g.visible = false; root.add(g); return g; };
  const env = (top, hor, sun, sunC, amb, fog, cloud, sc, star = 0) => ({ top: C(top), hor: C(hor), sun: V(...sun).normalize(), sunC: C(sunC), amb: C(amb), fog, cloud, star, sc });
  const K = (p, l, f = 38) => ({ p: V(...p), l: V(...l), f });

  // ================= the sea
  const water = sea(), boat = ship(), wm = water.material.uniforms;
  const mh = 30, mw = mh * 580 / 768, mark = new T.Mesh(new T.PlaneGeometry(mw, mh), mat({
    transparent: true, uniforms: { uMk: { value: P.mark.t }, uC: { value: C('#e0a63c') }, uOn: { value: 1 } },
    vertexShader: `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 vU;varying vec3 vW;uniform sampler2D uMk;uniform vec3 uC;uniform float uOn;void main(){vec2 u=vec2(vU.x,1.-vU.y);vec4 k=texture2D(uMk,u);if(k.g<.01)discard;
      vec3 c=mix(vec3(.60,.33,.07),uC*(.93+.2*k.r),smoothstep(.0,.22,k.b));
      gl_FragColor=vec4(mix(c,uFog,.04+.4*smoothstep(5.,0.,vW.y)),k.g*uOn);}`
  }));
  mark.position.set(0, 12.6, -30); wm.uMk.value = P.mark.t; wm.uMkP.value.set(0, -30, mw, mh * .92);
  const rainG = new T.BufferGeometry(); { const a = []; for (let i = 0; i < 1400; i++) { const x = (rnd() - .5) * 60, y = rnd() * 30, z = (rnd() - .5) * 60; a.push(x, y, z, x + .16, y + 1.1, z + .05); } rainG.setAttribute('position', new T.Float32BufferAttribute(a, 3)); }
  const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({ color: '#c9d8d2', transparent: true, opacity: .3 })); rain.frustumCulled = false;
  // Table Mountain from the bay: Devil's Peak left, Lion's Head right
  const tm = (() => {
    const g = new T.PlaneGeometry(150, 46, 220, 60); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = [];
    const pk = (x, a, h, w, q = 1.5) => h * Math.exp(-Math.pow(Math.abs(x - a) / w, q));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), n = Math.sin(x * 1.1 + Math.sin(z * .5) * 2) * .5 + Math.sin(x * 2.7 + z) * .25;
      const flat = 13.2 * smooth(-19, -15.5, x + n * .5) * smooth(17.5, 14.5, x + n * .5) + n * .12, r = Math.max(flat, pk(x, -26, 11.8, 7.2), pk(x, 30, 8.6, 5, 1.3), pk(x, 41, 4.6, 9, 2), 1.5 * smooth(-70, -40, x) * smooth(68, 45, x));
      const face = smooth(20, 3 + n * 1.3, z), talus = .44 * smooth(23, 2, z), h = r * Math.max(talus, smooth(8.5 + n, 5.2 + n, z)) * (z > -14 ? 1 : smooth(-23, -14, z)) + n * .18 * face; p.setY(i, h);
      const rock = smooth(.42, .56, h / Math.max(r, .1)), a = C('#5b7466').lerp(C('#8d8794'), rock); c.push(a.r, a.g, a.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const o = new T.Mesh(g, solid({ hatch: 1.6 })); o.position.set(0, -.4, -95); return o;
  })();
  const seaG = group(water, boat, mark, rain, tm);
  const sail = (t, amp, x, z, ry, sc = 1) => { const h = waveAt(x, z, t, amp), f = waveAt(x + 1.9 * Math.cos(ry), z - 1.9 * Math.sin(ry), t, amp), s = waveAt(x + .7 * Math.sin(ry), z + .7 * Math.cos(ry), t, amp); boat.position.set(x, h * .8 - .02, z); boat.rotation.set(clamp((h - s) * .7, -.4, .4) + .06, ry, clamp((f - h) * .45, -.35, .35), 'YXZ'); boat.scale.setScalar(sc); };
  const seaSet = (amp, deep, foam, o = {}) => { wm.uAmp.value = amp; wm.uDeep.value.set(deep); wm.uFoam.value = foam; wm.uMkOn.value = o.mark || 0; mark.visible = !!o.mark; rain.visible = !!o.rain; tm.visible = !!o.tm; };

  S.mark = { g: seaG, tall: [1.16, 1.25, 1.3], e: env('#0b3a40', '#a9c4ae', [.16, .1, -.95], '#c9a878', '#5b7f78', .0062, .7, '10,44,48'),
    cam: [K([0, 2.6, 27], [0, 8.6, -30], 42), K([-6, 1.7, 15], [1, 8.4, -30], 42), K([5, 2.4, 6], [-1, 11.5, -30], 44)],
    up(k, t) { seaSet(.26, '#0a3438', .1, { mark: 1 }); sail(t, .26, mix(-3.4, 3.2, clamp(k / 2.6)), -6 - k * 2, -.12, 1.25); } };
  S.sail = { g: seaG, tall: [1.12, 1.75], e: env('#2c6a80', '#e4d7b4', [.7, .28, -.6], '#ffe0a8', '#54757c', .0105, .8, '18,54,64'),
    cam: [K([5.4, 1.7, 7.6], [0, 1.25, 0], 36), K([-3.9, 1.0, 3.6], [.2, .95, 0], 38)],
    up(k, t) { seaSet(.36, '#0f4550', .35); sail(t, .36, 0, 0, -.25 - k * .12); } };
  S.storm = { g: seaG, tall: [1.12], e: env('#0d1a1d', '#4b5d5a', [-.3, .5, -.7], '#6d8078', '#33474a', .026, 1, '10,22,24'),
    cam: [K([6.6, 4.2, 9.2], [0, 1.3, 0], 40)],
    up(k, t) { seaSet(CALM ? .8 : 1.15, '#0a2323', 1, { rain: !CALM }); sail(t, 1.15, 0, 0, .5); rain.position.y = -((t * 26) % 12); const f = Math.max(0, Math.sin(t * .7) * Math.sin(t * 7.3) - .93) * 9; if (!CALM) U.uSunC.value.set('#6d8078').lerp(C('#e8fff6'), clamp(f)); } };
  S.cape = { g: seaG, e: env('#4f7f9c', '#f0cdb0', [-.75, .22, -.25], '#ffc890', '#62748a', .0052, .45, '34,58,76'),
    cam: [K([-3.5, 2.1, 13], [2, 6.2, -60], 40)],
    up(k, t) { seaSet(.2, '#174f5c', .15, { tm: 1 }); sail(t, .2, -1.2 + k * 2, -1, .55, 1.15); } };

  // ================= Calais to Zeeland
  const nll = (lo, la, y = .02) => V((lo - 3.1) * .627 * 4, y, -(la - 51.25) * 4);
  const nord = sheet(P.nord, 150, 110, (u, v, h) => { const p = nll(1.2 + u * 3.8, 52.05 - v * 1.6, 0); p.y = h * 1.2; return p; }, { lo: '#93a878', hi: '#c0bb8a', sea: '#1c5a60', sea2: '#3e8784', gain: 6, contour: 0, waves: 22, edge: .1, shade: .2 });
  const flee = route([[2.078, 50.927], [2.2, 51.0], [2.42, 51.03], [2.75, 51.12], [3.0, 51.23], [3.25, 51.31], [3.41, 51.365]].map(a => nll(...a, .03)), .012, '#e0a63c', { dash: 26 });
  const out = route([[3.45, 51.42], [3.2, 51.47], [2.8, 51.42], [2.3, 51.25], [1.75, 51.03], [1.25, 50.7]].map(a => nll(...a, .03)), .012, '#f4f2ea');
  S.nord = { tall: [1.2, 1.35, 1.3, 1.35, 1.8, 1.7], g: group(nord, flee, out), e: env('#0e3b40', '#1a5258', [-.4, .8, .3], '#fff2d8', '#6c8a84', .02, 0, '12,48,52'),
    cam: [K([-2.5, 2.7, 3.7], [-2.5, 0, 1.0], 36), K([-3.0, 1.35, 2.75], [-2.86, 0, 1.36], 36), K([-2.55, 1.15, 2.6], [-2.72, 0, 1.36], 36), K([-2.6, 3.4, 3.9], [-2.4, 0, .7], 38), K([-1.0, 4.3, 4.7], [-1.15, 0, .1], 38), K([-.3, 3.9, 3.4], [-.5, 0, -.35], 38)],
    lb: [['Vieille-Église', nll(2.078, 50.927), 0, 9, 'g'], ['Guînes', nll(1.87, 50.869), 0, 9, ''], ['Calais', nll(1.85, 50.958), 0, 9, ''], ['Offekerque', nll(2.02, 50.945), 1.6, 2.6, 'l'], ['Guemps', nll(1.99, 50.913), 1.6, 2.6, 'l'], ['Dunkirk', nll(2.377, 51.035), 2.9, 9, ''], ['Cadzand', nll(3.41, 51.368), 3.7, 9, 'g'], ['Groede', nll(3.51, 51.38), 3.7, 4.6, ''], ['Wielingen', nll(3.3, 51.45), 4.7, 9, 'l'], ['English Channel', nll(1.55, 51.08), 0, 3.4, 'n'], ['North Sea', nll(2.75, 51.55), 3.4, 9, 'n']],
    up(k) { flee.k(smooth(3.45, 4.5, k)); out.k(smooth(4.7, 5.9, k)); } };

  // ================= the Atlantic, on the globe
  const RR = 10, gll = (lo, la, r = 1.004) => { const a = (lo + 10) * Math.PI / 180, b = la * Math.PI / 180; return V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(RR * r); };
  const globe = sheet(P.atl, 170, 180, (u, v, h) => gll(-62 + u * 110, 64 - v * 114, 1 + h * .055), { lo: '#5f6f45', hi: '#c08a4c', sea: '#0c3f49', sea2: '#2b7a7b', waves: 15, contour: 14, gain: 1.1, edge: .09 });
  const trackP = [[3.3, 51.45], [-3, 49.6], [-9, 46.5], [-14, 38], [-18.5, 29], [-22, 20], [-23.6, 15.2], [-22.5, 8], [-24, 0], [-29, -9], [-32, -19], [-28, -29], [-17, -35], [-2, -36.5], [10, -35.2], [18.2, -33.85]];
  const track = route(trackP.map(a => gll(...a, 1.012)), .022, '#e0a63c', { n: 300 });
  S.atl = { tall: [1.12, 1.5], g: group(globe, track), e: env('#06191d', '#0b2a30', [-.45, .45, .75], '#fff0d2', '#6b8583', .0001, 0, '7,28,33', .8),
    cam: [K([-3.2, 7.2, 17.4], [-1.6, 3.0, 8], 38), K([1.6, -7.4, 18.4], [.6, -3.0, 8], 40)],
    lb: [['The Wielingen', gll(3.3, 51.45), -1, .7, ''], ['São Tiago', gll(-23.6, 15.1), -1, 9, 'l'], ['Cape of Good Hope', gll(18.4, -34), .3, 9, 'l'], ['Brazil', gll(-45, -10), .3, 9, 'n']],
    up(k) { track.k(mix(.46, 1, smooth(.1, 1.12, k)) * smooth(-.6, 0, k + .02)); } };

  // ================= Drakenstein
  const VS = 26, vh = (x, z) => { const b = at(P.valley, x / VS + .5, z / VS + .5, 2); return b * b * 1.7 * 1.25; };
  const vg = new T.PlaneGeometry(VS, VS, 250, 250); vg.rotateX(-Math.PI / 2); { const p = vg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, vh(p.getX(i), p.getZ(i))); }
  const vm = mat({ uniforms: { uM: { value: P.valley.t }, uFarm: { value: 0 }, uY0: { value: vh(0, 0) } },
    vertexShader: `varying vec3 vW;varying vec2 vU;void main(){vU=vec2(uv.x,1.-uv.y);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying vec2 vU;uniform sampler2D uM;uniform float uFarm,uY0;
      void main(){vec3 m=texture2D(uM,vU).rgb;vec2 q=vW.xz;float D=length(cameraPosition-vW);vec3 n=vec3(m.r*2.-1.,0.,m.g*2.-1.);n.y=sqrt(max(1.-dot(n.xz,n.xz),.02));
        float g=fbm(q*7.);float mt=smoothstep(.12,.5,vW.y);n=normalize(n+vec3(noise(q*24.)-.5,0.,noise(q*24.+7.)-.5)*mix(.3,.75,mt)+vec3(noise(q*9.+3.)-.5,0.,noise(q*9.+31.)-.5)*.7*mt);float st=1.-n.y,h=vW.y;
        vec3 fl=mix(vec3(.47,.47,.24),vec3(.66,.60,.32),g),fy=mix(vec3(.30,.36,.27),vec3(.42,.42,.31),g),rk=mix(vec3(.52,.47,.50),vec3(.70,.63,.60),noise(vec2(h*18.,q.x*2.)));
        vec3 c=mix(fl,fy,smoothstep(.12,.45,h+g*.2));c=mix(c,rk,smoothstep(.16,.42,st+h*.14+g*.1-.1));
        float rx=.55+.5*sin(-q.y*.8)+.02*q.y,rv=abs(q.x-rx);float rm=smoothstep(8.,6.,q.y);
        c=mix(c,vec3(.27,.34,.2),smoothstep(.13,.04,rv)*rm*.85);vec3 wt=mix(uTop,uFog,.6);c=mix(c,wt*1.3,smoothstep(.028,.018,rv)*rm);
        vec2 e=vec2(q.x+.02,q.y);vec2 b=vec2(.5,.26);vec2 a=abs(e)-b;float in1=step(max(a.x,a.y),0.);
        float fx=smoothstep(uFarm*1.1-.05,uFarm*1.1-.12,(e.x+.5));float plot=in1*fx*step(e.x,.44);
        float bed=step(.0,sin(e.x*19.)+.55);float row=line(e.y*44.,1.1);
        vec3 fc=mix(vec3(.42,.28,.17),vec3(.62,.60,.24),smoothstep(.2,.9,uFarm)*bed);c=mix(c,mix(fc,fc*.6,row),plot*.9);
        float d=max(dot(n,uSun),0.);float sh=1.-clamp(d*1.5,0.,1.);
        c*=uAmb*(.7+.5*n.y)+uSunC*d*1.15;
        c=mix(c,c*.5,line(h*22.+g*1.6,.7)*smoothstep(.1,.35,st)*(.25+.5*sh));c=mix(c,c*.6,line((q.x-q.y)*9.+g*2.,.6)*sh*.35*smoothstep(.05,.3,st));
        float ed=max(a.x,a.y);c=mix(c,vec3(.95,.73,.32),smoothstep(.009,.004,abs(ed))*(1.-smoothstep(9.,14.,D)));
        gl_FragColor=vec4(fogged(c,D),1.);}` });
  const land = new T.Mesh(vg, vm);
  const houseGeo = (w = '#efe9db', r = '#7a5b3a') => { const s = new T.Shape(); s.moveTo(-.5, 0); s.lineTo(-.5, .42); s.lineTo(0, 1.02); s.lineTo(.5, .42); s.lineTo(.5, 0); s.lineTo(-.5, 0); const e = new T.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false }); return merge([paint(e, w, M4(0, 0, -1.2)), paint(new T.BoxGeometry(.86, .09, 2.2), r, M4(-.29, .76, 0, 0, 0, .876)), paint(new T.BoxGeometry(.86, .09, 2.2), r, M4(.29, .76, 0, 0, 0, -.876)), paint(new T.BoxGeometry(.05, .4, .26), '#2f3b34', M4(.5, .2, 0)), paint(new T.BoxGeometry(.05, .17, .2), '#2b2722', M4(.5, .27, .66)), paint(new T.BoxGeometry(.05, .17, .2), '#2b2722', M4(.5, .27, -.66)), paint(new T.BoxGeometry(.2, .5, .22), w, M4(0, 1.05, 1.02))]); };
  const hut = new T.Mesh(houseGeo(), solid({ hatch: 5 })); hut.position.set(-.18, vh(-.18, -.05), -.05); hut.rotation.y = -.35; hut.scale.setScalar(.05);
  const barn = new T.Mesh(houseGeo('#cbb48f', '#6d5236'), hut.material); barn.position.set(-.33, vh(-.33, .02), .03); barn.rotation.y = 1.2; barn.scale.setScalar(.036);
  const bush = merge([paint(new T.IcosahedronGeometry(1, 1), '#5a6b3c', M4(0, .8, 0)), paint(new T.IcosahedronGeometry(.7, 1), '#6f7c43', M4(.5, 1.3, .2))]), bl = [];
  for (let i = 0; i < 620; i++) { const z = (rnd() - .5) * 11, x = i < 430 ? .55 + .5 * Math.sin(-z * .8) + .02 * z + (rnd() - .5) * .22 : (rnd() - .5) * 7; if (Math.abs(x + .02) < .52 && Math.abs(z) < .29 && x < .42) continue; if (vh(x, z) > .5) continue; const s = .018 + rnd() * .026; bl.push(M4(x, vh(x, z) - s * .3, z, 0, rnd() * 6, 0, s, s * (.8 + rnd() * .6), s)); }
  const bushes = many(bush, solid({ hatch: 2.2 }), bl), hearth = lights([V(-.155, vh(-.18, -.05) + .022, -.045)], '#ffb04a', .16);
  const dawn = env('#5d8aa0', '#f1d9b0', [.75, .34, .35], '#ffdca6', '#66757c', .062, .5, '38,52,46'), dusk = env('#2b2f58', '#c9828a', [-.85, .17, -.1], '#ff9a6a', '#59577d', .07, .7, '38,34,62');
  const plot = V(-.5, vh(-.5, .26), .26);
  S.valley = { g: group(land, hut, barn, bushes, hearth), e: dawn,
    cam: [K([2.2, 1.9, -7.4], [-.5, .85, 1.5], 42), K([1.0, .75, -4.2], [-1.0, .95, 1.0], 44), K([1.25, .62, 1.35], [-.1, .16, -.05], 38), K([.75, .4, 1.5], [-.9, .42, -.8], 40), K([1.4, .5, .9], [-.9, .35, -.3], 40), K([.35, .3, .62], [-.17, .14, -.05], 36), K([1.7, 1.2, 2.6], [-1.9, .62, -.8], 40)],
    lb: [['De Goede Hoop', plot, -1, 1.5, 'g l'], ['Simonsberg', V(-4.3, 1.72, .2), -1, .6, 'n'], ['Simonsberg', V(-4.3, 1.72, .2), 5.6, 9, 'n']],
    up(k, t, E) { const f = smooth(2.4, 3.5, k); mixEnv(E, dawn, dusk, smooth(2.55, 3.5, k) * (1 - .55 * smooth(5.4, 6, k))); vm.uniforms.uFarm.value = smooth(1.4, 3, k); const s = smooth(1.3, 1.9, k); hut.scale.setScalar(.05 * s + 1e-4); barn.scale.setScalar(.036 * smooth(2.6, 3.4, k) + 1e-4); hearth.material.uniforms.uK.value = f; } };

  // ================= southern Africa
  const sh = (lo, la) => { const u = (lo - 15.5) / 19, v = (-21.6 - la) / 14.4, l = smooth(.48, .56, at(P.sa, u, v, 2)); return l * (at(P.sa, u, v, 1) + (at(P.sa, u, v, 0) - .5) * .05) * 1.5; };
  const ll = (lo, la, dy = .05) => V((lo - 25) * .875, sh(lo, la) + dy, -(la + 28.8));
  const map = sheet(P.sa, 300, 260, (u, v, h) => V((15.5 + u * 19 - 25) * .875, h * 1.5, -(-21.6 - v * 14.4 + 28.8)), { rough: .05, lo: '#7d7a48', hi: '#c98f55', sea: '#123f4b', sea2: '#2f7f80', contour: 26, gain: 1.15, edge: .05 });
  const rv = []; for (const L of P.rivers) for (let i = 1; i < L.length; i++) { const a = ll(...L[i - 1], .018), b = ll(...L[i], .018); rv.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rv, 3)); const rivers = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#2c6f78', transparent: true, opacity: .85 }));
  const Q = { cape: [18.45, -33.9], gh: [18.96, -33.89], well: [19.0, -33.64], gr: [24.53, -32.25], bw: [22.58, -32.35], ora: [24.6, -30.2], win: [27.01, -28.52], bos: [25.24, -28.54], jac: [24.77, -29.13], hop: [24.08, -29.62], kim: [24.76, -28.74], vh: [24.84, -27.92], buys: [29.4, -23.07], lang: [23.6, -33.75] };
  const Lp = (...a) => a.map(q => ll(...q, .07));
  const r1 = route(Lp(Q.cape, Q.gh, Q.well), .022, '#f4f2ea'), r2 = route(Lp(Q.well, [20.5, -33.2], [22.4, -32.9], Q.gr), .026, '#f4f2ea'), r3 = route(Lp(Q.gr, [23.6, -32.1], Q.bw), .026, '#f4f2ea'), r4 = route(Lp(Q.bw, [23.4, -31.3], Q.ora, [25.6, -29.3], Q.win), .026, '#f4f2ea'), r5 = route(Lp(Q.win, [26, -28.4], Q.bos, Q.jac), .026, '#f4f2ea');
  const rb = route(Lp(Q.gh, [20.6, -33.9], Q.lang, [25.8, -33.3], [26.95, -32.6], [26.4, -31], [25.2, -29.6], [24.9, -27.6], [26.2, -25.4], [27.4, -23.6], Q.buys), .026, '#e0a63c');
  const saG = group(map, rivers, r1, r2, r3, r4, r5, rb), saE = env('#0c2f37', '#164650', [-.55, .62, -.4], '#fff0d0', '#74827c', .012, 0, '12,42,50');
  const pl = (n, q, a, b, c = '') => [n, ll(...q, .05), a, b, c];
  S.sa = { tall: [1.4, 1.42, 1.4, 1.4], g: saG, e: saE, cam: [K([-4.4, 4.3, 9.0], [-4.7, 0, 4.7], 38), K([-4.7, 3.2, 8.0], [-4.9, 0, 4.75], 38), K([.2, 11.2, 10.8], [-.2, 0, .2], 40), K([-1.9, 5.6, 9.0], [-2.1, 0, 3.4], 40)],
    lb: [pl('Goede Hoop', Q.gh, -1, 9, 'g'), pl('Table Bay', Q.cape, -1, 1.4, 'l'), pl('Langkloof', Q.lang, 1.7, 2.4, ''), pl('Buysdorp', Q.buys, 1.9, 2.4, 'g l'), pl('Leeuwen Tuin', Q.well, .8, 1.5, ''), pl('Graaff-Reinet', Q.gr, 2.8, 9, 'l'), pl('Beaufort West', Q.bw, 2.8, 9, 'l'), ['The Great Karoo', ll(21.3, -31.9), 2.8, 9, 'n']],
    up(k) { r1.k(1); rb.k(smooth(1.3, 2.1, k) * (1 - smooth(2.4, 2.8, k))); r2.k(smooth(2.5, 3, k)); r3.k(smooth(2.95, 3.3, k)); r4.k(0); r5.k(0); } };
  S.sb = { tall: [1.55], g: saG, e: saE, cam: [K([1.0, 4.6, 5.6], [.6, .3, .3], 40)],
    lb: [pl('Graaff-Reinet', Q.gr, -1, 9, ''), pl('Beaufort West', Q.bw, -1, 9, ''), pl('Winburg', Q.win, -1, 9, 'g'), pl('Hopetown', Q.hop, -1, 9, 'l'), pl('Boshof', Q.bos, -1, 9, 'l'), ['Orange River', ll(25.9, -30.55), -1, 9, 'n']],
    up(k) { r1.k(1); r2.k(1); r3.k(1); rb.k(0); r4.k(smooth(-.5, .12, k)); r5.k(smooth(.4, 1, k)); } };

  // ================= the trek
  const veldA = veld(2.6), wg = wagonGeo(), og = oxGeo(), wm2 = solid({ hatch: 14, side: T.DoubleSide }), om = solid({ hatch: 22 });
  const train = new T.Group(), path = i => { const x = 9 - i * 7.4; return [x, Math.sin(x * .11) * 1.4 - 2 + i * .1]; };
  for (let i = 0; i < 6; i++) {
    const [x, z] = path(i), [x2, z2] = path(i - .1), a = Math.atan2(-(z2 - z), x2 - x), u = new T.Group(), w = new T.Mesh(wg, wm2), L = [];
    for (let j = 0; j < 8; j++) for (const s of [-1, 1]) L.push(M4(1.5 + j * .56 + (rnd() - .5) * .06, 0, s * .15 + (rnd() - .5) * .04, 0, (rnd() - .5) * .16, 0, .86 + rnd() * .14));
    w.scale.setScalar(1.15); u.add(w, many(og, om, L), rod2(V(1.2, .3, 0), V(5.4, .33, 0))); u.position.set(x, landH(x, z, 2.6), z); u.rotation.y = a; train.add(u);
  }
  function rod2(a, b) { return new T.Mesh(rod(a, b, .012, .012, '#3a2a1c', 4), om); }
  const dust = mistOf(6, 34, '#ffcf96', .35, .6);
  S.trek = { g: group(veldA, train, dust), e: env('#7c3b3c', '#f3a257', [-.86, .15, -.36], '#ffb765', '#6d4448', .017, .9, '62,26,28'),
    cam: [K([5.6, 1.15, 3.4], [-2.4, 1.05, -3.2], 40), K([2.4, .95, 3.4], [3.3, 1.0, -2.5], 42)],
    up(k, t) { veldA.material.uniforms.uA.value.set('#a86f35'); veldA.material.uniforms.uB.value.set('#4d2a1c'); veldA.material.uniforms.uRiv.value = 0; train.position.x = -1 + k * 2.4; train.children.forEach((u, i) => { const [x, z] = path(i); u.position.y = landH(x + train.position.x, z, 2.6) + (CALM ? 0 : Math.sin(t * 3 + i * 2) * .012); }); } };

  function mistOf(n, w, col, a, y0) {
    const g = new T.Group(); for (let i = 0; i < n; i++) { const m = new T.Mesh(new T.PlaneGeometry(w * 3, w * 3), mat({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uC: { value: C(col) }, uA: { value: a }, uO: { value: i * 13.7 } }, vertexShader: `varying vec3 vW;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform vec3 uC;uniform float uA,uO;varying vec3 vW;varying vec2 vU;void main(){float n=fbm(vW.xz*.09+uO+vec2(uT*.03,uT*.008));float e=smoothstep(.5,.2,length(vU-.5));float D=length(cameraPosition-vW);gl_FragColor=vec4(uC,smoothstep(.36,.75,n)*uA*e*smoothstep(1.,9.,D));}` })); m.rotation.x = -Math.PI / 2; m.position.y = y0 + i * .38; m.renderOrder = 3 + i; g.add(m); } return g;
  }

  // ================= the laager at Ncome
  const veldB = veld(.7), ring = [], lamps = [], RD = 15, per = Math.PI * RD + 2 * RD;
  for (let i = 0; i < 64; i++) { let s = (i + .5) / 64 * per, x, z, a; if (s < Math.PI * RD) { const q = Math.PI + s / RD; x = Math.cos(q) * RD; z = Math.sin(q) * RD + 9; a = -(q + Math.PI / 2); } else { x = RD - (s - Math.PI * RD); z = 9 + 2.6; a = 0; } const y = landH(x, z, .7); ring.push(M4(x, y, z, 0, a + (rnd() - .5) * .12, 0, 1.02)); if (i % 1 == 0) lamps.push(V(x, y + 1.35, z)); }
  const laager = many(wg, wm2, ring), lamp = lights(lamps, '#ffb84d', 1.5), fires = lights([V(-4, .25, 4), V(5, .25, 2), V(0, .25, 7), V(-7, .25, 8), V(8, .25, 7)], '#ff8a3a', 3.2);
  const dead = (() => {
    const p = [], r = []; let n = 0; while (n < 3000) { const a = rnd() * 6.283, q = 19 + Math.pow(rnd(), .75) * 48, x = Math.cos(a) * q, z = Math.sin(a) * q * .9 + 4, d = noiseJ(x * .07, z * .07); if (rnd() > .25 + d) continue; if (Math.abs(z - 20) < 3 && rnd() > .3) continue; p.push(x, landH(x, z, .7), z); r.push(rnd()); n++; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('r', new T.Float32BufferAttribute(r, 1));
    const m = mat({ transparent: true, depthWrite: false, uniforms: { uSh: { value: 0 }, uLi: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute float r;uniform float uSh,uLi,uPx,uT;varying float vR,vS,vL,vD;void main(){vR=r;vS=smoothstep(r*.6,r*.6+.4,uSh)*(1.-smoothstep(r*.6,r*.6+.35,uLi));vL=smoothstep(r*.7,r*.7+.3,uLi);vec3 p=position;p.y+=mix(.42,.22,vL);p.xz*=mix(1.12,1.,uSh);vec4 v=modelViewMatrix*vec4(p,1.);vD=-v.z;gl_PointSize=clamp(mix(.62,1.05,vL)*uPx/max(-v.z,.1),1.8,70.);gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float vR,vS,vL,vD;void main(){vec2 q=(gl_PointCoord-.5)*2.;float f=exp(-pow(vD*uFogD*.8,1.5));float e=length(q*vec2(1.9,1.05));float s=smoothstep(1.,.86,e);vec3 h=vR>.5?vec3(.78,.73,.64):vec3(.16,.13,.12);h=mix(h,vec3(.5,.35,.24),step(.75,vR));h=mix(h,h*.45+.1,smoothstep(.1,.04,abs(q.x))*.9);
        float d=length(q);float g=pow(max(1.-d,0.),2.4)+smoothstep(.2,.08,d)*.9;g*=.82+.18*sin(uT*(1.+vR)+vR*50.);
        vec3 c=mix(mix(uFog,h*(uAmb+uSunC*.4),f),vec3(.97,.95,.86),vL);float a=s*vS*(.25+.75*f)+g*vL*min(1.,f+.25);if(a<.01)discard;gl_FragColor=vec4(c,a);}` });
    const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
  })();
  function noiseJ(x, y) { return .5 + .5 * Math.sin(x * 2.1 + Math.sin(y * 1.7) * 1.4) * Math.cos(y * 1.9 + x * .6); }
  const fogB = mistOf(5, 60, '#a9b9bd', .5, .5), pre = env('#22333f', '#6d8189', [.75, .1, -.55], '#7f8f8f', '#46565f', .024, .4, '22,34,42'), post = env('#1a2a3a', '#5c6f7a', [.75, .16, -.55], '#c9b79a', '#4a5a66', .012, .5, '18,30,40');
  S.laager = { g: group(veldB, laager, lamp, fires, dead, fogB), e: pre,
    cam: [K([20, 6.5, 32], [0, .8, 4], 38), K([1.5, 1.9, 1.6], [-5.5, 1.35, -14], 44), K([0, 17, 47], [0, 0, -2], 44)],
    up(k, t, E) { const u = veldB.material.uniforms; u.uA.value.set('#6f7a5a'); u.uB.value.set('#38443a'); u.uRiv.value = 1; mixEnv(E, pre, post, smooth(1.3, 2, k)); dead.material.uniforms.uSh.value = smooth(.35, 1, k); dead.material.uniforms.uLi.value = smooth(1.35, 2.1, k); fogB.visible = k < 1.9; fogB.children.forEach(m => m.material.uniforms.uA.value = mix(.5, .26, smooth(.3, .9, k)) * (1 - smooth(1.2, 1.9, k))); } };

  // ================= the diamond
  const veldC = veld(2.2), stone = gem(); stone.position.set(0, 3.1, 0);
  S.gem = { g: group(veldC, stone), e: env('#3a1a22', '#b0562f', [.6, .13, -.75], '#ffb36b', '#4e2a28', .02, .8, '48,18,20'),
    cam: [K([0, 2.7, 9.4], [0, 3.0, 0], 38), K([-.8, 2.5, 8.2], [0, 3.05, 0], 38), K([.8, 2.8, 10.2], [0, 3.1, 0], 38), K([0, 2.7, 8.8], [0, 3.05, 0], 38)],
    drag: 0, up(k, t, E, cam) { const u = veldC.material.uniforms; u.uA.value.set('#a04a28'); u.uB.value.set('#4a1c14'); u.uRiv.value = 0; u.uLin.value = .5; stone.quaternion.copy(cam.quaternion); stone.scale.setScalar(4.3); const c = smooth(1.5, 2.7, k); stone.set(c, .42 + .22 * c + Math.sin(t * .3) * .05, (CALM ? .4 : t * .16) + this.drag + k * .8); } };

  // ================= war: a farm on fire
  const veldD = veld(2), fh = new T.Mesh(houseGeo('#b9ab96', '#2a211c'), solid({ hatch: 4, glow: .02 })); fh.position.set(-1.5, landH(-1.5, -4, 2), -4); fh.scale.setScalar(1.5); fh.rotation.y = -.75;
  const flame = (w, h, x, y, z, s) => { const o = new T.Mesh(new T.PlaneGeometry(w, h, 1, 1), mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uO: { value: s } }, vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 vU;uniform float uO;void main(){vec2 p=vec2(vU.x*3.4+uO,vU.y*2.1-uT*1.5);float n=fbm(p)+.45*fbm(p*2.6);float e=1.-abs(vU.x-.5)*2.;float a=smoothstep(.0,.55,n*1.15*e+.22-vU.y*.92)*smoothstep(0.,.12,e);vec3 c=mix(vec3(.85,.16,.03),vec3(1.,.72,.28),smoothstep(.35,.95,a*(1.2-vU.y)));gl_FragColor=vec4(c*a*.8,a);}` })); o.position.set(x, y, z); o.renderOrder = 6; return o; };
  const y0 = landH(-1.5, -4, 2), fl = [flame(4.6, 3.2, -1.3, y0 + 2.3, -3.6, 0), flame(3.0, 2.2, -2.4, y0 + 1.9, -3.2, 5), flame(2.4, 2.6, -.4, y0 + 2.0, -4.2, 9)];
  const smoke = new T.Mesh(new T.PlaneGeometry(26, 26), mat({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 vU;void main(){float lean=vU.x-.32-vU.y*.42;float w=.05+vU.y*.3;float n=fbm(vec2(vU.x*7.-uT*.12,vU.y*6.-uT*.4))*1.2;float a=smoothstep(w,0.,abs(lean+(n-.55)*.16))*smoothstep(.0,.06,vU.y)*smoothstep(1.,.45,vU.y)*n;vec3 c=mix(vec3(.75,.28,.08),vec3(.10,.09,.12),smoothstep(0.,.22,vU.y));gl_FragColor=vec4(c,a*.95);}` })); smoke.position.set(3.2, y0 + 14.2, -5.5); smoke.renderOrder = 5;
  const far = []; for (let i = 0; i < 26; i++) { const a = -2.5 + rnd() * 1.9, r = 70 + rnd() * 60, c = Math.cos(a) * r, d = Math.sin(a) * r; far.push(V(c, landH(c, d, 2) + 1, d)); } const farF = lights(far, '#ff7a2e', 5);
  S.veld = { g: group(veldD, fh, smoke, ...fl, farF), e: env('#0d1320', '#3b2a30', [-.5, .3, -.8], '#4c4552', '#343a4c', .011, .6, '18,18,30', .7),
    cam: [K([9, 2.6, 26], [-1, 3.6, -8], 40), K([4.4, 1.9, 8.6], [-1.2, 2.0, -4], 42)],
    up(k, t, E, cam) { const u = veldD.material.uniforms; u.uA.value.set('#6d5233'); u.uB.value.set('#2a2019'); u.uRiv.value = 0; for (const f of fl) f.rotation.y = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z); smoke.rotation.y = fl[0].rotation.y; const j = CALM ? 1 : .85 + .15 * Math.sin(t * 9) * Math.sin(t * 5.3); fh.material.uniforms.uGlow.value = .12 * j; } };

  // ================= the camp
  const veldE = veld(.5), tl = [], tg = tentGeo(), TX = 2.6, TZ = 0;
  for (let i = -17; i <= 17; i++) for (let j = -26; j <= 7; j++) { if (i == 0) continue; const x = i * 1.75 + Math.sign(i) * .85 + (rnd() - .5) * .16, z = j * 1.9 + (rnd() - .5) * .16; if (i == 1 && j == 0) continue; tl.push(M4(x, landH(x, z, .5), z, 0, (i > 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - .5) * .3, 0, .95 + rnd() * .1)); }
  const tents = many(tg, solid({ hatch: 11, side: T.DoubleSide }), tl), warm = tg.clone(), lit = new T.Mesh(warm, solid({ hatch: 11, side: T.DoubleSide, glow: .62 })); { const c = warm.attributes.color.clone(); for (let i = 0; i < c.count; i++) if (c.getX(i) > .5) c.setXYZ(i, 1, .74, .38); warm.setAttribute('color', c); } lit.position.set(TX, landH(TX, TZ, .5), TZ); lit.rotation.y = -Math.PI / 2; lit.material.uniforms.uGlow.value = .5;
  const glow = lights([V(TX, .45, TZ)], '#ffb650', 3.4), wire = [], posts = []; for (let i = -26; i <= 26; i++) { posts.push(M4(i * 1.6, .55, 17, 0, 0, (rnd() - .5) * .12)); for (let h = 0; h < 5; h++) wire.push(i * 1.6, .2 + h * .22, 17, (i + 1) * 1.6, .2 + h * .22 + (rnd() - .5) * .04, 17); }
  const wg2 = new T.BufferGeometry(); wg2.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); const pg = paint(new T.CylinderGeometry(.035, .045, 1.2, 5), '#3b352f');
  const moon = env('#101b35', '#46587a', [-.42, .42, -.75], '#b9c9e6', '#3c4a6b', .015, .5, '14,22,42', 1), mdawn = env('#2f4668', '#c4a7a0', [.8, .14, -.6], '#ffcfa6', '#59658a', .014, .7, '30,40,64', 0);
  S.camp = { g: group(veldE, tents, lit, glow, many(pg, solid({ hatch: 3 }), posts), new T.LineSegments(wg2, new T.LineBasicMaterial({ color: '#0d1220' }))), e: moon,
    cam: [K([.4, 1.25, 20.5], [.8, 1.0, 0], 40), K([-.55, .95, 3.6], [2.1, .62, -.4], 42), K([0, 13, 20], [0, 0, -12], 42), K([-9, 2.2, 21.5], [2, 1.6, -4], 40)],
    up(k, t, E) { const u = veldE.material.uniforms; u.uA.value.set('#b09a78'); u.uB.value.set('#6d5d4c'); u.uRiv.value = 0; u.uGrass.value = .2; u.uLin.value = .22; mixEnv(E, moon, mdawn, smooth(2.3, 3, k)); const j = 1 - smooth(2.4, 2.9, k); lit.material.uniforms.uGlow.value = (.7 + (CALM ? 0 : .05 * Math.sin(t * 6))) * j; glow.material.uniforms.uK.value = j; } };

  // ================= Vaalharts
  const field = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), mat({ uniforms: { uGr: { value: 0 } }, vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;uniform float uGr;void main(){vec2 q=vW.xz;float D=length(cameraPosition-vW);vec2 P=vec2(16.,26.);vec2 c0=q/P+vec2(.5,.35);vec2 id=floor(c0),f=(fract(c0)-.5)*P;float h=hash(id+3.);
      float g=smoothstep(length(q)*.012-.12,length(q)*.012+.12,uGr*1.3-.05);
      vec3 dry=mix(vec3(.60,.33,.20),vec3(.74,.47,.29),fbm(q*.4));vec3 cr=h<.35?vec3(.35,.52,.22):h<.7?vec3(.52,.60,.24):vec3(.24,.43,.24);cr*=.85+.3*noise(q*3.);
      float rw=h<.5?f.x*3.2:f.y*3.2;vec3 fld=mix(cr,vec3(.33,.2,.13),line(rw,1.3)*.65);vec3 c=mix(dry,fld,g);c=mix(c,c*.7,line(q.x*1.2+fbm(q)*3.,.6)*.3*(1.-g));
      float ed=min(P.x*.5-abs(f.x),P.y*.5-abs(f.y));c=mix(c,vec3(.55,.38,.25),smoothstep(.75,.6,ed)*g);
      float cn=min(abs(abs(f.x)-P.x*.5),1e3);float big=abs(q.x+8.);float can=max(smoothstep(.34,.28,cn),smoothstep(1.05,.95,big))*g;
      c*=uAmb*1.05+uSunC*max(uSun.y,0.)*2.4+uSunC*.18;
      vec3 v=normalize(vW-cameraPosition);vec3 r=reflect(v,normalize(vec3((noise(q*5.+uT)-.5)*.06,1.,(noise(q*5.-uT)-.5)*.06)));r.y=abs(r.y);c=mix(c,skyc(r)*1.02,can);
      gl_FragColor=vec4(fogged(c,D),1.);}` }));
  const pop = (() => { const g = new T.SphereGeometry(1, 26, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), n = 1 + .13 * Math.sin(a * 5 + y * 7) + .1 * Math.sin(a * 9 - y * 15) + .07 * Math.sin(a * 3 + y * 27), w = .62 * (1 - .28 * y); p.setXYZ(i, x * w * n, 2.95 + y * 2.45 + .1 * Math.sin(a * 7) * (1 - y * y), z * w * n); }
    g.computeVertexNormals(); return merge([rod(V(0, 0, 0), V(0, .9, 0), .075, .055, '#5b4632'), paint(g, '#66803c')]); })();
  const lone = new T.Mesh(warm, lit.material.clone()); lone.position.set(1.8, 0, -15); lone.userData.s = 1.9; lone.rotation.y = -.5; lone.material.uniforms.uGlow.value = .3;
  const trees = Array.from({ length: 7 }, (_, i) => { const o = new T.Mesh(pop, solid({ hatch: 7, glow: .16 })); o.position.set(-5.2 + i * 1.75, 0, -7 - (i % 2) * .5); o.userData.s = .72 + ((i * 37) % 10) / 34; return o; });
  const arch = new T.Shape(); arch.moveTo(-.52, 0); arch.lineTo(-.52, 1.02); arch.quadraticCurveTo(-.5, 1.6, 0, 1.98); arch.quadraticCurveTo(.5, 1.6, .52, 1.02); arch.lineTo(.52, 0); arch.lineTo(-.52, 0);
  const grave = new T.Mesh(merge([paint(new T.ExtrudeGeometry(arch, { depth: .2, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 16 }), '#5d646c', M4(0, .16, 0)), paint(new T.BoxGeometry(1.36, .2, .62), '#a59c8e', M4(0, .1, .1))]), solid({ hatch: 5, glow: .22 })); grave.position.set(1.1, 0, 5.2); grave.rotation.y = -.28;
  const mk2 = new T.Mesh(new T.PlaneGeometry(.75, .99), mark.material.clone()); mk2.material.uniforms.uMk.value = P.mark.t; mk2.position.set(0, 1.24, .238); grave.add(mk2);
  const w0 = env('#4c6f8c', '#f2c3a2', [.62, .13, -.77], '#ffc48f', '#7b7f8e', .012, .7, '42,52,62'), w1 = env('#2a4a66', '#f0b98c', [.3, .1, -.95], '#ffb87a', '#6d7488', .010, .8, '32,44,58');
  S.water = { g: group(field, ...trees, grave, lone), e: w0,
    cam: [K([.6, 1.7, 7.6], [0, 2.6, -8], 42), K([1.5, 1.5, 5.4], [.2, 2.5, -8], 44), K([3, 9.5, 21], [-4, 0, -14], 42), K([.1, 1.25, 9.4], [1.05, 1.35, 5.2], 36), K([-1.5, 3.4, 15], [0, 6.5, -20], 46)],
    up(k, t, E) { mixEnv(E, w0, w1, smooth(2.2, 3.4, k)); field.material.uniforms.uGr.value = smooth(1.2, 2.1, k); trees.forEach((o, i) => { o.scale.setScalar(o.userData.s * smooth(.25 + i * .09, .75 + i * .09, k) + 1e-4); o.rotation.z = CALM ? 0 : Math.sin(t * .8 + i) * .012; }); lone.scale.setScalar(2.9 * (1 - smooth(.12, .4, k)) + 1e-4); const g = smooth(2.2, 2.7, k); grave.visible = g > .01; mk2.material.uniforms.uOn.value = smooth(2.85, 3.15, k) * .9; } };

  // ================= Germiston: mine dumps, headgear, railway, the last light
  const veldF = veld(.6), steel = solid({ hatch: 6 }), hgear = (() => {
    const p = [], c = '#3a3338', L = (a, b, r = .07) => p.push(rod(V(...a), V(...b), r, r, c, 5));
    for (const x of [-1, 1]) for (const z of [-1, 1]) L([x * .75, 0, z * .7], [x * .32, 6.2, z * .32], .085);
    for (let i = 0; i < 5; i++) { const y = i * 1.24, f = y / 6.2, g = (y + 1.24) / 6.2, w = t => mix(.75, .32, t), d = t => mix(.7, .32, t); for (const s of [-1, 1]) { L([-w(f), y, s * d(f)], [w(g), y + 1.24, s * d(g)], .035); L([w(f), y, s * d(f)], [-w(g), y + 1.24, s * d(g)], .035); L([-w(g), y + 1.24, s * d(g)], [w(g), y + 1.24, s * d(g)], .04); L([s * w(g), y + 1.24, -d(g)], [s * w(g), y + 1.24, d(g)], .04); } }
    for (const z of [-1, 1]) { L([4.1, 0, z * .95], [.32, 6.1, z * .34], .1); L([2.2, 3.05, -.65], [2.2, 3.05, .65], .05); p.push(paint(new T.TorusGeometry(.72, .06, 6, 28), c, M4(0, 6.75, z * .22))); for (let k = 0; k < 4; k++) p.push(paint(new T.BoxGeometry(1.4, .035, .035), c, M4(0, 6.75, z * .22, 0, 0, k * Math.PI / 4))); }
    p.push(paint(new T.BoxGeometry(1.1, .1, 1.1), c, M4(0, 6.2, 0)), paint(new T.BoxGeometry(2.4, 1.5, 1.7), '#5b4a48', M4(5.6, .75, 0)), paint(new T.BoxGeometry(2.6, .14, 1.9), '#3a3035', M4(5.6, 1.55, 0)), rod(V(6.4, 1.4, -.5), V(6.4, 4.4, -.5), .2, .14, '#6b4a42', 10)); return merge(p);
  })();
  const dumpGeo = (() => { const g = new T.CylinderGeometry(.74, 1, 1, 90, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), n = 1 + (.035 * Math.sin(a * 19) + .03 * Math.sin(a * 31 + 2) + .05 * Math.sin(a * 5 + 1)) * (.55 - y); if (r > .02) { p.setX(i, x * n); p.setZ(i, z * n); } if (y > .49) p.setY(i, y + .03 * Math.sin(x * 7) * Math.cos(z * 5)); } g.computeVertexNormals(); return paint(g, '#d9bf7c', M4(0, .5, 0)); })();
  const dumps = many(dumpGeo, solid({ hatch: 7 }), [M4(-24, -.3, -52, 0, .4, 0, 19, 8.2, 11), M4(20, -.3, -66, 0, 1.4, 0, 24, 10, 13), M4(52, -.3, -58, 0, .2, 0, 17, 6.4, 10)]);
  const g1 = new T.Mesh(hgear, steel), g2 = new T.Mesh(hgear, steel); g1.position.set(2.6, 0, -9); g1.rotation.y = -.35; g1.scale.setScalar(1.12); g2.position.set(-17, 0, -34); g2.rotation.y = .5; g2.scale.setScalar(1.05);
  const homes = [], winL = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 13; i++) { const x = -22 + i * 3.1 + r * .8, z = -17 - r * 4.4; if (Math.abs(x - 3.5) < 4.5 && r === 0) continue; const s = .82 + rnd() * .12; homes.push(M4(x, landH(x, z, .6), z, 0, Math.PI / 2 * (rnd() > .3) + (rnd() - .5) * .06, 0, s)); if (rnd() > .28) winL.push(V(x + (rnd() - .5) * .9, landH(x, z, .6) + .34, z + 1.02)); }
  const houses = many(houseGeo('#c9b6a4', '#6d3f35'), solid({ hatch: 5 }), homes), winds = lights(winL, '#ffc36a', .55);
  const rails = new T.Group(), sl = []; for (let i = 0; i < 120; i++) sl.push(M4(0, .05, 14 - i * .62, 0, 0, 0, 1)); { const rm = solid({ hatch: 1, glow: .1 }); for (const x of [-.36, .36]) rails.add(new T.Mesh(paint(new T.BoxGeometry(.05, .07, 78), '#b79a86', M4(x, .13, -24)), rm)); rails.add(many(paint(new T.BoxGeometry(1.15, .06, .2), '#4a3a33'), rm, sl)); const pl2 = []; for (let i = 0; i < 11; i++) pl2.push(M4(1.7, 0, 1 - i * 6)); const wr = []; for (let i = 0; i < 10; i++) for (const [x, y] of [[-.5, 3.42], [.5, 3.42], [-.36, 3.12], [.36, 3.12], [-.5, 2.82], [.5, 2.82]]) for (let k = 0; k < 6; k++) { const f = k / 6, g = (k + 1) / 6, z = t => 1 - (i + t) * 6, d = t => y - .28 * (1 - Math.pow(2 * t - 1, 2)); wr.push(1.7 + x, d(f), z(f), 1.7 + x, d(g), z(g)); } const wgeo = new T.BufferGeometry(); wgeo.setAttribute('position', new T.Float32BufferAttribute(wr, 3)); rails.add(new T.LineSegments(wgeo, new T.LineBasicMaterial({ color: '#2a2227', transparent: true, opacity: .6 }))); rails.add(many(merge([rod(V(0, 0, 0), V(0, 3.5, 0), .05, .035, '#3a302c'), ...[[3.36, 1.16], [3.06, .88], [2.76, 1.16]].map(([y, w]) => paint(new T.BoxGeometry(w, .05, .05), '#3a302c', M4(0, y, .03))), ...[[-.5, 3.42], [.5, 3.42], [-.36, 3.12], [.36, 3.12], [-.5, 2.82], [.5, 2.82]].map(([x, y]) => paint(new T.CylinderGeometry(.025, .03, .08, 6), '#cfc6b8', M4(x, y, .03)))]), rm, pl2)); } rails.position.set(-2.4, 0, 0); rails.rotation.y = .1;
  S.rand = { g: group(veldF, dumps, g1, g2, houses, winds, rails), tall: [1.12], e: env('#2b3560', '#e59a6c', [-.62, .085, -.78], '#ffae74', '#5d5670', .0125, .85, '38,31,52', .25),
    cam: [K([-1.6, 1.5, 11.5], [1.0, 3.3, -6], 42)],
    up() { const u = veldF.material.uniforms; u.uA.value.set('#7d6544'); u.uB.value.set('#3b2d28'); u.uRiv.value = 0; u.uLin.value = .5; } };

  // ================= 27 April 1994: the queue
  const veldG = veld(.7), qc = new T.CatmullRomCurve3([[5, 11.5], [-3, 7.6], [-8, 3.6], [1, .6], [9, -3], [2, -8], [-11, -12], [-4, -19], [11, -23], [4, -32], [-13, -37], [-2, -46], [12, -52], [6, -62]].map(a => V(a[0], 0, a[1])), false, 'centripetal');
  const QL = qc.getLength(), rows = Math.floor(QL / .4), bodyM = [], bc = [], hc = [], cloth = ['#f2efe6', '#c8402f', '#2f5f8f', '#e2b13c', '#3d7a55', '#8c3f5c', '#d98a4a', '#5a6f8a', '#efe0c0', '#4a3f5e', '#b7c7cf', '#7c5a3a'], skin = ['#3b251a', '#4a2f20', '#5c3b28', '#6e4830', '#8a5e40', '#c99a78', '#dcb093'];
  for (let i = 0; i < rows; i++) { const u = i / rows, a = qc.getPointAt(u), d = qc.getTangentAt(u), nx = -d.z, nz = d.x, ry = Math.atan2(d.x, d.z); for (let j = -1; j <= 1; j++) { if (rnd() < .12) continue; const o = j * .34 + (rnd() - .5) * .14, x = a.x + nx * o + (rnd() - .5) * .1, z = a.z + nz * o + (rnd() - .5) * .1, s = .88 + rnd() * .22; bodyM.push(M4(x, landH(x, z, .7), z, 0, ry + (rnd() - .5) * .9, 0, s * (.92 + rnd() * .25), s, s)); bc.push(C(cloth[rnd() * cloth.length | 0])); hc.push(C(skin[Math.min(6, Math.pow(rnd(), 1.5) * 7 | 0)])); } }
  const torso = merge([paint(new T.CylinderGeometry(.075, .095, .3, 7), '#ffffff', M4(0, .43, 0)), paint(new T.CylinderGeometry(.1, .085, .3, 7), '#8d8a88', M4(0, .15, 0)), rod(V(-.1, .54, 0), V(-.125, .27, .02), .028, .022, '#f4f4f4', 5), rod(V(.1, .54, 0), V(.125, .27, .02), .028, .022, '#f4f4f4', 5)]), head = paint(new T.IcosahedronGeometry(.068, 1), '#ffffff', M4(0, .665, 0));
  const folk = many(torso, solid({ hatch: 9 }), bodyM), heads = many(head, solid({ hatch: 9 }), bodyM); bc.forEach((c, i) => folk.setColorAt(i, c)); hc.forEach((c, i) => heads.setColorAt(i, c));
  const hall = new T.Mesh(merge([paint(new T.BoxGeometry(13, 2, 3.4), '#e4d3b4', M4(0, 1, 0)), paint(new T.BoxGeometry(13.6, .12, 2.5), '#8a4636', M4(0, 2.4, 1.05, .42)), paint(new T.BoxGeometry(13.6, .12, 2.5), '#8a4636', M4(0, 2.4, -1.05, -.42)), ...[-5, -3, -1, 1, 3, 5].map(x => paint(new T.BoxGeometry(.9, .8, .06), '#3b4650', M4(x, 1.15, 1.72)))]), solid({ hatch: 3 })); hall.position.set(7, 0, -65); hall.rotation.y = -.1;
  const gum = many(pop, solid({ hatch: 6, glow: .06 }), [-20, -16.5, -13, 19, 23, 27].map((x, i) => M4(x, 0, -66 - (i % 3) * 2, 0, i, 0, 1.5, 1.3 + (i % 3) * .22, 1.5)));
  S.vote = { g: group(veldG, folk, heads, hall, gum), tall: [1.1], e: env('#5f8fae', '#ecc894', [.16, .075, -.98], '#8f6a3c', '#a5a09c', .0098, .65, '38,46,58'),
    cam: [K([-1.2, 2.9, 15.5], [.6, .55, -5], 40)],
    up() { const u = veldG.material.uniforms; u.uA.value.set('#c2a35c'); u.uB.value.set('#77602f'); u.uRiv.value = 0; u.uLin.value = .4; } };

  function mixEnv(E, a, b, t) { E.top.copy(a.top).lerp(b.top, t); E.hor.copy(a.hor).lerp(b.hor, t); E.sun.copy(a.sun).lerp(b.sun, t).normalize(); E.sunC.copy(a.sunC).lerp(b.sunC, t); E.amb.copy(a.amb).lerp(b.amb, t); E.fog = mix(a.fog, b.fog, t); E.cloud = mix(a.cloud, b.cloud, t); E.star = mix(a.star, b.star, t); const p = a.sc.split(','), q = b.sc.split(','); E.sc = p.map((v, i) => Math.round(mix(+v, +q[i], t))).join(','); }
  S._sky = sk; return S;
}
