import React,{useEffect,useState as use,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {geoPath,geoEquirectangular,geoContains,geoIdentity} from 'd3-geo'
import {feature} from 'topojson-client'
import topo from 'world-atlas/countries-110m.json'
import {events,types,regions} from './events.js'
import {measures,measure,timeline} from './model.js'
import './style.css'

const project=geoEquirectangular().scale(480/Math.PI).translate([480,240])
const path=geoPath(project)
const countries=feature(topo,topo.objects.countries).features.filter(c=>c.id)
countries.forEach(c=>c.shape=path(c))
const years=[1000,1100,1200,1279,1300,1400,1492,1500,1530,1600,1650,1700,1715,1783,1800,1815,1878,1880,1900,1914,1920,1930,1938,1945,1960,1994,2000,2010]
const shocks=[[4,12,2,3],[-8,-20,-4,-5],[2,5,1,1]]
const fmt=v=>v==null?'No data':v.toLocaleString('en-US',{maximumFractionDigits:2})
const local=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch{return []}}
function persist(k,a){try{localStorage.setItem(k,JSON.stringify(a))}catch{alert('Browser storage unavailable')}}
function Drawer({close,children}){
 return <div className="veil" onClick={close}><div className="dialog" role="dialog" onClick={a=>a.stopPropagation()}><button className="close" onClick={close}>Close ×</button>{children}</div></div>
}
function Borders({year}){
 const [shapes,set]=use(null)
 useEffect(()=>{
  const ctrl=new AbortController()
  const p=geoPath(geoIdentity().reflectY(true).scale(960/360).translate([480,240]))
  set(null)
  fetch('https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson/world_'+year+'.geojson',{signal:ctrl.signal})
   .then(r=>r.json()).then(d=>set(d.features.map(c=>[p(c),c.properties.NAME])))
   .catch(()=>{if(!ctrl.signal.aborted)set([])})
  return ()=>ctrl.abort()
 },[year])
 return <>{shapes?.length?shapes.map(([d,name],i)=><path key={i} d={d} fill={'hsl('+i*137%360+' 25% 42%)'} stroke="#101e23" strokeWidth=".5"><title>{name}</title></path>):<text x="480" y="220" fill="white" textAnchor="middle">{shapes?'Snapshot unavailable':'Loading historical geography…'}</text>}</>
}
function Narrative({e,premise}){
 const [answer,set]=use('')
 async function ask(){
  set('Generating…')
  try{
   const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:e.title,fact:e.fact,year:e.year,premise})})
   const d=await r.json()
   set(d.text||d.error)
  }catch{set('Use npm start with the Node server and a configured API key.')}
 }
 return <><button onClick={ask} disabled={answer==='Generating…'}>Explore with OpenAI ↗</button><p>Optional. Sends the event and premise to your configured OpenAI account.</p><div style={{whiteSpace:'pre-wrap'}}>{answer}</div></>
}
function App(){
 const [extra,add]=use(local('extra')),[books,save]=use(local('timelines')),[e,select]=use(events[0]),[view,setView]=use('Atlas'),[index,choose]=use(0),[custom,write]=use(''),[run,start]=use(false)
 const [history,load]=use([]),[data,setData]=use({}),[metric,setMetric]=use(0),[year,setYear]=use(2022),[era,setEra]=use(1492),[focus,target]=use('356'),[delta,adjust]=use(shocks[0])
 const [q,query]=use(''),[region,area]=use(''),[type,kind]=use(''),[low,min]=use(1000),[high,max]=use(2026),[modal,show]=use(''),[limit,more]=use(60),[zoom,scale]=use(1),[center,pan]=use([480,240])
 useEffect(()=>{
  for(const [file,set] of [['history',load],['metrics',setData]])fetch('/data/'+file+'.json').then(r=>r.json()).then(set).catch(()=>{})
 },[])
 const all=useMemo(()=>[...events,...extra,...history].sort((a,b)=>a.year-b.year),[history,extra])
 const list=useMemo(()=>all.filter(m=>m.year>=low&&m.year<=high&&(!type||m.type===type)&&(!region||m.region===region)&&[m.title,m.year,m.place,m.fact,m.id].join(' ').toLowerCase().includes(q.toLowerCase())),[all,q,type,region,low,high])
 const choice=e.options[index]||[custom.trim()]
 const rows=data[year]
 const selected=countries.find(c=>c.id===focus)
 const before=measure(rows?.[focus],metric),after=measure(rows?.[focus],metric,delta,year>e.year?1:0)
 function reset(){area('');kind('');min(1000);max(2026);query('');more(60)}
 function pick(m){
  if(!m)return
  select(m);choose(0);write('');start(false);show('');setView('Atlas');scale(1);pan([480,240])
  const country=countries.find(c=>geoContains(c,[m.x,m.y]))
  target((['356','276','250'][m.id]||country?.id||''))
  adjust(shocks[m.id]||[0,0,0,0])
  setEra(years.filter(y=>y<=m.year).at(-1))
 }
 function bookmark(){
  const updated=[{id:e.id,index,custom,focus,delta,year,metric,title:choice[0]},...books]
  persist('timelines',updated);save(updated);show('Saved')
 }
 function changeChoice(i){
  choose(i);start(false)
  adjust(i>=e.options.length?[0,0,0,0]:(shocks[e.id]||[0,0,0,0]).map(n=>i?-n:n))
 }
 function form(a){
  a.preventDefault()
  const m=Object.fromEntries(new FormData(a.target))
  const event={...m,id:'local-'+Date.now(),year:+m.year,x:+m.x,y:+m.y,options:[[m.premise,m.first,m.later]]}
  const updated=[...extra,event];persist('extra',updated);add(updated);reset();pick(event)
 }
 const visible=useMemo(()=>{
  const cells=new Map()
  for(const m of [...list].sort((a,b)=>Number(typeof a.id==='string')-Number(typeof b.id==='string'))){
    const [x,y]=project([m.x,m.y]),cell=Math.round(x*zoom/16)+'-'+Math.round(y*zoom/16)
    if(!cells.has(cell)||m===e)cells.set(cell,m)
  }
  return [...cells.values()].sort((a,b)=>Number(a===e)-Number(b===e))
 },[list,e,zoom])
 const peak=Math.max(1,...countries.map(c=>measure(rows?.[c.id],metric)||0),after||0)
 function chart(alternate=false){
  const compare=view==='Compare'
  return <svg className="map" viewBox={[center[0]-480/zoom,center[1]-240/zoom,960/zoom,480/zoom].join(' ')} onDoubleClick={a=>{
   const p=new DOMPoint(a.clientX,a.clientY).matrixTransform(a.currentTarget.getScreenCTM().inverse())
   pan([p.x,p.y]);scale(Math.min(10,zoom*2))
  }}>
  {view==='Borders'?<Borders year={era}/>:countries.map(c=>{
   const value=measure(rows?.[c.id],metric,delta,alternate&&c.id===focus&&year>e.year?1:0)
   const ratio=value===null?0:Math.pow(value/peak,.28)
   return <path key={c.id} d={c.shape} fill={compare?(value===null?'#45515d':'hsl('+(188-150*ratio)+' 55% '+(23+45*ratio)+'%)'):'#998563'} stroke={compare&&focus===c.id?'white':'#132632'} strokeWidth={(compare&&focus===c.id?2:.5)/zoom} onClick={()=>compare&&target(c.id)}><title>{c.properties.name}{compare?' · '+fmt(value):''}</title></path>
  })}
  {view==='Atlas'&&visible.map(m=>{
   const [x,y]=project([m.x,m.y])
   return <circle key={m.id} cx={x} cy={y} r={(m===e?8:typeof m.id==='number'?4.8:2.9)/zoom} fill={m===e?'#ff9033':'#ffdd8f'} stroke={m===e?'#fff':'#684b28'} strokeWidth={1/zoom} onClick={()=>pick(m)}><title>{m.year} · {m.title}</title></circle>
  })}
  </svg>
 }
 return <><header><strong>✧ Elsewhen</strong>{['Atlas','Borders','Compare'].map(v=><button key={v} className={v===view?'on':''} onClick={()=>setView(v)}>{v}</button>)}<button onClick={()=>show('Saved')}>Saved ({books.length})</button></header>
 <main><section><div className="bar">
 <button onClick={()=>show('Find')}>Search {list.length.toLocaleString()} events</button>
 <select aria-label="Region" value={region} onChange={a=>area(a.target.value)}><option value="">All regions</option>{[...regions,'Unassigned'].map(v=><option key={v}>{v}</option>)}</select>
 <select aria-label="Category" value={type} onChange={a=>kind(a.target.value)}><option value="">All categories</option>{types.map(v=><option key={v}>{v}</option>)}</select>
 <button onClick={()=>show('Add')}>+ Event</button><button onClick={reset}>Clear</button></div>
 <div className="center">
 {view==='Compare'?<>
 <div className="bar"><select aria-label="Indicator" value={metric} onChange={a=>setMetric(+a.target.value)}>{measures.map((v,i)=><option key={v} value={i}>{v}</option>)}</select><select value={year} aria-label="Observation year" onChange={a=>setYear(+a.target.value)}>{[1960,1980,2000,2022].map(y=><option key={y}>{y}</option>)}</select></div>
 {rows?<><small>World Bank · {year} · {selected?.properties.name||'Choose a country'}</small>{chart()}<b>Baseline {fmt(before)}</b>{chart(true)}<b>Scenario {fmt(after)} · Δ {before==null||after==null?'—':fmt(after-before)}</b><p>Teal to gold represents low to high on a shared power scale. Gray indicates missing data. Select a country on either map.</p></>:<p>Run npm run ingest, then npm run build and npm start to load World Bank data.</p>}</>:<>
 {view==='Borders'&&<div className="bar"><select aria-label="Border snapshot" value={era} onChange={a=>setEra(+a.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select><a target="_blank" rel="noreferrer" href="https://github.com/aourednik/historical-basemaps">Approximate historical snapshots · A. Ourednik ↗</a></div>}
 {chart()}
 {view==='Atlas'&&<p>{history.length.toLocaleString()} Wikidata events · {events.length} curated · Modern borders. Zoom for more points. Search for overlapping events.</p>}</>}
 <div className="bar"><button onClick={()=>{scale(1);pan([480,240])}}>Reset map</button><button onClick={()=>{pan(project([e.x,e.y]));scale(Math.min(zoom*2,10))}}>Zoom to event +</button><button onClick={()=>scale(Math.max(1,zoom/2))}>−</button></div>
 </div>
 <footer><div className="bar">From <input type="number" value={low} min="1000" max="2026" onChange={a=>min(+a.target.value)}/> to <input type="number" value={high} min="1000" max="2026" onChange={a=>max(+a.target.value)}/><button disabled={!list.length} onClick={()=>pick(list[Math.floor(Math.random()*list.length)])}>Surprise me</button></div>
 <input aria-label="Nearest event" type="range" min="1000" max="2026" value={e.year} disabled={!list.length} onChange={a=>pick(list.reduce((p,m)=>Math.abs(m.year-a.target.value)<Math.abs(p.year-a.target.value)?m:p))}/>
 <div className="bar"><span>1000</span><strong>{e.year}</strong><span>2026</span></div></footer></section>
 <aside><div className="scene" style={{backgroundPosition:['left top','right top','left bottom'][e.id]||'right bottom'}}/>
 <article><small>{e.year} · {e.type} · {e.place}</small><h1>{e.title}</h1><p>{e.fact}</p>{e.source&&<a href={e.source} target="_blank" rel="noreferrer">Wikidata · {e.id} ↗</a>}
 {view==='Compare'?<>
 <h2>Scenario assumptions</h2><p>{choice[0]||'Choose an outcome on the Atlas tab.'}</p>
 <select aria-label="Affected country" value={focus} onChange={a=>target(a.target.value)}><option value="">Choose country</option>{[...countries].sort((a,b)=>a.properties.name.localeCompare(b.properties.name)).map(c=><option key={c.id} value={c.id}>{c.properties.name}</option>)}</select>
 {['Population %','GDP %','Life expectancy in years','Urban share in percentage points'].map((v,i)=><label key={v}>{v} · {delta[i]}<input type="range" min={i===2?-15:-50} max={i===2?15:50} value={delta[i]} onChange={a=>adjust(delta.map((n,j)=>i===j?+a.target.value:n))}/></label>)}
 <p>{year<=e.year?'The selected year precedes or coincides with the event. No effect applied.':'These are illustrative, editable changes in one country. They are not forecasts. All other countries stay constant.'}</p>
 <button disabled={!choice[0]} onClick={bookmark}>Save comparison</button></>:run?<><button onClick={()=>start(false)}>← Edit premise</button>
 <h2>Speculative timeline</h2>{timeline(e,choice).map(([y,t])=><div className="step" key={y}><b>{y}</b><p>{t}</p></div>)}
 <button className="primary" onClick={()=>setView('Compare')}>Compare indicators →</button><button onClick={bookmark}>Save timeline</button>
 <Narrative key={e.id+choice[0]} e={e} premise={choice[0]}/></>:<>
 <h2>Change history</h2>{[...e.options,['Write your own outcome']].map(([s],i)=><button key={i} className={i===index?'on':''} onClick={()=>changeChoice(i)}>{s}</button>)}
 {index===e.options.length&&<textarea maxLength="450" value={custom} onChange={a=>write(a.target.value)} placeholder="What changes?"/>}
 <button className="primary" disabled={!choice[0]} onClick={()=>start(true)}>Run simulation →</button>
 <p>Short scenarios use written or category-based effects. Choose OpenAI after running to interpret free text.</p></>}
 </article></aside></main>
 {modal&&<Drawer close={()=>show('')}><h2>{modal} events</h2>
 {modal==='Find'?<><input autoFocus placeholder="Search within filters" value={q} onChange={a=>{query(a.target.value);more(60)}}/><p>{list.length} matches</p>{list.slice(0,limit).map(m=><button key={m.id} onClick={()=>pick(m)}>{m.year} · {m.title}</button>)}{list.length>limit&&<button onClick={()=>more(limit+60)}>More</button>}</>:modal==='Saved'?<>{!books.length&&<p>No saved scenarios in this browser.</p>}{books.map((b,i)=><div key={i}><button disabled={!all.some(m=>m.id===b.id)} onClick={()=>{reset();pick(all.find(m=>m.id===b.id));choose(b.index);write(b.custom);target(b.focus);adjust(b.delta);setYear(b.year);setMetric(b.metric);start(true)}}>{b.title} · {b.year}</button><button onClick={()=>{const a=books.filter((_,j)=>i!==j);save(a);persist('timelines',a)}}>Remove</button></div>)}</>:<form onSubmit={form}>
 {['title','place','year','x','y','fact','premise','first','later'].map((k,i)=><label key={k}>{['Event','Place','Year','Longitude','Latitude','Recorded history','Alternate outcome','One year later','Ten years later'][i]}<input name={k} type={i>=2&&i<=4?'number':'text'} min={i===2?1000:i===3?-180:-90} max={i===2?2026:i===3?180:90} step={i===2?1:'any'} required={i<7} maxLength="450"/></label>)}
 <select name="region">{regions.map(r=><option key={r}>{r}</option>)}</select><select name="type">{types.map(t=><option key={t}>{t}</option>)}</select><button className="primary">Add event</button></form>}
 </Drawer>}</>
}
createRoot(document.getElementById('root')).render(<App/>)
