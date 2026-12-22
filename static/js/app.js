const $ = (id) => document.getElementById(id);
const api = async (url, opts = {}) => {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};
const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([key, value]) => {
    if (key === 'className') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'style' && typeof value === 'string') node.setAttribute('style', value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  });
  kids.flat().filter(k => k !== null && k !== undefined && k !== false).forEach(k => node.append(k instanceof Node ? k : document.createTextNode(String(k))));
  return node;
};
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const imageStyle = url => `background-image:linear-gradient(0deg,rgba(0,0,0,.58),transparent 70%),url("${String(url || '').replaceAll('"','%22')}")`;
let allPlaces = [];
let allItineraries = [];

function fillSelect(select, values) {
  values.forEach(value => select.append(el('option', {
    value: value.id ?? value,
    textContent: value.name ?? value
  })));
}
function renderDestinationCards(list, target) {
  const box = $(target);
  if (!box) return;
  box.replaceChildren();
  if (!list.length) {
    box.append(el('p', {className:'empty-state', textContent:'No destinations found. Try changing your filters.'}));
    return;
  }
  list.forEach(place => {
    const photo = el('div', {className:'destination-photo', style:imageStyle(place.photo_url)});
    photo.append(el('span',{className:'photo-tag',textContent:place.category || 'Uttarakhand'}));
    const info = el('div',{className:'destination-info'});
    info.append(
      el('h3',{textContent:place.name}),
      el('p',{textContent:(place.nearby || place.district || 'Explore local highlights').split('·').slice(0,2).join(' · ')}),
      el('span',{className:'card-budget',textContent:`${money(place.budget_min)}–${money(place.budget_max)} / person`})
    );
    const open = () => openModal(place);
    const card = el('article',{className:'destination-card',tabIndex:0,role:'button','aria-label':`Explore ${place.name}`,onclick:open});
    card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
    card.append(photo,info,el('span',{className:'card-arrow',textContent:'→','aria-hidden':'true'}));
    box.append(card);
  });
}
function renderItineraries(items) {
  const grid = $('itineraryGrid');
  if (!grid) return;
  grid.replaceChildren();
  items.forEach(trip => {
    const photo = el('div',{className:'itinerary-photo',style:imageStyle(trip.photo_url)});
    photo.append(el('span',{className:'duration',textContent:trip.duration}));
    const info = el('div',{className:'itinerary-info'});
    info.append(
      el('h3',{textContent:trip.title}),
      el('p',{textContent:trip.description}),
      el('div',{className:'itinerary-stops',textContent:(trip.stops || []).slice(0,3).join(' · ')}),
      el('div',{className:'itinerary-bottom'},
        el('strong',{textContent:`${money(trip.budget_min)}–${money(trip.budget_max)}`}),
        el('button',{className:'btn primary',type:'button',textContent:'View Plan →',onclick:()=>showItinerary(trip)})
      )
    );
    grid.append(el('article',{className:'itinerary-card'},photo,info));
  });
}
function openDialog() { const d=$('modal'); if(d && !d.open) d.showModal(); }
function closeDialog() { const d=$('modal'); if(d?.open) d.close(); }
function openModal(place) {
  const rows = [
    ['District',place.district],['Altitude',`${Number(place.altitude_m || 0).toLocaleString('en-IN')} m`],
    ['Estimated budget',`${money(place.budget_min)}–${money(place.budget_max)} per person`],
    ['Best seasons',(place.seasons || []).join(', ')],['Activities',(place.activities || []).join(', ')],
    ['Nearby attractions',place.nearby]
  ];
  $('modalBody').replaceChildren(
    el('p',{className:'kicker',textContent:place.category || 'DESTINATION GUIDE'}),
    el('h3',{textContent:place.name}),el('p',{textContent:place.description}),
    el('dl',{},rows.flatMap(([key,value])=>[el('dt',{textContent:key}),el('dd',{textContent:value || '—'})])),
    el('div',{className:'modal-actions'},
      el('button',{className:'btn primary',type:'button',textContent:'Check live weather',onclick:()=>loadWeather(place.name)}),
      el('a',{className:'btn pale',href:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name+' Uttarakhand')}`,target:'_blank',rel:'noopener',textContent:'Open map ↗'})
    ),
    el('p',{id:'weatherOut',className:'weather-out',textContent:'Live weather is available when you press “Check live weather”.'})
  );
  openDialog();
}
function showItinerary(trip) {
  $('modalBody').replaceChildren(
    el('p',{className:'kicker',textContent:trip.duration}),
    el('h3',{textContent:trip.title}),el('p',{textContent:trip.description}),
    el('p',{textContent:`Suggested route: ${trip.route}`}),
    el('h4',{textContent:'Your nearby stops'}),
    el('ol',{},(trip.stops || []).map(stop=>el('li',{textContent:stop}))),
    el('p',{className:'modal-price',textContent:`Estimated budget: ${money(trip.budget_min)}–${money(trip.budget_max)} per person`}),
    el('p',{className:'weather-out',textContent:'Planning estimate only. Transport origin, season, stay and activities affect final cost.'})
  );
  openDialog();
}
async function loadWeather(name) {
  const out=$('weatherOut');
  if (!out) return;
  out.textContent='Fetching current weather…';
  try {
    const data=await api('/api/weather?place='+encodeURIComponent(name));
    const c=data.current || {};
    out.textContent=`${name}: ${c.temperature_2m}°C, feels like ${c.apparent_temperature}°C, humidity ${c.relative_humidity_2m}%, wind ${c.wind_speed_10m} km/h. ${data.note || ''}`;
  } catch(error) { out.textContent=error.message; }
}
function renderResults(list,title) {
  $('resultsTitle').textContent=title;
  $('status').textContent=list.length ? `${list.length} destination${list.length===1?'':'s'} found.` : 'No destinations match. Try another budget or fewer activities.';
  renderDestinationCards(list,'results');
}
function readPrefs() {
  return {
    category:$('category').value,budget:$('budget').value,season:$('season').value,
    activities:[...document.querySelectorAll('#activities input:checked')].map(input=>input.value)
  };
}
function applyPrefs(prefs) {
  $('category').value=prefs.category || '';
  $('budget').value=prefs.budget || '';
  $('season').value=prefs.season || '';
  document.querySelectorAll('#activities input').forEach(input=>input.checked=(prefs.activities || []).includes(input.value));
}
async function loadHistory() {
  try {
    const items=await api('/api/history');
    $('historyBox').hidden=!items.length;
    $('history').replaceChildren(...items.map(item=>{
      const label=[item.prefs.category,item.prefs.budget,item.prefs.season,...(item.prefs.activities || [])].filter(Boolean).join(' · ') || 'All preferences';
      return el('li',{},el('button',{type:'button',textContent:label,title:`${item.count} results`,onclick:()=>{applyPrefs(item.prefs);recommend(item.prefs);}}));
    }));
  } catch(error) { console.warn('Search history unavailable:',error); }
}
async function recommend(prefs) {
  $('status').textContent='Finding destinations for your trip…';
  try {
    const data=await api('/api/recommend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(prefs)});
    renderResults(data.results || [],'Recommended for your trip');
    await loadHistory();
    $('resultsTitle').scrollIntoView({behavior:'smooth',block:'start'});
  } catch(error) { $('status').textContent=error.message; }
}
async function runSearch(query) {
  try {
    const found=await api('/api/destinations?q='+encodeURIComponent(query || ''));
    renderResults(found,query ? `Search results for “${query}”` : 'All Uttarakhand destinations');
    $('destinations').scrollIntoView({behavior:'smooth',block:'start'});
  } catch(error) { $('status').textContent=error.message; }
}
async function init() {
  const [meta,places,itineraries]=await Promise.all([
    api('/api/meta'),api('/api/destinations'),api('/api/itineraries')
  ]);
  allPlaces=places; allItineraries=itineraries;
  fillSelect($('category'),meta.categories);
  fillSelect($('budget'),meta.budgets);
  fillSelect($('season'),meta.seasons);
  fillSelect($('src'),meta.places);
  fillSelect($('dst'),meta.places);
  if(meta.places.length>1) $('dst').selectedIndex=1;
  $('activities').replaceChildren(...meta.activities.map(activity=>
    el('label',{},el('input',{type:'checkbox',value:activity}),el('span',{textContent:activity}))
  ));
  const order=['Nainital','Ranikhet','Almora','Mussoorie','Auli','Jim Corbett National Park'];
  const featured=order.map(name=>places.find(place=>place.name===name)).filter(Boolean);
  renderDestinationCards(featured,'featured');
  renderResults(places,'Explore the hills');
  renderItineraries(itineraries);
  await loadHistory();
}
$('prefForm')?.addEventListener('submit',event=>{event.preventDefault();recommend(readPrefs());});
$('prefForm')?.addEventListener('reset',()=>setTimeout(()=>renderResults(allPlaces,'All Uttarakhand destinations'),0));
// Draw the suggested road and animate a small SVG car along the exact same path.
// The route points come from the Flask/Dijkstra API; each point is a destination stop.
function renderAnimatedRoute(route) {
  const out = $('routeOut');
  const stops = (route.path || [])
    .map(stop => typeof stop === 'string' ? { name: stop } : stop)
    .filter(stop => stop.name);

  if (!stops.length) {
    out.textContent = 'No connected road route was found for these destinations.';
    return;
  }

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 300');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Animated road route from ${stops[0].name} to ${stops[stops.length - 1].name}`);
  svg.classList.add('route-map-svg');

  // Small helper to create SVG shapes safely (no HTML strings are injected).
  const add = (tag, attrs, parent = svg, text = '') => {
    const node = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  };

  // Spread each stop across the map, then join them with a smooth mountain-road curve.
  const points = stops.map((stop, i) => ({
    x: 75 + i * (850 / Math.max(1, stops.length - 1)),
    y: 150 + Math.sin(i * 1.35) * 48 + (i % 2 ? 15 : -8)
  }));

  // Quadratic curves make the road look like a winding route instead of sharp zig-zags.
  let roadPath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];
    const midX = (previous.x + current.x) / 2;
    const midY = (previous.y + current.y) / 2;
    roadPath += ` Q ${previous.x} ${previous.y} ${midX} ${midY}`;
    if (i === points.length - 1) roadPath += ` T ${current.x} ${current.y}`;
  }

  // Layered road: soft outer shoulder, dark asphalt, then animated centre markings.
  add('path', { d: roadPath, fill: 'none', stroke: '#a9c0b2', 'stroke-width': 43, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'road-edge' });
  add('path', { d: roadPath, fill: 'none', stroke: '#294b42', 'stroke-width': 31, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'road-surface' });
  add('path', { d: roadPath, fill: 'none', stroke: '#f8d78c', 'stroke-width': 3, 'stroke-dasharray': '15 15', 'stroke-linecap': 'round', class: 'road-center' });
  add('path', { d: roadPath, fill: 'none', stroke: '#ffffff', 'stroke-width': 2, 'stroke-dasharray': '2 22', 'stroke-linecap': 'round', class: 'road-glint' });

  // Add a pin and readable label for every destination, including places between start and end.
  points.forEach((point, i) => {
    const isFirst = i === 0;
    const isLast = i === points.length - 1;
    add('circle', { cx: point.x, cy: point.y, r: isFirst || isLast ? 19 : 13, fill: isFirst ? '#f2bd62' : isLast ? '#f27d65' : '#f4f0e8', stroke: '#fff', 'stroke-width': 4, class: 'route-stop' });
    add('circle', { cx: point.x, cy: point.y, r: 4, fill: '#173e35' });
    const labelY = point.y + (i % 2 === 0 ? -34 : 48);
    const label = stops[i].name;
    const labelNode = add('text', { x: point.x, y: labelY, 'text-anchor': 'middle', class: 'route-stop-label' }, svg, label.length > 19 ? `${label.slice(0, 17)}…` : label);
    if (isFirst || isLast) labelNode.classList.add('route-stop-label--major');
  });

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // The invisible guide path is the track. animateMotion keeps the car on every bend and stop.
    const guide = add('path', { id: 'journeyPath', d: roadPath, fill: 'none', stroke: 'none', 'aria-hidden': 'true' });
    const car = add('g', { class: 'route-car', 'aria-label': 'Moving car' });
    // Draw the car as vector shapes so it stays crisp on desktop and mobile.
    add('ellipse', { cx: 0, cy: 13, rx: 27, ry: 6, fill: '#102d27', opacity: '.22' }, car);
    add('path', { d: 'M -28 2 L -23 -9 Q -19 -17 -8 -17 L 12 -17 Q 20 -17 25 -7 L 31 -2 Q 35 1 33 8 L 28 11 L -27 11 Q -33 9 -28 2 Z', fill: '#f4a340', stroke: '#713f1e', 'stroke-width': 2 }, car);
    add('path', { d: 'M -15 -15 L -8 -15 L -8 -5 L -23 -5 Z M -4 -15 L 11 -15 Q 17 -14 21 -5 L -4 -5 Z', fill: '#d9f1ef', stroke: '#47716a', 'stroke-width': 1.5 }, car);
    add('path', { d: 'M -26 2 L -31 2 L -31 -3 L -25 -5 M 29 1 L 34 1 L 34 5 L 30 6', fill: '#ffe7a8', stroke: '#713f1e', 'stroke-width': 1 }, car);
    [-18, 20].forEach(x => {
      add('circle', { cx: x, cy: 10, r: 6, fill: '#182522', stroke: '#d7ded8', 'stroke-width': 2 }, car);
      add('circle', { cx: x, cy: 10, r: 2, fill: '#aab8b0' }, car);
    });
    const motion = add('animateMotion', {
      dur: `${Math.max(9, stops.length * 2.8)}s`,
      repeatCount: 'indefinite',
      rotate: 'auto',
      calcMode: 'paced'
    }, car);
    add('mpath', { href: '#journeyPath' }, motion);
  } else {
    // Keep a static car visible for visitors who prefer reduced motion.
    add('text', { class: 'route-car route-car-static', 'font-size': 38, 'text-anchor': 'middle', x: points[0].x, y: points[0].y - 26 }, svg, '🚙');
  }

  const head = el('div', { className: 'route-result-head' },
    el('div', {}, el('span', { className: 'route-live-dot' }), el('strong', { textContent: 'Your scenic journey' }), el('small', { textContent: 'LIVE CAR JOURNEY · MOUNTAIN ROAD' })),
    el('span', { className: 'route-live-pill', textContent: 'ROUTE READY' }));
  const stats = el('div', { className: 'route-stats' },
    el('div', {}, el('span', { textContent: 'TOTAL DISTANCE' }), el('strong', { textContent: `${route.distance_km} km` })),
    el('div', {}, el('span', { textContent: 'EST. DRIVE TIME' }), el('strong', { textContent: `${route.approx_hours} hrs` })),
    el('div', {}, el('span', { textContent: 'STOPS ON THE WAY' }), el('strong', { textContent: String(stops.length) })));
  const strip = el('div', { className: 'route-stop-strip' }, ...stops.map((stop, i) =>
    el('span', { className: 'route-stop-chip' }, el('b', { textContent: String(i + 1).padStart(2, '0') }), el('span', { textContent: stop.name }))));
  out.replaceChildren(el('div', { className: 'route-journey-card' }, head,
    el('div', { className: 'route-map-wrap' }, svg), stats,
    el('div', { className: 'route-strip-label', textContent: 'YOUR ROUTE · STOP BY STOP' }), strip,
    el('p', { className: 'route-disclaimer', textContent: 'The moving car is a visual animation along the suggested road network. Distance and driving time are approximate, not live navigation directions.' })));
}
$('routeForm')?.addEventListener('submit',async event=>{
  event.preventDefault();const out=$('routeOut');
  out.replaceChildren(el('div',{className:'route-loading'},el('span',{className:'route-spinner'}),el('span',{textContent:'Mapping the mountain roads…'})));
  try {
    const route=await api(`/api/route?src=${encodeURIComponent($('src').value)}&dst=${encodeURIComponent($('dst').value)}`);
    renderAnimatedRoute(route);
  } catch(error) { out.replaceChildren(el('p',{className:'route-error',textContent:error.message})); }
});
$('undo')?.addEventListener('click',async()=>{try{await api('/api/history/undo',{method:'POST'});await loadHistory();}catch(error){$('status').textContent=error.message;}});
$('closeModal')?.addEventListener('click',closeDialog);
$('modal')?.addEventListener('click',event=>{if(event.target===$('modal'))closeDialog();});
$('menuToggle')?.addEventListener('click',()=>{
  const menu=$('navLinks');const open=menu.classList.toggle('open');
  $('menuToggle').setAttribute('aria-expanded',String(open));
});
$('navLinks')?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
  $('navLinks').classList.remove('open');$('menuToggle')?.setAttribute('aria-expanded','false');
}));
$('searchToggle')?.addEventListener('click',()=>{$('searchForm').hidden=!$('searchForm').hidden;if(!$('searchForm').hidden)$('siteSearch').focus();});
$('searchForm')?.addEventListener('submit',event=>{event.preventDefault();runSearch($('siteSearch').value.trim());$('searchForm').hidden=true;});
init().catch(error=>{
  $('status').textContent='Could not load the travel data. Make sure Flask is running and refresh the page. '+error.message;
  $('featured').replaceChildren(el('p',{className:'error-state',textContent:'Destination data could not load. Check that the Flask server is running.'}));
});
