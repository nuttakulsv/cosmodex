// The playground script. It draws from /v1/sky, /v1/sky/catalog, /v1/route and /v1/explore only.
export const playScript = String.raw`
'use strict';
const el = id => document.getElementById(id);
const rad = Math.PI / 180, deg = 1 / rad;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sin = d => Math.sin(d * rad), cos = d => Math.cos(d * rad);
const turn = d => ((d % 360) + 360) % 360;
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const RED = css('--red'), PAPER = css('--paper'), FADED = css('--faded');
const ATLAS = css('--atlas'), UI = css('--ui');
const say = (node, text) => { node.textContent = text; };
async function api(path) {
  const r = await fetch(path, { headers: { accept: 'application/json' } });
  const body = await r.json();
  if (!r.ok) throw new Error(body.error ? body.error.message : 'The request failed.');
  return body;
}
function copy(text, button) {
  const label = button.textContent;
  navigator.clipboard.writeText(text).then(
    () => { say(button, 'Copied'); setTimeout(() => say(button, label), 1600); },
    () => { say(button, 'Copying is blocked. Select the text instead.'); setTimeout(() => say(button, label), 2600); },
  );
}
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(location.origin + el(b.dataset.copy).textContent, b));

// Views
const views = Array.from(document.querySelectorAll('[data-view]'));
function show(name) {
  for (const b of views) b.setAttribute('aria-pressed', String(b.dataset.view === name));
  el('sky').hidden = name !== 'sky';
  el('routes').hidden = name !== 'routes';
  history.replaceState(null, '', name === 'routes' ? '#routes' : location.pathname + location.search);
  if (name === 'routes') { sizeSpace(); if (!routeData) plan(); }
  else sizeDome();
}
views.forEach(b => b.onclick = () => show(b.dataset.view));

// Time zones. Presets carry one. Typed coordinates use the nearest whole-hour zone.
let zone = 'Asia/Bangkok', zoneNote = '', notice = '';
function zoneFor(lon) {
  const h = Math.round(lon / 15);
  return h === 0 ? 'UTC' : 'Etc/GMT' + (h > 0 ? '-' : '+') + Math.abs(h);
}
let clockFormat, hourFormat;
function formats() {
  clockFormat = new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  hourFormat = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: '2-digit', minute: '2-digit' });
}
formats();

// Place and time
const place = { lat: 13.7563, lon: 100.5018, name: 'Bangkok' };
let base = new Date(), offset = 0, sky = null, catalog = null, pending = 0, sequence = 0, fetched = 0;
const at = () => new Date(base.getTime() + offset * 60000);
const iso = d => d.toISOString().slice(0, 16) + 'Z';
const request = () => '/v1/sky?lat=' + place.lat + '&lon=' + place.lon + '&at=' + iso(at()) + '&limit=0';

// The same formulas as the API, so scrubbing between requests stays on the server's positions.
// J2000 positions precess to the date before they meet sidereal time.
let precession = { zeta: 0, z: 0, theta: 0 };
function setPrecession(date) {
  const t = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
  const s = (a, b, c) => (a * t + b * t * t + c * t * t * t) / 3600;
  precession = { zeta: s(2306.2181, 0.30188, 0.017998), z: s(2306.2181, 1.09468, 0.018203), theta: s(2004.3109, -0.42665, -0.041833) };
}
function precess(ra, dec) {
  const p = precession;
  const a = sin(ra + p.zeta) * cos(dec);
  const b = cos(p.theta) * cos(dec) * cos(ra + p.zeta) - sin(p.theta) * sin(dec);
  const c = sin(p.theta) * cos(dec) * cos(ra + p.zeta) + cos(p.theta) * sin(dec);
  return [turn(Math.atan2(a, b) * deg + p.z), Math.asin(Math.max(-1, Math.min(1, c))) * deg];
}
function sidereal(date) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  return turn((18.697374558 + 24.06570982441908 * d) * 15 + place.lon);
}
function horizon(ra0, dec0, lst) {
  const [ra, dec] = precess(ra0, dec0);
  const h = lst - ra;
  const alt = Math.asin(sin(place.lat) * sin(dec) + cos(place.lat) * cos(dec) * cos(h)) * deg;
  const az = turn(Math.atan2(-sin(h) * cos(dec), sin(dec) * cos(place.lat) - cos(dec) * cos(h) * sin(place.lat)) * deg);
  return [alt, az];
}
const sunAltitude = date => sky ? horizon(sky.sun.right_ascension, sky.sun.declination, sidereal(date))[0] : 0;

// Sky colors follow the Sun: night, the three twilights, then day.
const stops = [
  [-90, [6, 10, 28], [11, 18, 48]],
  [-18, [6, 10, 28], [12, 20, 52]],
  [-12, [10, 18, 48], [30, 42, 92]],
  [-6, [22, 36, 84], [92, 82, 128]],
  [-2, [44, 70, 128], [214, 126, 92]],
  [3, [74, 120, 186], [196, 186, 172]],
  [90, [52, 108, 186], [150, 190, 230]],
];
function skyColors(alt) {
  let i = 1;
  while (i < stops.length - 1 && alt > stops[i][0]) i++;
  const [a0, z0, h0] = stops[i - 1], [a1, z1, h1] = stops[i];
  const t = Math.max(0, Math.min(1, (alt - a0) / (a1 - a0)));
  const mix = (p, q) => p.map((v, k) => Math.round(v + (q[k] - v) * t));
  return [mix(z0, z1), mix(h0, h1)];
}
const rgb = (c, a = 1) => 'rgba(' + c.join(',') + ',' + a + ')';
// The faintest star the eye can see as the sky brightens.
const limit = alt => alt < -18 ? 6.5 : alt < -12 ? 6.5 - (alt + 18) / 3 : alt < -6 ? 4.5 - (alt + 12) / 3 : alt < 0 ? 2.5 - (alt + 6) / 2 : -1.5;
// B−V to a star color, from blue-white through white to orange-red.
function starColor(bv) {
  if (bv === null) return [244, 240, 230];
  const t = Math.max(-0.3, Math.min(1.8, bv));
  const ramp = [[-0.3, [162, 190, 255]], [0, [214, 226, 255]], [0.4, [248, 246, 240]], [0.8, [255, 232, 196]], [1.2, [255, 204, 146]], [1.8, [255, 160, 110]]];
  let i = 1;
  while (i < ramp.length - 1 && t > ramp[i][0]) i++;
  const [b0, c0] = ramp[i - 1], [b1, c1] = ramp[i];
  const u = (t - b0) / (b1 - b0);
  return c0.map((v, k) => Math.round(v + (c1[k] - v) * u));
}

// The dome: azimuthal equidistant, zenith at the center, north up, east left, as seen lying on your back.
const dome = el('dome'), ctx = dome.getContext('2d');
const layer = document.createElement('canvas'), lctx = layer.getContext('2d');
let W = 0, H = 0, R = 0, CX = 0, CY = 0, ratio = 1;
function sizeDome() {
  const box = dome.getBoundingClientRect();
  if (!box.width) return;
  ratio = Math.min(2, devicePixelRatio || 1);
  W = box.width; H = box.height;
  for (const c of [dome, layer]) { c.width = Math.round(W * ratio); c.height = Math.round(H * ratio); }
  if (W > 860) {
    R = Math.max(120, Math.min((H - 64 - 180) / 2 - 30, (W - 680) / 2 + 80));
    CX = W / 2; CY = 94 + R;
  } else {
    R = Math.min(W, H) / 2 - 50;
    CX = W / 2; CY = H / 2;
  }
  dirty = true;
}
function project(alt, az) {
  const r = (90 - alt) / 90 * R;
  return [CX - r * sin(az), CY - r * cos(az)];
}
const galactic = (() => {
  // The galactic equator in J2000, from the IAU galactic pole.
  const pr = 192.85948, pd = 27.12825, l0 = 122.93192, pts = [];
  for (let l = 0; l < 360; l += 2) {
    const dec = Math.asin(cos(pd) * cos(l0 - l)) * deg;
    const ra = turn(pr + Math.atan2(sin(l0 - l), -sin(pd) * cos(l0 - l)) * deg);
    pts.push([ra, dec, l]);
  }
  return pts;
})();
const ecliptic = (() => {
  const pts = [], e = 23.43929;
  for (let l = 0; l <= 360; l += 3) {
    const ra = turn(Math.atan2(sin(l) * cos(e), cos(l)) * deg), dec = Math.asin(sin(e) * sin(l)) * deg;
    pts.push([ra, dec]);
  }
  return pts;
})();
const layers = { names: true, deep: true, guides: true };
const labels = new Map();
let objects = [], selected = null, dirty = true, reveal = calm ? 1 : 0, revealStart = 0;

function drawLayer() {
  const g = lctx, date = at(), lst = sidereal(date);
  const sunAlt = sunAltitude(date);
  const [zenith, edge] = skyColors(sunAlt);
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, W, H);
  // Space around the dome.
  const back = g.createRadialGradient(CX, CY, R * 0.9, CX, CY, Math.max(W, H));
  back.addColorStop(0, '#0a1030');
  back.addColorStop(1, '#03050f');
  g.fillStyle = back;
  g.fillRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.arc(CX, CY, R, 0, Math.PI * 2);
  g.clip();
  const fill = g.createRadialGradient(CX, CY, 0, CX, CY, R);
  fill.addColorStop(0, rgb(zenith));
  fill.addColorStop(0.75, rgb(zenith.map((v, k) => Math.round(v * 0.6 + edge[k] * 0.4))));
  fill.addColorStop(1, rgb(edge));
  g.fillStyle = fill;
  g.fillRect(CX - R, CY - R, 2 * R, 2 * R);
  // Twilight glow on the Sun's side of the horizon.
  if (sky && sunAlt > -18 && sunAlt < 8) {
    const [, saz] = horizon(sky.sun.right_ascension, sky.sun.declination, lst);
    const [gx, gy] = project(0, saz);
    const glow = g.createRadialGradient(gx, gy, 0, gx, gy, R * 1.1);
    const strength = Math.max(0, 1 - Math.abs(sunAlt + 4) / 14);
    glow.addColorStop(0, 'rgba(255,150,96,' + (0.55 * strength) + ')');
    glow.addColorStop(0.5, 'rgba(255,120,90,' + (0.12 * strength) + ')');
    glow.addColorStop(1, 'rgba(255,120,90,0)');
    g.fillStyle = glow;
    g.fillRect(CX - R, CY - R, 2 * R, 2 * R);
  }
  const night = Math.max(0, Math.min(1, (-sunAlt - 4) / 12));
  const px = R / 90;
  // The Milky Way: soft overlapping light, brightest toward the galactic center in Sagittarius.
  if (layers.guides && night > 0) {
    g.globalCompositeOperation = 'lighter';
    for (const [ra, dec, l] of galactic) {
      const [alt, az] = horizon(ra, dec, lst);
      if (alt < -12) continue;
      const core = Math.pow(cos(l / 2), 6);
      const [x, y] = project(alt, az);
      const size = (7 + 9 * core) * px;
      const a = (0.035 + 0.09 * core) * night * reveal;
      const blob = g.createRadialGradient(x, y, 0, x, y, size);
      blob.addColorStop(0, 'rgba(200,210,255,' + a + ')');
      blob.addColorStop(1, 'rgba(200,210,255,0)');
      g.fillStyle = blob;
      g.fillRect(x - size, y - size, 2 * size, 2 * size);
    }
    g.globalCompositeOperation = 'source-over';
  }
  // Altitude rings and the ecliptic.
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(239,230,210,0.08)';
  for (const a of [30, 60]) { g.beginPath(); g.arc(CX, CY, (90 - a) / 90 * R, 0, Math.PI * 2); g.stroke(); }
  if (layers.guides) {
    g.setLineDash([2, 6]);
    g.strokeStyle = 'rgba(255,190,140,' + (0.25 + 0.2 * night) + ')';
    g.beginPath();
    let pen = false;
    for (const [ra, dec] of ecliptic) {
      const [alt, az] = horizon(ra, dec, lst);
      const [x, y] = project(Math.max(alt, -20), az);
      if (alt < -20) { pen = false; continue; }
      pen ? g.lineTo(x, y) : g.moveTo(x, y);
      pen = true;
    }
    g.stroke();
    g.setLineDash([]);
  }
  objects = [];
  if (catalog) {
    const faintest = limit(sunAlt);
    // Stars appear brightest first during the opening reveal.
    const cut = Math.min(faintest, -1.5 + 8 * reveal);
    for (const s of catalog.stars) {
      const m = s[2];
      if (m > cut) continue;
      const [alt, az] = horizon(s[0], s[1], lst);
      if (alt < 0) continue;
      const [x, y] = project(alt, az);
      const size = Math.max(0.45, 2.9 - 0.42 * m) * (W < 500 ? 0.8 : 1);
      const fade = Math.min(1, (faintest - m) / 1.2 + 0.25);
      const c = starColor(s[3]);
      if (m < 1.6) {
        const halo = g.createRadialGradient(x, y, 0, x, y, size * 4);
        halo.addColorStop(0, rgb(c, 0.35 * fade));
        halo.addColorStop(1, rgb(c, 0));
        g.fillStyle = halo;
        g.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
      }
      g.fillStyle = rgb(c, fade);
      g.beginPath();
      g.arc(x, y, size, 0, Math.PI * 2);
      g.fill();
      if (m < 4.5) objects.push({ type: 'star', s, x, y, alt, az, r: Math.max(6, size + 4), m });
    }
    if (layers.deep && night > 0.3) {
      g.strokeStyle = 'rgba(255,114,98,' + (0.4 * night * reveal) + ')';
      g.lineWidth = 1;
      for (const d of catalog.deep_sky) {
        const [alt, az] = horizon(d[0], d[1], lst);
        if (alt < 0) continue;
        const [x, y] = project(alt, az);
        g.beginPath();
        g.arc(x, y, 3.2, 0, Math.PI * 2);
        g.stroke();
        objects.push({ type: 'deep', d, x, y, alt, az, r: 8, m: d[2] === null ? 10 : d[2] });
      }
    }
    if (layers.names) {
      // Labels never overlap: planets first, then bright stars, then constellations.
      const taken = [];
      const free = (x, y, w, h) => {
        if (taken.some(([a, b, c, d]) => x < a + c && a < x + w && y < b + d && b < y + h)) return false;
        taken.push([x, y, w, h]);
        return true;
      };
      labels.clear();
      g.font = 'italic 14px ' + ATLAS;
      for (const b of bodies()) {
        if (b.alt < -1) continue;
        const [x, y] = project(b.alt, b.az), w = g.measureText(b.p.name).width;
        const gap = b.type === 'sun' ? 18 : 11;
        // Near the eastern or western horizon, put the name on the inside.
        const lx = Math.hypot(x + gap + w - CX, y - CY) > R - 4 ? x - gap - w : x + gap;
        for (let k = 0; k < 4; k++) {
          const ly = y + 4 + [0, 15, -15, 30][k];
          if (free(lx, ly - 12, w, 15) || k === 3) { labels.set(b.p.id, [lx, ly]); break; }
        }
      }
      g.font = '12px ' + ATLAS;
      g.textAlign = 'left';
      g.fillStyle = 'rgba(239,230,210,' + (0.75 * reveal) + ')';
      for (const o of objects) {
        if (o.type !== 'star' || o.m >= 1.5 || o.m > faintest || o.alt < 3) continue;
        const w = g.measureText(o.s[5]).width;
        if (free(o.x + 6, o.y - 15, w, 13)) g.fillText(o.s[5], o.x + 6, o.y - 5);
      }
      g.font = 'italic 13px ' + ATLAS;
      g.textAlign = 'center';
      g.fillStyle = 'rgba(239,230,210,' + (0.42 * reveal * Math.max(0.35, night)) + ')';
      for (const [name, ra, dec] of catalog.constellations) {
        const [alt, az] = horizon(ra, dec, lst);
        if (alt < 4) continue;
        const [x, y] = project(alt, az), w = g.measureText(name).width;
        if (free(x - w / 2, y - 11, w, 13)) g.fillText(name, x, y);
      }
    }
  }
  g.restore();
  // The horizon line, compass points and azimuth ticks.
  g.strokeStyle = 'rgba(239,230,210,0.5)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(CX, CY, R, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(239,230,210,0.3)';
  for (let a = 0; a < 360; a += 10) {
    const long = a % 90 === 0 ? 10 : a % 30 === 0 ? 6 : 3;
    g.beginPath();
    g.moveTo(CX - (R + 2) * sin(a), CY - (R + 2) * cos(a));
    g.lineTo(CX - (R + 2 + long) * sin(a), CY - (R + 2 + long) * cos(a));
    g.stroke();
  }
  g.font = 'italic 16px ' + ATLAS;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = PAPER;
  [['North', 0], ['East', 90], ['South', 180], ['West', 270]].forEach(([t, a]) => g.fillText(t, CX - (R + 28) * sin(a), CY - (R + 26) * cos(a)));
  g.textBaseline = 'alphabetic';
  dirty = false;
}

// Moving bodies come from the API: positions at the request time, turned to the sky at the scrubbed time.
function bodies() {
  if (!sky) return [];
  const lst = sidereal(at());
  const list = [];
  const moonParallax = Math.asin(6378.14 / sky.moon.distance_km) * deg;
  for (const p of [sky.sun, sky.moon, ...sky.planets]) {
    let [alt, az] = horizon(p.right_ascension, p.declination, lst);
    if (p.id === 'moon') alt -= moonParallax * cos(alt);
    list.push({ type: p.id === 'sun' ? 'sun' : p.id === 'moon' ? 'moon' : 'planet', p, alt, az });
  }
  return list;
}
const planetColors = { mercury: [214, 200, 184], venus: [255, 244, 214], mars: [255, 140, 96], jupiter: [244, 222, 190], saturn: [236, 214, 160], uranus: [176, 228, 236], neptune: [140, 170, 255] };
function drawMoon(x, y, r, lit, sx, sy) {
  const angle = Math.atan2(sy - y, sx - x);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const glow = ctx.createRadialGradient(0, 0, r, 0, 0, r * 4);
  glow.addColorStop(0, 'rgba(240,236,220,' + (0.25 * lit) + ')');
  glow.addColorStop(1, 'rgba(240,236,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 4, -r * 4, r * 8, r * 8);
  ctx.fillStyle = '#1d2238';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  // The lit half faces the Sun. The terminator is an ellipse whose width follows the illuminated fraction.
  ctx.fillStyle = '#f2ecda';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  const k = 1 - 2 * lit;
  ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
  ctx.fill();
  ctx.restore();
}
let hover = null, frame = 0;
function draw(time) {
  if (!revealStart) revealStart = time;
  if (reveal < 1) { reveal = Math.min(1, (time - revealStart) / 2200); dirty = true; }
  if (playing) step(time);
  if (el('sky').hidden) { frame = requestAnimationFrame(draw); return; }
  if (dirty) drawLayer();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(layer, 0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();
  // A gentle shimmer on the brightest stars.
  if (!calm && catalog && sunAltitude(at()) < -6) {
    ctx.globalCompositeOperation = 'lighter';
    for (const o of objects) {
      if (o.type !== 'star' || o.m > 2.2) continue;
      const wave = Math.sin(time / 380 + o.s[0] * 7.1) * Math.sin(time / 610 + o.s[1] * 3.3);
      const a = Math.max(0, wave) * 0.35 * (o.alt < 25 ? 1.4 : 1);
      if (a < 0.02) continue;
      ctx.fillStyle = rgb(starColor(o.s[3]), a);
      ctx.beginPath();
      ctx.arc(o.x, o.y, 1.4 + (2.2 - o.m) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const moving = bodies();
  const sun = moving[0];
  const [sx, sy] = sun ? project(sun.alt, sun.az) : [0, 0];
  for (const b of moving) {
    b.x = 0; b.y = 0;
    if (b.alt < -1) continue;
    const [x, y] = project(b.alt, b.az);
    b.x = x; b.y = y;
    ctx.globalAlpha = reveal;
    if (b.type === 'sun') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 46);
      glow.addColorStop(0, 'rgba(255,248,220,1)');
      glow.addColorStop(0.18, 'rgba(255,226,160,0.9)');
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 46, y - 46, 92, 92);
      b.r = 16;
    } else if (b.type === 'moon') {
      drawMoon(x, y, 9, b.p.illumination, sx, sy);
      b.r = 14;
    } else {
      const c = planetColors[b.p.id];
      ctx.fillStyle = rgb(c, 0.25);
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgb(c);
      ctx.beginPath(); ctx.arc(x, y, b.p.id === 'jupiter' || b.p.id === 'venus' ? 3.6 : 2.8, 0, Math.PI * 2); ctx.fill();
      if (b.p.id === 'saturn') {
        ctx.strokeStyle = rgb(c, 0.8);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, 7, 2.4, -0.4, 0, Math.PI * 2); ctx.stroke();
      }
      b.r = 10;
    }
    const spot = labels.get(b.p.id);
    if (layers.names && spot) {
      ctx.font = 'italic 14px ' + ATLAS;
      ctx.textAlign = 'left';
      ctx.fillStyle = PAPER;
      ctx.fillText(b.p.name, spot[0], spot[1]);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  const mark = selected ? where(selected, moving) : null;
  for (const [o, color, size] of [[hover, 'rgba(255,114,98,0.6)', 11], [mark, RED, 13]]) {
    if (!o) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(o.x, o.y, size + Math.sin(time / 300) * (calm ? 0 : 1.5), 0, Math.PI * 2);
    ctx.stroke();
  }
  drawnBodies = moving;
  frame = requestAnimationFrame(draw);
}
let drawnBodies = [];
function keyOf(o) { return o.type === 'star' ? 'star:' + o.s[4] : o.type === 'deep' ? 'deep:' + o.d[5] : 'body:' + o.p.id; }
function where(key, moving) {
  for (const o of moving) if (o.alt > -1 && keyOf(o) === key) return o;
  for (const o of objects) if (keyOf(o) === key) return o;
  return null;
}
function nearest(x, y) {
  let best = null, gap = Infinity;
  for (const o of [...drawnBodies.filter(b => b.alt > -1), ...objects]) {
    const d = Math.hypot(o.x - x, o.y - y);
    const bias = o.type === 'star' ? o.m : o.type === 'deep' ? 3 : -5;
    if (d < o.r + 2 && d + bias < gap) { gap = d + bias; best = o; }
  }
  return best;
}
dome.addEventListener('pointermove', e => {
  const box = dome.getBoundingClientRect();
  hover = nearest(e.clientX - box.left, e.clientY - box.top);
  dome.style.cursor = hover ? 'pointer' : 'default';
});
dome.addEventListener('pointerleave', () => { hover = null; });
dome.addEventListener('click', e => {
  const box = dome.getBoundingClientRect();
  const o = nearest(e.clientX - box.left, e.clientY - box.top);
  if (o) inspect(o, e.clientX - box.left, e.clientY - box.top); else dismiss();
});

// Object cards
const card = el('card');
const kinds = { sun: 'The star at the center of the Solar System' };
const direction = az => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(az / 45) % 8];
function inspect(o, px, py) {
  selected = keyOf(o);
  const name = o.type === 'star' ? o.s[5] : o.type === 'deep' ? (o.d[4] === 'M' + o.d[5] ? o.d[4] : o.d[4] + ' (M' + o.d[5] + ')') : o.p.name;
  say(el('card-name'), name);
  let kind = kinds[o.type];
  if (o.type === 'star') kind = 'Star of magnitude ' + o.s[2] + (o.s[3] === null ? '' : ', B−V ' + o.s[3]);
  if (o.type === 'deep') kind = o.d[3].charAt(0).toUpperCase() + o.d[3].slice(1) + (o.d[2] === null ? '' : ', magnitude ' + o.d[2]);
  if (o.type === 'moon') kind = Math.round(o.p.illumination * 100) + '% lit, ' + o.p.phase + ', ' + o.p.distance_km.toLocaleString() + ' km away';
  if (o.type === 'planet') kind = 'Planet, ' + o.p.distance_au + ' au from Earth';
  say(el('card-kind'), kind);
  say(el('card-where'), Math.round(o.alt) + '° above the horizon in the ' + direction(o.az) + ', at ' + hourFormat.format(at()) + '.');
  say(el('card-status'), '');
  const actions = el('card-actions');
  actions.replaceChildren();
  const path = o.type === 'star' ? '/v1/systems/' + o.s[4] : o.type === 'deep' ? '/v1/' + o.d[6] : o.p.record_url;
  const link = document.createElement('a');
  link.href = path;
  link.textContent = 'Open the record';
  const prompt = document.createElement('button');
  prompt.type = 'button';
  prompt.textContent = 'Copy image prompt';
  prompt.onclick = () => api(path + '/prompt').then(b => copy(b.prompt, el('card-status')), e => say(el('card-status'), e.message));
  actions.append(link, prompt);
  if (o.type === 'star') {
    const fly = document.createElement('button');
    fly.type = 'button';
    fly.textContent = 'Fly here from Earth';
    fly.onclick = () => { el('from').value = 'earth'; el('to').value = o.s[4]; el('jump').value = ''; dismiss(); const ready = routeData; show('routes'); if (ready) plan(); };
    actions.append(fly);
  }
  card.hidden = false;
  if (W > 860 && px !== undefined) {
    const box = card.getBoundingClientRect();
    card.style.left = Math.min(W - box.width - 16, px + 18) + 'px';
    card.style.top = Math.max(72, Math.min(H - box.height - 16, py - 30)) + 'px';
  } else { card.style.left = ''; card.style.top = ''; }
  el('card-close').focus({ preventScroll: W > 860 });
  markList();
}
function dismiss() { card.hidden = true; selected = null; markList(); }
el('card-close').onclick = dismiss;
addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) dismiss(); });

// The Tonight panel
function markList() {
  for (const b of el('objects').querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.key === selected));
}
function tonight() {
  const box = el('highlights');
  box.replaceChildren(...sky.highlights.map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
  const list = el('objects');
  list.replaceChildren();
  const groups = [
    ['Planets and the Moon', [sky.moon, ...sky.planets].filter(p => p.altitude > 0).map(p => ({ type: p.id === 'moon' ? 'moon' : 'planet', p, alt: p.altitude, az: p.azimuth }))],
    ['Brightest stars', catalog ? catalog.stars.map(s => { const [alt, az] = horizon(s[0], s[1], sidereal(at())); return { type: 'star', s, alt, az, m: s[2] }; }).filter(o => o.alt > 10).slice(0, 6) : []],
    ['Messier objects up high', catalog ? catalog.deep_sky.filter(d => d[2] !== null).map(d => { const [alt, az] = horizon(d[0], d[1], sidereal(at())); return { type: 'deep', d, alt, az, m: d[2] }; }).filter(o => o.alt > 30).sort((a, b) => a.m - b.m).slice(0, 5) : []],
  ];
  for (const [title, items] of groups) {
    if (!items.length) continue;
    const h = document.createElement('h3');
    h.className = 'group';
    h.textContent = title;
    const ul = document.createElement('ul');
    ul.className = 'objects';
    for (const o of items) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.key = keyOf(o);
      const a = document.createElement('span'), z = document.createElement('span');
      a.textContent = o.type === 'star' ? o.s[5] : o.type === 'deep' ? o.d[4] : o.p.name;
      z.textContent = Math.round(o.alt) + '° ' + direction(o.az);
      b.append(a, z);
      b.onclick = () => {
        const live = where(keyOf(o), drawnBodies) || o;
        if (!live.x) { const [x, y] = project(o.alt, o.az); live.x = x; live.y = y; }
        inspect(live, live.x, live.y);
      };
      li.append(b);
      ul.append(li);
    }
    list.append(h, ul);
  }
  markList();
}

// Requests. The panel and API line wait until scrubbing pauses.
function refresh(soon) {
  clearTimeout(pending);
  const go = async () => {
    const url = request(), id = ++sequence;
    say(el('sky-request'), url);
    el('sky-open').href = url;
    try {
      const body = await api(url);
      if (id !== sequence) return;
      sky = body;
      dirty = true;
      tonight();
      say(el('status'), notice || zoneNote);
    } catch (e) { say(el('status'), e.message); }
  };
  if (soon) go(); else pending = setTimeout(go, 220);
}
function clock() {
  const now = at();
  say(el('clock'), clockFormat.format(now) + (zoneNote ? ' (approximate local time)' : '') + (sky ? ', ' + phaseWord() : ''));
  scrub.setAttribute('aria-valuetext', clockFormat.format(now));
  say(el('when'), hourFormat.format(now) + (offset === 0 ? '' : ' (' + (offset > 0 ? '+' : '−') + Math.floor(Math.abs(offset) / 60) + 'h ' + String(Math.abs(offset) % 60).padStart(2, '0') + 'm)'));
}
function phaseWord() {
  const a = sunAltitude(at());
  return a > -0.833 ? 'daytime' : a > -6 ? 'civil twilight' : a > -12 ? 'nautical twilight' : a > -18 ? 'astronomical twilight' : 'full darkness';
}

// The time track shows day, twilight and night for 12 hours either side.
const track = el('night'), tctx = track.getContext('2d');
const bands = document.createElement('canvas'), bctx = bands.getContext('2d');
let bandKey = '';
function drawTrack() {
  const box = track.getBoundingClientRect();
  if (!box.width || !sky) return;
  const w = box.width, h = box.height;
  const key = [w, h, ratio, base.getTime(), place.lat, place.lon, zone, sky.sun.right_ascension].join();
  if (key !== bandKey) { drawBands(w, h); bandKey = key; }
  if (track.width !== bands.width || track.height !== bands.height) { track.width = bands.width; track.height = bands.height; }
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.drawImage(bands, 0, 0);
  tctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const x = (offset + 720) / 1440 * w;
  tctx.fillStyle = RED;
  tctx.fillRect(x - 1, 0, 2, h);
  tctx.beginPath(); tctx.arc(x, h / 2, 5, 0, Math.PI * 2); tctx.fill();
}
function drawBands(w, h) {
  bands.width = Math.round(w * ratio); bands.height = Math.round(h * ratio);
  const tctx = bctx;
  tctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  for (let x = 0; x < w; x++) {
    const minutes = -720 + (x / w) * 1440;
    const alt = sunAltitude(new Date(base.getTime() + minutes * 60000));
    const [z, e] = skyColors(alt);
    tctx.fillStyle = rgb(z.map((v, k) => Math.round(v * 0.55 + e[k] * 0.45)));
    tctx.fillRect(x, 0, 1, h);
  }
  // Hour ticks in local time.
  tctx.fillStyle = 'rgba(239,230,210,0.65)';
  tctx.font = '11px ' + UI;
  tctx.textAlign = 'center';
  const first = Math.ceil(base.getTime() / 3600000 - 12) * 3600000;
  for (let t = first; t <= base.getTime() + 12 * 3600000; t += 3600000) {
    const x = ((t - base.getTime()) / 60000 + 720) / 1440 * w;
    tctx.fillRect(x, h - 6, 1, 6);
    if (Math.round(t / 3600000) % 3 === 0) tctx.fillText(hourFormat.format(new Date(t)), x, 13);
  }
}
const scrub = el('scrub');
function setOffset(v, fetchSoon) {
  offset = Math.max(-720, Math.min(720, Math.round(v)));
  scrub.value = String(offset);
  dirty = true;
  clock();
  drawTrack();
  refresh(fetchSoon);
  if (!card.hidden) dismiss();
}
scrub.oninput = () => setOffset(+scrub.value);
scrub.setAttribute('aria-valuetext', '');
let playing = false, last = 0;
function setPlaying(on) {
  playing = on;
  last = 0;
  el('play').setAttribute('aria-pressed', String(on));
  say(el('play'), on ? 'Pause' : 'Run the night');
}
function step(time) {
  if (last) {
    // One hour of sky every 1.6 seconds.
    const next = offset + (time - last) / 1600 * 60;
    if (next >= 720) { setPlaying(false); setOffset(720); }
    else {
      offset = next;
      scrub.value = String(Math.round(next));
      dirty = true;
      clock();
      drawTrack();
      if (time - fetched > 1200) { fetched = time; refresh(true); }
    }
  }
  last = time;
}
el('play').onclick = () => { if (!playing && offset >= 715) setOffset(-720); setPlaying(!playing); };
el('now').onclick = () => { setPlaying(false); notice = ''; base = new Date(); setOffset(0, true); };

// Location
function moveTo(lat, lon, name, tz, note) {
  place.lat = Math.round(lat * 10000) / 10000;
  place.lon = Math.round(lon * 10000) / 10000;
  place.name = name;
  zone = tz || zoneFor(place.lon);
  zoneNote = note || '';
  notice = '';
  formats();
  el('lat').value = String(place.lat);
  el('lon').value = String(place.lon);
  say(el('place-title'), name ? 'The sky over ' + name : 'The sky at ' + place.lat + '°, ' + place.lon + '°');
  dismiss();
  setOffset(offset, true);
}
el('city').onchange = () => {
  const v = el('city').value;
  if (v === 'custom') { el('lat').focus(); return; }
  const [lat, lon, tz] = v.split(',');
  moveTo(+lat, +lon, el('city').selectedOptions[0].textContent, tz);
};
function typed() {
  const lat = Number(el('lat').value), lon = Number(el('lon').value);
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180) || el('lat').value.trim() === '' || el('lon').value.trim() === '') {
    say(el('status'), 'Use a latitude from −90 to 90 and a longitude from −180 to 180.');
    return;
  }
  el('city').value = 'custom';
  moveTo(lat, lon, '', '', 'Times use the nearest whole-hour zone for these coordinates.');
}
el('lat').onchange = typed;
el('lon').onchange = typed;
el('place').onsubmit = e => { e.preventDefault(); typed(); };
el('locate').onclick = () => {
  if (!navigator.geolocation) { say(el('status'), 'This browser cannot share a location. Type coordinates instead.'); return; }
  say(el('status'), 'Asking for your location…');
  navigator.geolocation.getCurrentPosition(
    p => { el('city').value = 'custom'; moveTo(p.coords.latitude, p.coords.longitude, 'you', Intl.DateTimeFormat().resolvedOptions().timeZone); },
    () => say(el('status'), 'Location is off for this page. Pick a place or type coordinates.'),
    { maximumAge: 600000, timeout: 10000 },
  );
};
for (const [id, key] of [['show-names', 'names'], ['show-deep', 'deep'], ['show-guides', 'guides']])
  el(id).onchange = () => { layers[key] = el(id).checked; dirty = true; };

// Routes between stars: a turning 3D view.
const space = el('space'), sctx = space.getContext('2d');
let SW = 0, SH = 0, routeData = null, cloud = [], yaw = -0.6, pitch = 0.45, zoom = 1, spin = !calm, flight = 0, flightStart = 0, scale = 1, center = [0, 0, 0];
function sizeSpace() {
  const box = space.getBoundingClientRect();
  if (!box.width) return;
  SW = box.width; SH = box.height;
  space.width = Math.round(SW * ratio); space.height = Math.round(SH * ratio);
}
function view([x, y, z]) {
  const px = (x - center[0]) * scale, py = (y - center[1]) * scale, pz = (z - center[2]) * scale;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = px * cy - py * sy, y1 = px * sy + py * cy;
  const y2 = y1 * cp - pz * sp, z2 = y1 * sp + pz * cp;
  const depth = 1 / (1 + Math.max(-900, y2) / 1400);
  return [SW / 2 + x1 * depth * zoom, SH / 2 - z2 * depth * zoom, depth, y2];
}
function drawSpace(time) {
  if (el('routes').hidden) return;
  sctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const bg = sctx.createRadialGradient(SW / 2, SH / 2, 0, SW / 2, SH / 2, Math.max(SW, SH) * 0.7);
  bg.addColorStop(0, '#0c1440');
  bg.addColorStop(1, '#03050f');
  sctx.fillStyle = bg;
  sctx.fillRect(0, 0, SW, SH);
  // Distant stars drift slowly behind the scene for depth.
  for (const [u, v, b] of backdrop) {
    sctx.fillStyle = 'rgba(239,230,210,' + b + ')';
    sctx.fillRect(((u + yaw * 0.02) % 1 + 1) % 1 * SW, v * SH, 1, 1);
  }
  if (spin && !drag) yaw += 0.0018;
  if (!routeData) return;
  // Distance rings around the Sun on the equatorial plane.
  sctx.strokeStyle = 'rgba(239,230,210,0.09)';
  sctx.lineWidth = 1;
  for (const ring of rings) {
    sctx.beginPath();
    for (let a = 0; a <= 360; a += 6) {
      const [x, y] = view([ring * cos(a), ring * sin(a), 0]);
      a ? sctx.lineTo(x, y) : sctx.moveTo(x, y);
    }
    sctx.stroke();
    const [lx, ly] = view([ring, 0, 0]);
    sctx.fillStyle = 'rgba(239,230,210,0.35)';
    sctx.font = '11px ' + UI;
    sctx.fillText(ring.toLocaleString() + ' ly', lx + 4, ly - 4);
  }
  const pts = cloud.map(c => ({ c, v: view(c.p) })).sort((a, b) => b.v[3] - a.v[3]);
  for (const { v } of pts) {
    const near = Math.max(0, Math.min(1, (v[2] - 0.8) / 0.5));
    sctx.fillStyle = 'rgba(239,230,210,' + (0.3 + near * 0.6) + ')';
    sctx.beginPath();
    sctx.arc(v[0], v[1], 0.8 + near * 1.6, 0, Math.PI * 2);
    sctx.fill();
  }
  const path = routeData.path || [];
  const screen = path.map(s => view(s.position_ly));
  // The route draws itself, then a light keeps flying it.
  if (!flightStart) flightStart = time;
  // The route draws in about three seconds however many jumps it has, then a light flies it every six.
  const total = Math.max(1, path.length - 1);
  const pace = Math.min(900, 3200 / total);
  const t = calm ? total : Math.min(total, (time - flightStart) / pace);
  sctx.lineWidth = 2;
  sctx.strokeStyle = RED;
  sctx.shadowColor = RED;
  sctx.shadowBlur = 12;
  sctx.beginPath();
  for (let i = 0; i < screen.length; i++) {
    if (i > t + 1) break;
    let [x, y] = screen[i];
    if (i > t && i > 0) { const f = t - (i - 1); x = screen[i - 1][0] + (x - screen[i - 1][0]) * f; y = screen[i - 1][1] + (y - screen[i - 1][1]) * f; }
    i ? sctx.lineTo(x, y) : sctx.moveTo(x, y);
  }
  sctx.stroke();
  sctx.shadowBlur = 0;
  if (!calm && t >= total && screen.length > 1) {
    const loop = ((time - flightStart - pace * total) / Math.max(pace, 6000 / total)) % (total + 1.5);
    if (loop <= total) {
      const i = Math.floor(loop), f = loop - i, a = screen[i], b = screen[Math.min(i + 1, screen.length - 1)];
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      const g = sctx.createRadialGradient(x, y, 0, x, y, 14);
      g.addColorStop(0, 'rgba(255,240,220,1)');
      g.addColorStop(0.3, 'rgba(255,114,98,0.7)');
      g.addColorStop(1, 'rgba(255,114,98,0)');
      sctx.fillStyle = g;
      sctx.fillRect(x - 14, y - 14, 28, 28);
      flight = i;
    }
  }
  sctx.font = 'italic 14px ' + ATLAS;
  screen.forEach((p, i) => {
    if (i > t + 0.01) return;
    const end = i === 0 || i === screen.length - 1;
    if (end) {
      const halo = sctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 22);
      halo.addColorStop(0, i ? 'rgba(255,114,98,0.45)' : 'rgba(239,230,210,0.4)');
      halo.addColorStop(1, 'rgba(255,114,98,0)');
      sctx.fillStyle = halo;
      sctx.fillRect(p[0] - 22, p[1] - 22, 44, 44);
    }
    sctx.fillStyle = end ? (i ? RED : PAPER) : PAPER;
    sctx.beginPath();
    sctx.arc(p[0], p[1], end ? 5 : 3, 0, Math.PI * 2);
    sctx.fill();
    if (end || screen.length <= 12) {
      sctx.fillStyle = end ? PAPER : 'rgba(239,230,210,0.7)';
      sctx.fillText(path[i].name, p[0] + 8, p[1] - 6);
    }
  });
}
let rings = [];
const backdrop = Array.from({ length: 260 }, () => [Math.random(), Math.random(), 0.08 + Math.random() * 0.3]);
function frameScene() {
  const pts = [...cloud.map(c => c.p), ...(routeData.path || []).map(s => s.position_ly)];
  const lo = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k])));
  center = lo.map((v, k) => (v + hi[k]) / 2);
  const span = Math.max(...hi.map((v, k) => v - lo[k]), 1);
  scale = Math.min(SW > 860 ? SW - 700 : SW, SH) * 0.8 / span;
  const far = Math.max(...pts.map(p => Math.hypot(p[0], p[1], p[2])));
  rings = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(r => r < far * 1.05 && r * scale > 30).slice(-3);
}
let drag = null;
space.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; space.setPointerCapture(e.pointerId); });
space.addEventListener('pointermove', e => {
  if (!drag) return;
  yaw += (e.clientX - drag[0]) * 0.008;
  pitch = Math.max(-1.4, Math.min(1.4, pitch + (e.clientY - drag[1]) * 0.006));
  drag = [e.clientX, e.clientY];
});
space.addEventListener('pointerup', () => { drag = null; });
space.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.3, Math.min(8, zoom * Math.exp(-e.deltaY * 0.0015))); }, { passive: false });
space.addEventListener('keydown', e => {
  const k = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
  if (k) { e.preventDefault(); yaw += k[0]; pitch = Math.max(-1.4, Math.min(1.4, pitch + k[1])); }
  if (e.key === '+' || e.key === '=') zoom = Math.min(8, zoom * 1.2);
  if (e.key === '-') zoom = Math.max(0.3, zoom / 1.2);
});
el('spin').onclick = () => { spin = !spin; el('spin').setAttribute('aria-pressed', String(spin)); };
el('reset').onclick = () => { yaw = -0.6; pitch = 0.45; zoom = 1; flightStart = 0; };
el('spin').setAttribute('aria-pressed', String(spin));
function routeUrl() {
  const q = new URLSearchParams({ from: el('from').value.trim(), to: el('to').value.trim() });
  if (el('jump').value) q.set('max_jump_ly', el('jump').value);
  return '/v1/route?' + q;
}
async function plan() {
  const url = routeUrl();
  say(el('route-request'), url);
  el('route-open').href = url;
  const out = el('route-result');
  out.replaceChildren(Object.assign(document.createElement('p'), { className: 'facts', textContent: 'Running A*…' }));
  try {
    const started = performance.now();
    const r = await api(url);
    const ms = Math.round(performance.now() - started);
    const ends = [r.from.id, r.to.id];
    const near = await Promise.all(ends.map(id => api('/v1/explore?from=' + encodeURIComponent(id) + '&limit=100').catch(() => ({ systems: [] }))));
    cloud = near.flatMap(n => n.systems.map(s => ({ p: s.position_ly, id: s.id })));
    routeData = r;
    sizeSpace();
    frameScene();
    flightStart = 0;
    const title = document.createElement('h2');
    title.textContent = r.from.name + ' to ' + r.to.name;
    out.replaceChildren(title);
    if (!r.path) {
      out.append(Object.assign(document.createElement('p'), { className: 'facts', textContent: 'No route keeps every jump within ' + r.max_jump_ly + ' ly. The longest jump must be at least ' + r.min_jump_ly + ' ly.' }));
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Try ' + r.min_jump_ly + ' ly';
      retry.onclick = () => { el('jump').value = String(r.min_jump_ly); plan(); };
      out.append(retry);
      return;
    }
    out.append(
      Object.assign(document.createElement('p'), { className: 'total', textContent: r.travel_ly.toLocaleString() + ' light-years' }),
      Object.assign(document.createElement('p'), { className: 'facts', textContent: r.jumps + (r.jumps === 1 ? ' jump' : ' jumps') + ', ' + r.straight_line_ly.toLocaleString() + ' ly in a straight line. A* checked ' + r.visited.toLocaleString() + ' systems and answered in ' + ms + ' ms.' }),
    );
    const ol = document.createElement('ol');
    ol.className = 'stops';
    for (const s of r.path.length > 40 ? [...r.path.slice(0, 20), null, ...r.path.slice(-19)] : r.path) {
      const li = document.createElement('li');
      if (!s) { li.append(Object.assign(document.createElement('span'), { textContent: (r.path.length - 39) + ' more stops' })); ol.append(li); continue; }
      const b = document.createElement('b'), d = document.createElement('span');
      b.textContent = s.name;
      d.textContent = s.jump_ly ? '+' + s.jump_ly + ' ly' : 'start';
      li.append(b, d);
      ol.append(li);
    }
    out.append(ol);
  } catch (e) {
    out.replaceChildren(Object.assign(document.createElement('p'), { className: 'facts', textContent: e.message + ' Try a star or system ID such as trappist-1.' }));
  }
}
el('route-form').onsubmit = e => { e.preventDefault(); plan(); };
document.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { el('to').value = b.dataset.to; el('jump').value = ''; plan(); });
function loop(time) { drawSpace(time); requestAnimationFrame(loop); }

// Start. If it is still light out, open on tonight's darkness instead.
addEventListener('resize', () => { sizeDome(); sizeSpace(); drawTrack(); if (routeData) frameScene(); });
(async () => {
  sizeDome();
  setPrecession(base);
  say(el('sky-request'), request());
  const [first, stars] = await Promise.all([api(request()), api('/v1/sky/catalog')]).catch(e => { say(el('status'), e.message); return [null, null]; });
  if (!first) return;
  sky = first;
  catalog = stars;
  catalog.stars.sort((a, b) => a[2] - b[2]);
  let start = 0;
  if (sunAltitude(base) > -12) {
    for (let m = 0; m <= 720; m += 10) if (sunAltitude(new Date(base.getTime() + m * 60000)) < -15) { start = m; break; }
    if (start) notice = 'It is still light here, so the map opens on tonight. Press Now for the current sky.';
  }
  setOffset(start, true);
  requestAnimationFrame(draw);
  requestAnimationFrame(loop);
  if (location.hash === '#routes') show('routes');
})();
`;
