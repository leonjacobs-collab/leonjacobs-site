// Things: the sea, a Dutch East Indiaman, ox-wagons, oxen, tents, ground, map sheets, the diamond.

const WAVES = [[.8, .6, .11, 1.0, .9], [-.35, .94, .19, .55, 1.25], [.97, -.25, .31, .3, 1.7], [.2, -.98, .53, .15, 2.3], [-.8, -.6, .83, .08, 3.1]];
const waveAt = (x, z, t, amp) => WAVES.reduce((h, w) => h + Math.sin((x * w[0] + z * w[1]) * w[2] + t * w[4]) * w[3], 0) * amp;

function sea() {
  const g = new T.PlaneGeometry(420, 420, 210, 210); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; // denser near the middle
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 210, z = p.getZ(i) / 210; p.setX(i, x * (.35 + .65 * Math.abs(x)) * 210); p.setZ(i, z * (.35 + .65 * Math.abs(z)) * 210); }
  const m = mat({
    uniforms: { uAmp: { value: .3 }, uDeep: { value: C('#0a2c30') }, uFoam: { value: 0 }, uMk: { value: null }, uMkOn: { value: 0 }, uMkP: { value: new T.Vector4(0, 0, 1, 1) }, uMkC: { value: C('#e0a63c') } },
    vertexShader: `uniform float uT,uAmp;varying vec3 vW,vN;varying float vH;
      void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;float h=0.,dx=0.,dz=0.;
      ${WAVES.map(w => `{float a=(p.x*${w[0].toFixed(2)}+p.z*${w[1].toFixed(2)})*${w[2].toFixed(2)}+uT*${w[4].toFixed(2)};h+=sin(a)*${w[3].toFixed(2)};float c=cos(a)*${(w[3] * w[2]).toFixed(4)};dx+=c*${w[0].toFixed(2)};dz+=c*${w[1].toFixed(2)};}`).join('')}
      h*=uAmp;p.y+=h;vH=h;vW=p;vN=normalize(vec3(-dx*uAmp,1.,-dz*uAmp));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uAmp,uFoam,uMkOn;uniform vec3 uDeep,uMkC;uniform sampler2D uMk;uniform vec4 uMkP;varying vec3 vW,vN;varying float vH;
      void main(){float D=length(cameraPosition-vW);
        vec2 q=vW.xz;float r=1./(1.+D*.05);
        vec3 n=normalize(vN+vec3(noise(q*1.7+uT*.6)-.5,0.,noise(q*1.9-uT*.5+9.)-.5)*(.22+uAmp*.12)*r*1.6);
        vec3 v=normalize(vW-cameraPosition),R=reflect(v,n);R.y=abs(R.y);
        float F=.04+.96*pow(1.-max(dot(-v,n),0.),4.);F=min(F,.85);
        vec3 c=mix(uDeep*(.7+.5*clamp(vH/(uAmp+.01)*.3+.5,0.,1.)),skyc(R),F);
        // engraved wave lines that ride the swell
        float w=vH*(1.6/(uAmp+.35))+q.y*.42+noise(q*.35)*1.1;
        float l=line(w,.55+.5*smoothstep(-.2,.5,vH/(uAmp+.1)));
        c=mix(c,mix(uFog,vec3(1.),.35),l*.2*r*2.2);
        float s=pow(max(dot(R,uSun),0.),90.);c+=uSunC*s*.9;
        if(uMkOn>.01){float t=(uMkP.y-vW.z)/min(R.z,-.02);vec3 h=vW+R*t;vec2 uv=vec2((h.x-uMkP.x)/uMkP.z+.5,(h.y)/uMkP.w);
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec4 k=texture2D(uMk,vec2(uv.x,1.-uv.y));c=mix(c,uMkC*.9,k.g*uMkOn*(.4+.45*F));}}
        float f=smoothstep(.62,.95,vH/(uAmp*1.9+.01)*.5+.5+noise(q*1.3+uT*.3)*.42-.2);c=mix(c,vec3(.80,.88,.85)*(.5+uAmb.g*.9),f*uFoam*.8);
        gl_FragColor=vec4(fogged(c,D),1.);}`
  });
  const o = new T.Mesh(g, m); o.frustumCulled = false; return o;
}

