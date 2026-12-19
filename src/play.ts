import { version } from './openapi.ts';
import { playScript } from './play-script.ts';

// Red light keeps eyes adapted to the dark, so every control uses it. Text takes the paper tone of old star atlases.
export const playStyles = `
:root{color-scheme:dark;--space:#060a1c;--paper:#efe6d2;--faded:#b3a990;--red:#ff7262;--red-wash:#ff72621f;--glass:#0a1030c4;--edge:#efe6d22e;
--atlas:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif;--ui:"Avenir Next","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{height:100%}
body{margin:0;background:var(--space);color:var(--paper);font:15px/1.5 var(--ui);overflow:hidden}
a{color:var(--red);text-underline-offset:3px}
button,input,select{font:inherit;color:var(--paper);background:transparent;border:1px solid var(--edge);border-radius:999px;padding:7px 14px;min-height:40px;min-width:0}
input,select{border-radius:10px;background:#060a1c99}
select option{background:#0a1030}
button{cursor:pointer;color:var(--red);border-color:#ff726266;font-weight:600}
button:hover,button[aria-pressed=true]{background:var(--red-wash);border-color:var(--red)}
:focus-visible{outline:2px solid var(--red);outline-offset:2px}
label{display:grid;gap:4px;color:var(--faded);font-size:13px}
.top{position:fixed;inset:0 0 auto;display:flex;align-items:center;gap:18px;padding:11px 20px;z-index:5;pointer-events:none}
.top>*{pointer-events:auto}
.brand{font:italic 600 22px/1 var(--atlas);color:var(--paper);text-decoration:none;letter-spacing:.01em}
.brand small{font:500 12px var(--ui);font-style:normal;color:var(--faded);margin-inline-start:6px}
.views{display:flex;gap:6px;background:var(--glass);border:1px solid var(--edge);border-radius:999px;padding:4px;backdrop-filter:blur(10px)}
.views button{border-color:transparent;color:var(--paper);font-weight:500}
.views button[aria-pressed=true]{color:var(--red)}
.top .docs{margin-inline-start:auto;font-size:14px}.top .more{font-size:14px}
.top .repo{display:inline-flex;align-items:center;min-height:40px;padding:7px 14px;border:1px solid #ff726266;border-radius:999px;font-size:14px;font-weight:600;text-decoration:none;white-space:nowrap}
.top .repo:hover{background:var(--red-wash);border-color:var(--red)}
.view{position:fixed;inset:0}
canvas.stage{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.panel{position:absolute;background:var(--glass);border:1px solid var(--edge);border-radius:18px;padding:18px;backdrop-filter:blur(12px);z-index:3}
h1,h2,h3{font-family:var(--atlas);font-weight:500;margin:0;line-height:1.1}
h1{font-size:clamp(26px,3vw,38px);font-style:italic}
h2{font-size:22px;font-style:italic}
p{margin:0}
.place{top:72px;left:20px;width:300px;display:grid;gap:12px}
.place .clock{color:var(--faded);font-size:14px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.layers{display:flex;flex-wrap:wrap;gap:6px 14px}
.layers label{display:flex;align-items:center;gap:6px;color:var(--paper);font-size:13px}
.layers input{min-height:0;accent-color:var(--red)}
.status{color:var(--faded);font-size:13px;min-height:1.5em}
.tonight{top:72px;right:20px;width:320px;max-height:calc(100% - 250px);overflow:auto;display:grid;gap:12px;align-content:start}
.highlights p{font-family:var(--atlas);font-size:16px;line-height:1.45;margin-bottom:6px}
.objects{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.objects button{width:100%;display:flex;justify-content:space-between;gap:10px;border-radius:10px;border-color:transparent;color:var(--paper);font-weight:500;text-align:start}
.objects button span:last-child{color:var(--faded);font-weight:400;white-space:nowrap}
.objects button:hover,.objects button[aria-current=true]{border-color:#ff726266}
.group{font:italic 15px var(--atlas);color:var(--faded);margin-top:4px}
.time{left:50%;bottom:58px;transform:translateX(-50%);width:min(760px,calc(100% - 40px));padding:12px 16px;display:grid;gap:8px}
.track{position:relative;height:46px}
.track canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:10px}
.track input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}
.time-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.time-row output{margin-inline-start:auto;font-family:var(--atlas);font-size:17px}
.request{position:absolute;left:20px;bottom:14px;z-index:3;display:flex;align-items:center;gap:10px;max-width:calc(100% - 40px);font-size:13px;color:var(--faded)}
.request code{font:13px ui-monospace,Menlo,Consolas,monospace;color:var(--paper);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.request button{min-height:32px;padding:4px 12px;font-size:13px}
.card{width:300px;display:grid;gap:10px;z-index:4;left:340px;top:72px}
.card .kind{color:var(--faded);font-size:14px}
.card .where{font-family:var(--atlas);font-size:17px}
.card .actions{display:flex;flex-wrap:wrap;gap:6px}
.card .close{position:absolute;top:10px;right:10px;min-height:32px;padding:2px 10px;border-color:transparent;color:var(--faded)}
.route-form{top:72px;left:20px;width:320px;display:grid;gap:12px}
.route-form p{color:var(--faded)}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chips button{min-height:32px;padding:4px 12px;font-size:13px;font-weight:500}
.primary{background:var(--red);color:#1a0b08;border-color:var(--red)}
.primary:hover{background:#ff8b7d}
.route-result{top:72px;right:20px;width:320px;max-height:calc(100% - 150px);overflow:auto;display:grid;gap:12px;align-content:start}
.total{font:italic 30px/1.1 var(--atlas)}
.route-result .facts{color:var(--faded);font-size:14px}
.stops{margin:0;padding:0;list-style:none;display:grid}
.stops li{display:grid;grid-template-columns:18px 1fr auto;gap:10px;align-items:start;padding:6px 0}
.stops li::before{content:"";width:9px;height:9px;margin:6px 0 0 4px;border-radius:50%;background:var(--paper);box-shadow:0 0 8px var(--paper)}
.stops li:last-child::before{background:var(--red);box-shadow:0 0 10px var(--red)}
.stops b{font:500 16px var(--atlas)}
.stops span{color:var(--faded);font-size:13px;white-space:nowrap}
.view-tools{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);z-index:3;display:flex;gap:6px}
.view-tools button{background:var(--glass);backdrop-filter:blur(10px)}
@media (max-width:1000px){
body{overflow:auto}
.view{position:static;display:flex;flex-direction:column;gap:12px;padding:64px 12px 16px}
.view[hidden]{display:none!important}
canvas.stage{position:relative;height:min(100vw,560px);border-radius:18px}
.panel,.request,.view-tools{position:static;width:auto;max-height:none;transform:none}
.time{width:auto}
.top{position:sticky;background:var(--space);flex-wrap:wrap;gap:10px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const cities: [string, number, number, string][] = [
  ['Bangkok', 13.7563, 100.5018, 'Asia/Bangkok'],
  ['Chiang Mai', 18.7883, 98.9853, 'Asia/Bangkok'],
  ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
  ['London', 51.5072, -0.1276, 'Europe/London'],
  ['New York', 40.7128, -74.006, 'America/New_York'],
  ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
  ['Reykjavík', 64.1466, -21.9426, 'Atlantic/Reykjavik'],
  ['Paranal Observatory, Chile', -24.6272, -70.4044, 'America/Santiago'],
];
const routes: [string, string][] = [
  ['TRAPPIST-1', 'trappist-1'],
  ['Betelgeuse', 'betelgeuse'],
  ['Kepler-452', 'kepler-452'],
  ['Vega', 'vega'],
  ['Deneb', 'deneb'],
  ['Polaris', 'polaris'],
];
const mark =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#060a1c"/><circle cx="18" cy="18" r="11" fill="none" stroke="#efe6d2" stroke-width="1.6"/><circle cx="23" cy="13" r="2.4" fill="#ff7262"/><circle cx="13" cy="21" r="1.3" fill="#efe6d2"/></svg>';

export const playPage = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CosmoDex Sky · Tonight's sky and routes between stars</title>
<meta name="description" content="See tonight's sky from anywhere on Earth, run the night forward and fly A* routes between stars. Every view comes from the free CosmoDex API.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}"><style>${playStyles}</style></head>
<body>
<header class="top"><a class="brand" href="/play">CosmoDex Sky<small>v${version}</small></a>
<nav class="views" aria-label="View"><button type="button" data-view="sky" aria-pressed="true">Tonight's sky</button><button type="button" data-view="routes" aria-pressed="false">Routes between stars</button></nav>
<a class="docs" href="/explore/">Fly in 3D</a><a class="more" href="/">API documentation</a><a class="repo" href="https://github.com/nuttakulsv/cosmodex" target="_blank" rel="noopener noreferrer">Star on GitHub</a></header>
<main>
<section class="view" id="sky" aria-labelledby="place-title">
<canvas class="stage" id="dome" role="img" aria-label="Map of the whole sky. North is up and east is left, as when you look straight up. The Tonight list gives the same objects for keyboard and screen reader use."></canvas>
<form class="panel place" id="place">
<h1 id="place-title">The sky over Bangkok</h1>
<p class="clock" id="clock">Loading the sky…</p>
<label>Place<select id="city">${cities.map(([name, lat, lon, tz]) => `<option value="${lat},${lon},${tz}">${name}</option>`).join('')}<option value="custom">Coordinates below</option></select></label>
<div class="pair"><label>Latitude<input id="lat" inputmode="decimal" value="13.7563" required></label><label>Longitude<input id="lon" inputmode="decimal" value="100.5018" required></label></div>
<button type="button" id="locate">Use my location</button>
<div class="layers" role="group" aria-label="Layers"><label><input type="checkbox" id="show-names" checked>Names</label><label><input type="checkbox" id="show-deep" checked>Messier objects</label><label><input type="checkbox" id="show-guides" checked>Milky Way and ecliptic</label></div>
<p class="status" id="status" role="status"></p>
</form>
<aside class="panel tonight" aria-labelledby="tonight-title"><h2 id="tonight-title">Tonight</h2><div class="highlights" id="highlights"></div><div id="objects"></div></aside>
<div class="panel time"><div class="track"><canvas id="night" aria-hidden="true"></canvas><input type="range" id="scrub" min="-720" max="720" step="5" value="0" aria-label="Move the time up to 12 hours either way"></div>
<div class="time-row"><button type="button" id="play" aria-pressed="false">Run the night</button><button type="button" id="now">Now</button><output id="when" for="scrub"></output></div></div>
<div class="panel card" id="card" hidden role="dialog" aria-labelledby="card-name"><button type="button" class="close" id="card-close" aria-label="Close">Close</button><h2 id="card-name"></h2><p class="kind" id="card-kind"></p><p class="where" id="card-where"></p><div class="actions" id="card-actions"></div><p class="status" id="card-status" role="status"></p></div>
<p class="request"><span>GET</span><code id="sky-request"></code><button type="button" data-copy="sky-request">Copy</button><a id="sky-open" href="/v1/sky?lat=13.7563&amp;lon=100.5018">Open JSON</a></p>
</section>
<section class="view" id="routes" hidden aria-labelledby="route-title">
<canvas class="stage" id="space" tabindex="0" role="img" aria-label="Three-dimensional map of the route. Drag or use the arrow keys to turn it. The route list gives every stop."></canvas>
<form class="panel route-form" id="route-form">
<h1 id="route-title">Fly between stars</h1>
<p>A* finds the shortest chain of jumps through 12,911 linked star systems. Name a planet, star or system.</p>
<div class="pair"><label>From<input id="from" value="earth" list="known" required></label><label>To<input id="to" value="trappist-1" list="known" required></label></div>
<datalist id="known"><option value="earth">${routes.map(([name, id]) => `<option value="${id}">${name}</option>`).join('')}<option value="alpha-centauri"><option value="sirius"><option value="tau-cet"><option value="51-peg"></datalist>
<label>Longest jump in light-years<input id="jump" type="number" min="0.01" max="100000" step="any" placeholder="No limit"></label>
<button class="primary">Plan the route</button>
<div class="chips" role="group" aria-label="Destinations">${routes.map(([name, id]) => `<button type="button" data-to="${id}">${name}</button>`).join('')}</div>
</form>
<aside class="panel route-result" id="route-result" aria-live="polite"><p class="facts">Planning…</p></aside>
<div class="view-tools"><button type="button" id="spin" aria-pressed="true">Turn slowly</button><button type="button" id="reset">Reset view</button></div>
<p class="request"><span>GET</span><code id="route-request"></code><button type="button" data-copy="route-request">Copy</button><a id="route-open" href="/v1/route?from=earth&amp;to=trappist-1">Open JSON</a></p>
</section>
</main>
<script>${playScript}</script></body></html>`;
