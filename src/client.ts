export const client = String.raw`
const el = id => document.getElementById(id);
const tabs = Array.from(document.querySelectorAll('.tabs button'));
const form = el('explore');
const kinds = {planet:'planets',moon:'moons',star:'stars',system:'systems',galaxy:'galaxies',asteroid:'asteroids',comet:'comets',deep_sky:'deep-sky',pulsar:'pulsars',black_hole:'black-holes'};
let mode = 'search', current;
function select(button) {
  mode = button.dataset.mode;
  for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab === button));
  for (const panel of form.querySelectorAll('[data-panel]')) {
    panel.hidden = panel.dataset.panel !== mode;
    for (const input of panel.querySelectorAll('input,select')) input.disabled = panel.hidden;
  }
  el('submit').textContent = button.textContent;
}
tabs.forEach(button => button.onclick = () => select(button));
select(tabs[0]);
function line(text) {
  const item=document.createElement('p');
  item.dir='auto';
  item.textContent=text;
  el('answer').append(item);
}
function link(body,note) {
  const button=document.createElement('button');
  button.type='button';
  const label=document.createElement('bdi');
  label.textContent=body.name;
  const detail=document.createElement('small');
  detail.textContent=(note??body.kind)+' →';
  button.append(label,detail);
  button.onclick=()=>run(kinds[body.kind]+'/'+encodeURIComponent(body.id));
  el('answer').append(button);
}
function action(text,fn) {
  const button=document.createElement('button');
  button.type='button';
  button.textContent=text;
  button.onclick=fn;
  el('answer').append(button);
}
function value(q) {
  return q?.value == null ? 'Unknown' : q.value.toLocaleString('en',{maximumSignificantDigits:6})+' '+q.unit;
}
async function run(path, params = new URLSearchParams()) {
  current?.abort();
  const controller = new AbortController();
  current=controller;
  const signal=controller.signal;
  params.set('locale',el('locale').value);
  params.set('units',el('units').value);
  const url='/v1/'+path+'?'+params;
  el('request').href=url;
  el('request').textContent=url;
  el('answer').replaceChildren();
  el('json').textContent='';
  el('status').textContent='Loading…';
  try {
    const res=await fetch(url,{signal});
    const body=await res.json();
    if (signal.aborted) return;
    el('json').textContent=JSON.stringify(body,null,2);
    if (!res.ok) throw Error(body.error.message);
    if (body.algorithm) {
      const stops=body.path??body.systems??[];
      el('status').textContent=body.systems?stops.length+' systems by travel distance':body.path?body.jumps+' jumps · '+body.travel_ly.toLocaleString('en')+' ly':'No route';
      if (body.note) line(body.note);
      if (body.min_jump_ly!=null) line('Straight line · '+body.straight_line_ly.toLocaleString('en')+' ly. Shortest possible longest jump · '+body.min_jump_ly+' ly');
      line(body.algorithm+' settled '+body.visited.toLocaleString('en')+' systems');
      for (const s of stops) link(s,(s.jumps?'+'+s.jump_ly+' ly · ':'')+s.travel_ly.toLocaleString('en')+' ly');
    } else {
    const list=body.results??body.systems??body.galaxies??body.asteroids??body.comets??body.deep_sky??body.pulsars??body.black_holes;
    if (list) {
      el('status').textContent=list.length?'Select a result':'No matches';
      list.forEach(link);
    } else if (body.prompt) {
      el('status').textContent=body.name+' · image prompt';
      const text=document.createElement('pre');
      text.tabIndex=0;
      text.textContent=body.prompt;
      el('answer').append(text);
      action('Copy prompt',async event=>{
        const button=event.currentTarget;
        try {
          await navigator.clipboard.writeText(body.prompt);
          button.textContent='Copied';
        } catch {
          getSelection().selectAllChildren(text);
          button.textContent='Press Ctrl+C or ⌘C to copy';
        }
      });
      for (const fact of body.facts) line(fact);
      line(body.basis);
      line(body.note);
    } else if (body.sections) {
      el('status').textContent=body.name+' · '+body.field_count+' fields';
      if (body.description) line(body.description);
      if (body.basis) line(body.basis);
      if (body.spectra?.length) line(body.spectra.length+' spectra published. '+body.spectra_note);
      if (body.solution_count) action('Browse '+body.solution_count+' solutions',()=>run(body.solutions_url.slice(4)));
      for (const [section,fields] of Object.entries(body.sections)) {
        const group=document.createElement('details');
        const heading=document.createElement('summary');
        heading.textContent=section.replaceAll('_',' ')+' · '+Object.keys(fields).length;
        group.append(heading);
        for(const field of Object.values(fields)){
          const row=document.createElement('p');
          row.dir='auto';
          const display=field.display??field;
          const text=display.value;
          const bound=field.limit==='upper'?'≤ ':field.limit==='lower'?'≥ ':'';
          row.textContent=field.name+' · '+(text==null?field.reason:bound+String(text)+(display.unit?' '+display.unit:''))+' · '+field.source;
          group.append(row);
        }
        el('answer').append(group);
      }
    } else if (body.solutions) {
      el('status').textContent=body.name+' · '+body.total+' solutions';
      for (const s of body.solutions) line((s.reference?.title??s.reference_reason)+(s.default?' · Archive default':'')+' · '+s.field_count+' fields');
      line('Open the JSON response for measurements and uncertainties.');
    } else if (body.objects) {
      el('status').textContent='Diameter';
      for (const obj of body.objects) line(obj.name+' · '+value(obj.diameter));
    } else if (body.distance) {
      el('status').textContent=value(body.distance.miles??body.distance.km);
      line(value(body.distance.au)+' · '+value(body.distance.light_travel_time.human)+' of light travel');
      line(body.distance.at+' · '+body.distance.note);
    } else {
      el('status').textContent=body.name;
      line(body.description);
      if (body.diameter?.value!=null) line('Diameter · '+value(body.diameter));
      if (body.weather?.description) line(body.weather.description);
      if (body.distance_from_earth?.light_years) line('Light travel · '+value(body.distance_from_earth.light_travel_time.human));
      if (body.moon_note) line(body.moon_note);
      if (body.stars) body.stars.forEach(link);
      else if (body.kind==='galaxy') {
        if (body.constellation?.value) line('Constellation · '+body.constellation.value);
        if (body.mass.value!=null) line('Mass · '+value(body.mass));
        const estimate=body.star_estimate;
        if (estimate.value!=null) {
          const stars=estimate.upper_bound?
            estimate.value.toLocaleString('en')+'–'+estimate.upper_bound.toLocaleString('en')+' stars':
            (estimate.limit==='lower'?'At least ':'')+value(estimate);
          line('Estimate · '+stars);
        } else if (estimate.description) line('Estimate · '+estimate.description+' stars');
        if (body.system_count) action('Browse '+body.system_count+' systems',()=>run('systems',new URLSearchParams({galaxy:body.id})));
        line(body.satellite_count+' direct satellites in this catalog');
        for (const id of body.satellites) link({kind:'galaxy',name:id,id});
      } else for (const id of body.children) link({kind:body.kind==='star'?'planet':'moon',name:id,id});
    }
    }
    if (body.children && ['planet','star','moon'].includes(body.kind)) action('All measurements',()=>run(kinds[body.kind]+'/'+body.id+'/details'));
    if (body.prompt_url) action('Image prompt',()=>run(body.prompt_url.slice(4)));
    if (body.next_cursor) action('Next page',()=>{
      params.set('cursor',body.next_cursor);
      run(path,params);
    });
  } catch (err) {
    if (!signal.aborted) el('status').textContent=err.message;
  }
}
form.onsubmit=event=>{
  event.preventDefault();
  const params=new URLSearchParams(new FormData(form));
  for (const [key,value] of [...params]) if (!value) params.delete(key);
  run(mode,params);
};
for (const button of document.querySelectorAll('button.chip')) button.onclick=()=>{
  const [path,query]=button.dataset.path.split('?');
  run(path,new URLSearchParams(query));
};
`;