function sky() {
  const o = new T.Mesh(new T.SphereGeometry(600, 32, 20), mat({
    side: T.BackSide, depthWrite: false, uniforms: { uCl: { value: .5 }, uStar: { value: 0 } },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader: `varying vec3 vD;uniform float uCl,uStar;
      void main(){vec3 d=normalize(vD);vec3 c=skyc(d);
        if(d.y>0.){vec2 p=d.xz/(d.y+.16);float n=fbm(p*vec2(.7,1.6)+vec2(uT*.012,0.));
          float k=smoothstep(.5,.82,n)*uCl*smoothstep(0.,.1,d.y);
          vec3 lit=mix(uTop,uFog+uSunC*.25,.72);c=mix(c,lit,k*.5);
          c=mix(c,lit*1.12,line(d.y*46.+n*5.,.7)*k*.6);
          if(uStar>0.){vec2 g=vec2(atan(d.x,d.z)*70.,asin(d.y)*70.);vec2 i=floor(g);float h=hash(i);vec2 o=vec2(hash(i+3.),hash(i+8.))*.6+.2;
            float s=smoothstep(.09,0.,length(fract(g)-o))*step(.9,h);c+=s*uStar*(.4+1.2*hash(i+5.))*smoothstep(.02,.3,d.y);}}
        gl_FragColor=vec4(c,1.);}`
  })); o.frustumCulled = false; o.renderOrder = -10; return o;
}

