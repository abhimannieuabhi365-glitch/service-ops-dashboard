const fmt = new Intl.NumberFormat('en-US');
const money = n => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const $ = id => document.getElementById(id);
const filters = ['serviceFilter', 'fromDate', 'toDate', 'search'];
let allServices = [];

function spark(values, color = '#739782', w = 98, h = 37) {
  if (!values.length) return '';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const points = values.map((v, i) => `${(i / Math.max(values.length - 1, 1)) * w},${h - 3 - ((v - min) / span) * (h - 8)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function aggregate(rows) {
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.service)) map.set(r.service, { service:r.service, region:r.region, requests:0, errors:0, cost:0, latencies:[], daily:[] });
    const x=map.get(r.service); x.requests+=r.requests; x.errors+=r.errors;
    if (r.cost_usd >= 0) x.cost+=r.cost_usd;
    if (r.p95_ms != null) x.latencies.push(r.p95_ms);
    x.daily.push(r);
  }
  return [...map.values()].map(x => ({...x, errorRate:x.errors/x.requests, latency:x.latencies.length?x.latencies.reduce((a,b)=>a+b,0)/x.latencies.length:null})).sort((a,b)=>b.errorRate-a.errorRate);
}
function setSpark(id, values, color) { $(id).innerHTML=spark(values,color); }
function renderTrend(rows) {
  return spark(rows.map(r=>r.errors/r.requests), '#83a18c', 92, 28);
}
function renderTable(rows) {
  const services=aggregate(rows);
  $('recordCount').textContent=`${services.length} SERVICES · ${rows.length} DAILY RECORDS`;
  $('empty').hidden=services.length!==0;
  $('serviceRows').innerHTML=services.map(s=>`<tr>
    <td><div class="service-cell"><span class="service-icon">${s.service.slice(0,1).toUpperCase()}</span>${s.service}</div></td>
    <td class="region">${s.region}</td><td class="num">${fmt.format(s.requests)}</td>
    <td><span class="rate ${s.errorRate>=.008?'high':''}"><i class="mini-dot"></i>${(s.errorRate*100).toFixed(2)}%</span></td>
    <td class="latency ${s.latency==null?'na':''}">${s.latency==null?'—':`${Math.round(s.latency)} ms`}</td><td class="cost">${money(s.cost)}</td>
    <td class="trend">${renderTrend(s.daily)}</td><td class="row-arrow">›</td></tr>`).join('');
}
async function load() {
  const params=new URLSearchParams();
  if ($('serviceFilter').value) params.set('service',$('serviceFilter').value);
  if ($('fromDate').value) params.set('from',$('fromDate').value);
  if ($('toDate').value) params.set('to',$('toDate').value);
  if ($('search').value.trim()) params.set('q',$('search').value.trim());
  const response=await fetch(`/api/usage?${params}`), payload=await response.json(), rows=payload.data;
  if (!allServices.length) {
    allServices=payload.services;
    $('serviceFilter').innerHTML='<option value="">All services</option>'+allServices.map(s=>`<option value="${s}">${s}</option>`).join('');
  }
  const requests=rows.reduce((a,r)=>a+r.requests,0), errors=rows.reduce((a,r)=>a+r.errors,0), cost=rows.reduce((a,r)=>a+Math.max(r.cost_usd,0),0);
  const byDate=new Map(); for(const r of rows){if(!byDate.has(r.date))byDate.set(r.date,{requests:0,errors:0,cost:0});const d=byDate.get(r.date);d.requests+=r.requests;d.errors+=r.errors;d.cost+=Math.max(r.cost_usd,0)}
  const days=[...byDate.values()];
  $('requests').textContent=fmt.format(requests); $('requestCaption').textContent=`${rows.length} daily records in view`;
  $('errorRate').textContent=requests?`${(errors/requests*100).toFixed(2)}%`:'—';
  $('errorCaption').textContent=errors?`${fmt.format(errors)} failed requests`:'Weighted by request volume';
  $('errorDot').className=`foot-dot ${errors/Math.max(requests,1)>=.008?'':'green'}`;
  $('cost').textContent=money(cost); $('costCaption').textContent=payload.quality.invalidCosts?`Excludes ${payload.quality.invalidCosts} negative charge`:'Valid daily charges only';
  setSpark('requestSpark',days.map(d=>d.requests),'#7898a8');
  setSpark('errorSpark',days.map(d=>d.errors/Math.max(d.requests,1)),'#d09158');
  setSpark('costSpark',days.map(d=>d.cost),'#739782');
  const serviceStats=aggregate(rows).sort((a,b)=>b.errorRate-a.errorRate);
  const worst=serviceStats[0];
  if(worst){$('signalText').innerHTML=`<b>${worst.service}</b> has the highest observed error rate at <b>${(worst.errorRate*100).toFixed(2)}%</b>. Check its recent failures before the next deploy.`;$('signalMeta').textContent=`${fmt.format(worst.errors)} ERRORS`}
  else{$('signalText').textContent='No service data in this date range.';$('signalMeta').textContent='—'}
  renderTable(rows);
  $('updated').textContent=`UPDATED ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`;
  if(payload.quality.missingLatency) $('latencyNote')?.remove();
}
let debounce;
filters.forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{clearTimeout(debounce);debounce=setTimeout(load, id==='search'?180:0)}));
$('reset').addEventListener('click',()=>{$('serviceFilter').value='';$('fromDate').value='2026-10-01';$('toDate').value='2026-10-30';$('search').value='';load()});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('search').focus()}});
$('today').textContent=new Date().toLocaleDateString('en-US',{weekday:'short',month:'short',day:'2-digit',year:'numeric'}).toUpperCase();
load().catch(e=>{$('signalText').textContent='Could not load service data. Start the local server and refresh.';console.error(e)});