// ---- De Schelde: 39 metres, one unit is ten metres
function ship() {
  const G = new T.Group(), L = 3.9, parts = [];
  // hull from cross-sections, bow at +x
  const N = 44, K = 14, pos = [], col = [], idx = [];
  const sheer = u => .50 + .10 * Math.pow(Math.abs(u - .45) * 2, 2) + (u < .3 ? .34 * smooth(.32, .02, u) : 0) + (u > .86 ? .07 : 0);
  const beam = u => .52 * Math.pow(clamp(Math.sin(Math.PI * clamp(.13 + u * .87))), .5) * (u < .12 ? .82 + 1.5 * u : 1);
  const keel = u => -.34 + .16 * smooth(.88, 1, u) + .1 * smooth(.1, 0, u);
  const cs = { black: C('#1d1a16'), oak: C('#a0672f'), wale: C('#2a221b'), green: C('#2f6b57'), red: C('#a8392b'), gold: C('#d9a13b') };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= K * 2; j++) {
    const u = i / N, s = (j - K) / K, a = Math.abs(s), y0 = keel(u), y1 = sheer(u), y = mix(y0, y1, Math.pow(a, 1.25));
    let b = beam(u) * Math.pow(Math.sin(Math.min(a * 1.9, 1.57)), .7); if (a > .6) b *= 1 - .34 * Math.pow((a - .6) / .4, 1.4) * (u < .4 ? 1 : .55);
    const x = (u - .5) * L + smooth(.86, 1, u) * (a) * .16 - (u < .1 ? (.1 - u) * a * 1.2 : 0);
    pos.push(x, y, Math.sign(s) * b);
    const c = a < .46 ? cs.black : (a > .52 && a < .57) || (a > .68 && a < .72) ? cs.wale : a < .84 ? cs.oak : u < .34 ? (a > .95 ? cs.gold : cs.green) : a > .95 ? cs.red : cs.oak;
    col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < K * 2; j++) { const a = i * (K * 2 + 1) + j, b = a + K * 2 + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  let h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); h.setAttribute('color', new T.Float32BufferAttribute(col, 3)); h.setIndex(idx); h.computeVertexNormals();
  parts.push(h.toNonIndexed());
  // decks
  const deck = (u0, u1, y, c = '#b98a52') => { const w = Math.min(beam(u0), beam(u1), beam((u0 + u1) / 2)) * 1.5; parts.push(paint(new T.BoxGeometry((u1 - u0) * L, .02, w), c, M4(((u0 + u1) / 2 - .5) * L, y, 0))); };
  deck(.04, .16, .74); deck(.12, .34, .58); deck(.3, .84, .42); deck(.76, .93, .52);
  // stern: transom, windows, lantern
  parts.push(paint(new T.BoxGeometry(.05, .66, .56), '#2f6b57', M4(-L / 2 - .02, .52, 0, 0, 0, .12)), paint(new T.BoxGeometry(.06, .05, .66), '#d9a13b', M4(-L / 2 - .05, .86, 0)), paint(new T.BoxGeometry(.06, .04, .62), '#d9a13b', M4(-L / 2 + .0, .42, 0)));
  const win = []; for (let i = -2; i <= 2; i++) win.push(paint(new T.BoxGeometry(.03, .11, .07), '#ffd27a', M4(-L / 2 - .05, .56, i * .105, 0, 0, .12)));
  win.push(paint(new T.SphereGeometry(.05, 8, 6), '#ffd27a', M4(-L / 2 - .1, 1.0, 0)));
  // gunports
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const u = .22 + i * .07; parts.push(paint(new T.BoxGeometry(.075, .06, .03), '#7e2a20', M4((u - .5) * L, .22, s * (beam(u) * .985)))); }
  // beakhead and bowsprit
  parts.push(rod(V(1.9, .28, 0), V(2.5, .42, 0), .06, .02, '#a0672f'), rod(V(1.6, .5, 0), V(2.95, .98, 0), .035, .018, '#7a5532'));
  // masts and yards
  const W = '#7a5532', sails = [], rig = [];
  const mast = (x, top) => { parts.push(rod(V(x, .3, 0), V(x, top * .55, 0), .038, .03, W), rod(V(x, top * .5, 0), V(x, top, 0), .024, .01, W), paint(new T.CylinderGeometry(.11, .07, .05, 10), W, M4(x, top * .55, 0))); };
  const yard = (x, y, w) => parts.push(rod(V(x + .05, y, -w), V(x + .05, y, w), .014, .014, W));
  const sail = (x, y0, y1, w0, w1, belly) => { // y0 foot, y1 head
    const g = new T.PlaneGeometry(1, 1, 14, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i) + .5, w = mix(w0, w1, b); const k = Math.cos(a * Math.PI) * Math.sin(Math.min(1, b * 1.08 + .1) * Math.PI) ** .7; p.setXYZ(i, x + .07 + belly * k, mix(y0, y1, b) + (1 - b) * Math.cos(a * Math.PI) * .07, a * w * 2); }
    g.computeVertexNormals(); sails.push(paint(g, '#e9e2cd'));
  };
  const M = [[1.12, 2.75], [.08, 3.15], [-1.08, 2.45]];
  M.forEach(([x, t]) => mast(x, t));
  yard(1.12, 1.62, .78); yard(1.12, 2.35, .48); yard(.08, 1.8, .95); yard(.08, 2.68, .58); yard(-1.08, 1.95, .42);
  sail(1.12, .72, 1.6, .72, .76, .3); sail(1.12, 1.68, 2.33, .7, .46, .22); sail(.08, .72, 1.78, .88, .92, .34); sail(.08, 1.86, 2.66, .84, .55, .26); sail(-1.08, 1.42, 1.93, .5, .4, .17);
  parts.push(rod(V(2.7, .62, -.4), V(2.7, .62, .4), .012, .012, W)); sail(2.62, .22, .6, .34, .38, .1);
  // lateen on the mizzen
  { const g = new T.BufferGeometry(), a = V(-1.75, .95, .04), b = V(-.62, .78, .05), c = V(-1.68, 1.35, .04), d = V(-.85, 1.6, .05); g.setAttribute('position', new T.Float32BufferAttribute([V(-.5, .72, .05), V(-1.72, .9, .16), V(-1.62, 1.72, .05)].flatMap(v => v.toArray()), 3)); g.computeVertexNormals(); sails.push(paint(g, '#ddd4bb')); parts.push(rod(V(-.42, .62, .05), V(-1.72, 1.82, .05), .016, .01, W)); }
  // shrouds and stays
  const Lr = (a, b) => rig.push(a.x, a.y, a.z, b.x, b.y, b.z);
  M.forEach(([x, t], m) => { for (const s of [-1, 1]) { const hh = t * .55; for (let k = 0; k < 6; k++) Lr(V(x - .24 + k * .08, .62 + (m == 2 ? .16 : 0), s * .5), V(x, hh, s * .05)); for (let r = 1; r < 9; r++) { const f = r / 9, y = mix(.62, hh, f), w = .24 * (1 - f); Lr(V(x - w, y, s * mix(.5, .05, f)), V(x + w * .7, y, s * mix(.5, .05, f))); } for (let k = 0; k < 3; k++) Lr(V(x - .08 + k * .08, hh, s * .1), V(x, t * .9, 0)); } });
  Lr(V(1.12, 2.5, 0), V(2.9, .96, 0)); Lr(V(1.12, 1.5, 0), V(2.3, .75, 0)); Lr(V(.08, 2.9, 0), V(1.12, 1.55, 0)); Lr(V(.08, 1.7, 0), V(1.3, .55, 0)); Lr(V(-1.08, 2.2, 0), V(.08, 1.75, 0));
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rig, 3));
  G.add(new T.Mesh(merge(parts), solid({ hatch: 26, side: T.DoubleSide })), new T.Mesh(merge(sails), solid({ hatch: 15, side: T.DoubleSide, glow: .12 })), new T.Mesh(merge(win), solid({ glow: 1.1, flat: 1 })),
    new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#241d17', transparent: true, opacity: .75 })));
  // flags
  const flag = (x, y, w, h) => {
    const g = new T.PlaneGeometry(w, h, 16, 3); g.translate(-w / 2, 0, 0);
    const o = new T.Mesh(g, mat({ side: T.DoubleSide, uniforms: { uW: { value: w } }, vertexShader: `uniform float uT,uW;varying vec2 vU;varying float vS;varying vec3 vW;void main(){vU=uv;vec3 p=position;float a=-p.x/uW;vS=cos(a*8.-uT*6.);p.z+=sin(a*8.-uT*6.)*.05*a;p.y-=a*a*.04;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec2 vU;varying float vS;varying vec3 vW;void main(){vec3 c=vU.y>.667?vec3(.72,.2,.13):vU.y>.333?vec3(.95,.93,.87):vec3(.12,.24,.5);gl_FragColor=vec4(fogged(c*(uAmb*.8+uSunC*.5)*(.85+.2*vS),length(cameraPosition-vW)),1.);}` }));
    o.position.set(x, y, 0); return o;
  };
  G.add(flag(.08, 3.1, .55, .26), flag(1.12, 2.7, .4, .2), flag(-1.95, 1.28, .62, .34));
  return G;
}

// ---- ox-wagon (kakebeenwa): one unit is about four metres long
function wagonGeo() {
  const p = [], W = '#7b4a2a', D = '#4d2f1d', side = new T.Shape();
  side.moveTo(-.62, .36); side.quadraticCurveTo(0, .2, .62, .42); side.lineTo(.66, .54); side.quadraticCurveTo(0, .4, -.6, .62); side.lineTo(-.62, .36);
  for (const z of [-.24, .22]) p.push(paint(new T.ExtrudeGeometry(side, { depth: .025, bevelEnabled: false }), W, M4(0, 0, z)));
  p.push(paint(new T.BoxGeometry(1.24, .03, .46), D, M4(0, .33, 0)));
  const t = new T.CylinderGeometry(.27, .27, 1.05, 14, 6, true, -Math.PI / 2, Math.PI), q = t.attributes.position; // canvas tilt
  for (let i = 0; i < q.count; i++) { const y = q.getY(i), r = 1 + .035 * Math.cos(y * 24); q.setX(i, q.getX(i) * r); q.setZ(i, q.getZ(i) * r * 1.25); }
  t.rotateX(-Math.PI / 2); t.rotateY(Math.PI / 2); t.computeVertexNormals();
  const tg = t.clone(); tg.applyMatrix4(M4(0, 0, 0)); // arch opens downward
  p.push(paint(tg, '#e6dcc2', M4(-.02, .52, 0)));
  const wheel = (x, z, r) => { p.push(paint(new T.TorusGeometry(r, .022, 5, 20), D, M4(x, r, z))); for (let i = 0; i < 6; i++) p.push(paint(new T.BoxGeometry(r * 2, .018, .018), D, M4(x, r, z, 0, 0, i * Math.PI / 6))); p.push(paint(new T.CylinderGeometry(.04, .04, .07, 8), D, M4(x, r, z, Math.PI / 2))); };
  for (const z of [-.33, .33]) { wheel(-.42, z, .25); wheel(.42, z, .19); }
  p.push(rod(V(.5, .2, 0), V(1.25, .2, 0), .02, .015, D));
  return merge(p);
}
function oxGeo(c = '#5a3522') {
  const s = new T.SphereGeometry(1, 10, 8), p = [paint(s, c, M4(0, .3, 0, 0, 0, 0, .25, .12, .1)), paint(s, c, M4(.13, .37, 0, 0, 0, 0, .1, .11, .08)), paint(s, c, M4(.3, .37, 0, 0, 0, -.4, .09, .055, .05)), rod(V(.18, .34, 0), V(.28, .37, 0), .07, .045, c)];
  for (const x of [-.18, .15]) for (const z of [-.055, .055]) p.push(rod(V(x, .26, z), V(x + (x < 0 ? -.01 : .01), 0, z), .032, .018, c, 5));
  for (const z of [-1, 1]) p.push(rod(V(.27, .41, z * .03), V(.28, .46, z * .14), .012, .009, '#e8dcc0', 5), rod(V(.28, .46, z * .14), V(.3, .56, z * .17), .009, .002, '#e8dcc0', 5));
  p.push(rod(V(-.24, .34, 0), V(-.28, .12, 0), .01, .006, c, 4)); return merge(p);
}
function tentGeo() {
  const g = new T.CylinderGeometry(.02, .5, .72, 14, 3, true), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const y = q.getY(i); const r = 1 + .05 * Math.cos(Math.atan2(q.getZ(i), q.getX(i)) * 7) * (y < -.2 ? 1 : .5); q.setX(i, q.getX(i) * r); q.setZ(i, q.getZ(i) * r); }
  g.translate(0, .48, 0); g.computeVertexNormals();
  return merge([paint(g, '#e9e6da'), paint(new T.CylinderGeometry(.52, .53, .13, 14, 1, true), '#d6d1c0', M4(0, .065, 0)), paint(new T.ConeGeometry(.12, .42, 3, 1), '#1a1d22', M4(0, .22, .425, -.6, 0, 0, 1, 1, .5)), rod(V(0, .8, 0), V(0, .9, 0), .014, .01, '#4d3a28')]);
}
const many = (geo, m, list) => { const o = new T.InstancedMesh(geo, m, list.length); list.forEach((x, i) => o.setMatrixAt(i, x)); o.frustumCulled = false; return o; };

// rolling veld, also used under the laager and the camp
const landH = (x, z, a) => (Math.sin(x * .045 + 1.3) * Math.cos(z * .038) * .9 + Math.sin(x * .11 + z * .07) * .3) * a * smooth(6, 40, Math.hypot(x, z));
function veld(a = 2) {
  const g = new T.PlaneGeometry(360, 360, 150, 150); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, landH(p.getX(i), p.getZ(i), a)); g.computeVertexNormals();
  return new T.Mesh(g, mat({
    uniforms: { uA: { value: C('#7a5a2c') }, uB: { value: C('#3d2a18') }, uGrass: { value: 1 }, uRiv: { value: 0 }, uLin: { value: 1 } },
    vertexShader: `varying vec3 vW,vN;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW,vN;uniform vec3 uA,uB;uniform float uGrass,uRiv,uLin;
      void main(){float D=length(cameraPosition-vW);vec2 q=vW.xz;float n=fbm(q*.35),m=noise(q*vec2(9.,2.5));
        float d=max(dot(normalize(vN),uSun),0.);vec3 c=mix(uB,uA,n*.8+m*.35*uGrass)*(uAmb+uSunC*(d*.9+.08));
        float l=line(q.y*2.1+n*5.+sin(q.x*.4)*.4,.7);c=mix(c,c*.55,l*uLin*.5/(1.+D*.02));
        if(uRiv>0.){float b=abs(q.y-20.-sin(q.x*.09)*2.5-sin(q.x*.31)*.6);float k=smoothstep(1.9,1.6,b);vec3 w=mix(uTop,uFog,.75)*(.75+.2*noise(q*vec2(.6,5.)+uT*.2));c=mix(c,w,k);c*=1.-.45*smoothstep(.6,.0,abs(b-1.9));}
        gl_FragColor=vec4(fogged(c,D),1.);}`
  }));
}

// glowing points, size in world units
function lights(list, col, size, o = {}) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(v => [v.x, v.y, v.z]), 3)); g.setAttribute('r', new T.Float32BufferAttribute(list.map(() => rnd()), 1));
  const m = mat({
    transparent: true, depthWrite: false, blending: o.add === false ? T.NormalBlending : T.AdditiveBlending, uniforms: { uC: { value: C(col) }, uS: { value: size }, uK: { value: 1 }, uPx: { value: 1 } },
    vertexShader: `attribute float r;uniform float uS,uPx,uT,uK;varying float vR,vD;void main(){vR=r;vec4 v=modelViewMatrix*vec4(position,1.);vD=-v.z;gl_PointSize=clamp(uS*uPx*(.7+.6*r)/max(-v.z,.1),1.6,220.)*smoothstep(r*.8,r*.8+.2,uK);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 uC;uniform float uK;varying float vR,vD;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.2)+smoothstep(.22,.08,d)*.8;a*=.8+.2*sin(uT*(2.+vR*4.)+vR*40.);a*=exp(-pow(vD*uFogD*.55,1.5));gl_FragColor=vec4(uC,1.)*a*step(.01,uK);}`
  });
  const p = new T.Points(g, m); p.frustumCulled = false; return p;
}

// ---- a map sheet: relief on land, old-map water lines at sea. f(u,v,h) places each vertex
function sheet(P, nu, nv, f, o) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [];
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const u = i / nu, v = j / nv, c = at(P, u, v, 2), land = smooth(.48, .56, c), h = land * (at(P, u, v, 1) + (at(P, u, v, 0) - .5) * (o.rough || 0)); f(u, v, h).toArray(pos, k * 3); uv[k * 2] = u; uv[k * 2 + 1] = v; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = mat({
    side: T.DoubleSide, uniforms: { uM: { value: P.t }, uLo: { value: C(o.lo) }, uHi: { value: C(o.hi) }, uSea: { value: C(o.sea) }, uSea2: { value: C(o.sea2) }, uLn: { value: C(o.line || '#f4f2ea') }, uCon: { value: o.contour ?? 30 }, uWl: { value: o.waves ?? 26 }, uGain: { value: o.gain ?? 1 }, uEdge: { value: o.edge ?? .06 }, uSh: { value: o.shade ?? .85 } },
    vertexShader: `varying vec2 vU;varying vec3 vW,vN;void main(){vU=uv;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 vU;varying vec3 vW,vN;uniform sampler2D uM;uniform vec3 uLo,uHi,uSea,uSea2,uLn;uniform float uCon,uWl,uGain,uEdge,uSh;
      void main(){vec3 m=texture2D(uM,vU).rgb;float s=(m.b-.502)*2.;float aa=fwidth(s)*.8+.002;float land=smoothstep(-aa,aa,s);
        float D=length(cameraPosition-vW);
        vec3 L=mix(uLo,uHi,smoothstep(0.,.42/uGain,m.g));float sh=(m.r-.5)*2.;
        L*=.9+sh*uSh+.12*noise(vU*400.);L=mix(L,L*.55,line(m.g*uCon,.5)*.4);L=mix(L,L*.6,smoothstep(.0,-.5,sh)*line((vU.x+vU.y)*420.,.6)*.5*uSh);
        float d=-s;vec3 S=mix(uSea2,uSea,smoothstep(0.,.75,d));float w=line(d*uWl+noise(vU*60.)*.08-uT*.05,.55);
        S=mix(S,mix(S,uLn,.55),w*(1.-smoothstep(.1,.95,d))*.75);
        vec3 c=mix(S,L,land);c=mix(c,uLn,(1.-smoothstep(aa*.6,aa*2.2,abs(s)))*.8);
        vec2 e=smoothstep(0.,uEdge,vU)*smoothstep(0.,uEdge,1.-vU);
        c=mix(uFog,c,e.x*e.y);gl_FragColor=vec4(fogged(c,D),1.);}`
  });
  const q = new T.Mesh(g, m); q.frustumCulled = false; return q;
}
// a route that can be drawn along its length
function route(pts, r, col, o = {}) {
  const c = new T.CatmullRomCurve3(pts, false, 'centripetal'), n = o.n || 220, g = new T.TubeGeometry(c, n, r, 6);
  const m = mat({ transparent: true, uniforms: { uC: { value: C(col) }, uK: { value: 1 }, uDash: { value: o.dash || 0 } }, vertexShader: `varying float vX;varying vec3 vW;void main(){vX=uv.x;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uC;uniform float uK,uDash;varying float vX;varying vec3 vW;void main(){if(vX>uK)discard;if(uDash>0.&&fract(vX*uDash)>.58)discard;float h=smoothstep(.03,0.,uK-vX)*step(uK,.995);gl_FragColor=vec4(mix(uC,vec3(1.),h*.7),1.);}` });
  const o2 = new T.Mesh(g, m); o2.frustumCulled = false; o2.curve = c; o2.k = v => { m.uniforms.uK.value = v; o2.visible = v > .001; }; return o2;
}

// ---- the diamond, traced ray by ray inside a set of facets
function gem() {
  const R = [], S = [], ring = (n, off, tilt, d, arr) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; arr.push([Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt), d]); } };
  S.push([0, 1, 0, .43]); ring(8, 0, .60, .80, S); ring(8, .5, 1.02, .625, S); ring(16, .5, .16, .985, S); ring(8, 0, -.72, .665, S); ring(16, .5, -.80, .69, S); // cushion brilliant
  const oct = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) oct.push([x / 1.732, y / 1.732, z / 1.732]);
  S.forEach((s, i) => { let b = oct[0], m = -9; for (const o of oct) { const d = o[0] * s[0] + o[1] * s[1] + o[2] * s[2] + rnd() * .3; if (d > m) { m = d; b = o; } } const j = .2, v = V(b[0] + (rnd() - .5) * j, b[1] + (rnd() - .5) * j, b[2] + (rnd() - .5) * j).normalize(); R.push([v.x, v.y, v.z, .70 + rnd() * .1]); });
  const N = S.length, buf = Array.from({ length: N }, () => new T.Vector4());
  const m = mat({
    transparent: true, depthWrite: false, depthTest: false, uniforms: { uP: { value: buf }, uRot: { value: new T.Matrix3() }, uAs: { value: 1 }, uCut: { value: 0 } },
    vertexShader: `varying vec2 vQ;void main(){vQ=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vQ;uniform vec4 uP[${N}];uniform mat3 uRot;uniform float uCut;
      vec3 env(vec3 d){vec3 w=d*uRot;float s=smoothstep(.72,.8,w.y)*.9+smoothstep(.9,.93,dot(w,normalize(vec3(.75,.45,.5))))*2.2+smoothstep(.93,.95,dot(w,normalize(vec3(-.8,.3,.45))))*1.7+smoothstep(.95,.965,dot(w,normalize(vec3(.1,-.5,.86))))*1.3;
        s+=smoothstep(.35,.8,sin(w.x*8.+1.)*sin(w.z*8.+w.y*5.))*.85*smoothstep(-.6,.5,w.y);vec3 b=mix(vec3(.05,.012,.008),vec3(.30,.13,.06),w.y*.5+.5);return b+vec3(1.,.95,.84)*s;}
      void main(){vec3 o=vec3(vQ*1.42,4.),d=vec3(0,0,-1);o=uRot*o;d=uRot*d;float a=-1e5,b=1e5;vec3 n=vec3(0);
        for(int i=0;i<${N};i++){vec4 p=uP[i];float k=dot(p.xyz,d),q=p.w-dot(p.xyz,o);if(k<-1e-4){float t=q/k;if(t>a){a=t;n=p.xyz;}}else if(k>1e-4){b=min(b,q/k);}else if(q<0.)b=-1e5;}
        float gl=exp(-dot(vQ,vQ)*3.2)*.5;
        if(a>b){gl_FragColor=vec4(vec3(.95,.62,.22)*gl*.35,0.)*smoothstep(1.,.55,length(vQ));return;}
        vec3 P=o+d*a;float F=.17+.83*pow(1.-max(dot(-d,n),0.),5.);vec3 c=env(reflect(d,n))*F;
        vec3 r=refract(d,n,1./2.42);float e=1.-F,dist=0.;P-=n*.002;
        for(int j=0;j<6;j++){float t=1e5;vec3 m=vec3(0);for(int i=0;i<${N};i++){vec4 p=uP[i];float k=dot(p.xyz,r);if(k>1e-4){float q=(p.w-dot(p.xyz,P))/k;if(q<t){t=q;m=p.xyz;}}}
          t=max(t,0.);P+=r*t;dist+=t;vec3 x=refract(r,-m,2.42);vec3 tint=exp(-dist*vec3(.05,.17,.62));
          if(dot(x,x)>.01){float f=.17+.83*pow(1.-max(dot(r,m),0.),5.);c+=e*(1.-f)*tint*vec3(env(normalize(x+vec3(.018,0,0))).r,env(x).g,env(normalize(x-vec3(.022,0,0))).b);e*=f;}
          r=reflect(r,m);P-=m*.002;if(e<.03)break;}
        c+=e*vec3(.30,.17,.05)*exp(-dist*vec3(.05,.17,.5));
        float fr=(1.-uCut)*(.35+.65*noise((P.xy+P.zz)*9.));c=mix(c,vec3(.72,.55,.32)*(.45+.7*max(dot(uRot*normalize(vec3(.4,.8,.5)),n),0.)),fr*.42);
        c=c/(1.+c*.28)*1.3;gl_FragColor=vec4(c,1.);}`
  });
  m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  const o = new T.Mesh(new T.PlaneGeometry(1, 1), m); o.frustumCulled = false; o.renderOrder = 5;
  o.set = (cut, rx, ry) => { const E = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0)).invert(); m.uniforms.uRot.value.setFromMatrix4(E); m.uniforms.uCut.value = cut; for (let i = 0; i < N; i++) { const v = V(mix(R[i][0], S[i][0], cut), mix(R[i][1], S[i][1], cut), mix(R[i][2], S[i][2], cut)).normalize(); buf[i].set(v.x, v.y, v.z, mix(R[i][3], S[i][3], cut)); } };
  return o;
}
