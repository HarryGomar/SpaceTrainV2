import React, {useState, useImperativeHandle, useSyncExternalStore} from 'react'
import {homeProjects, layoutProjectMap, projectInTopic, topicById} from './homeProjects'

const phoneQuery=typeof window.matchMedia==='function'?window.matchMedia('(max-width:760px)'):null
const watchPhone=fn=>{
  phoneQuery?.addEventListener('change',fn)
  return ()=>phoneQuery?.removeEventListener('change',fn)
}
export function usePhoneLayout(){
  return useSyncExternalStore(watchPhone,()=>phoneQuery?.matches??false)
}
const shortTopic = topic => topic.id==='teaching'?'Teaching':topic.label
const place = item => ({left:item.x+'%',top:item.y+'%'})

function Line({from,to,lit,kind=''}) {
  return <line x1={from.x} y1={from.y} x2={to.x} y2={to.y}
    className={kind+(lit?' lit':'')} vectorEffect="non-scaling-stroke"/>
}

// Selected work. The full catalogue remains available below the profile.
const selectedPoints={
  7:[20,55],10:[55,6],11:[5,6],13:[94,27],14:[70,23],16:[70,54],30:[88,56],
  31:[36,62],18:[48,94],28:[12,95],32:[33,21],33:[80,68],34:[52,60],
  35:[33,91],36:[32,41],37:[5,39],38:[92,83],39:[71,95]
}
const phonePoints={7:[17,55],10:[52,6],13:[94,25],14:[68,26],16:[68,56],32:[34,17],36:[20,36],33:[85,67],35:[32,92]}
function selectedLayout(map,phone=false){
  for(const n of map.nodes)[n.x,n.y]=(phone&&phonePoints[n.id])||selectedPoints[n.id]
  for(const hub of map.hubs){
    if(hub.id==='teaching')[hub.x,hub.y]=[22,77]
    if(hub.id==='software')[hub.x,hub.y]=[62,78]
  }
  return map
}
function PhoneMap({projects,onOpen,controller}){
  const [pin,setPin]=useState(null)
  useImperativeHandle(controller,()=>({highlightTopic:setPin}),[])
  const {nodes,hubs,edges}=selectedLayout(layoutProjectMap(projects),true)
  const hubPositions={nlp:[15,19],representation:[45,35],'data-science':[82,11],geospatial:[82,42]}
  for(const hub of hubs)if(hubPositions[hub.id])[hub.x,hub.y]=hubPositions[hub.id]
  const shown=pin==='all'?nodes:nodes.filter(n=>projectInTopic(n,pin))
  const active=id=>pin===id||topicById.get(id)?.parent===pin
  return <section className="map-study phone-map" aria-label="Project map" onKeyDown={e=>{if(e.key==='Escape')setPin(null)}}>
    <div className="map-tools">
      <h2>Projects</h2>
      <button aria-expanded={!!pin} aria-controls="phone-projects" onClick={()=>setPin(pin?null:'all')}>{pin?'Close list':'View all'}</button>
    </div>
    <div className="study-graph home-graph">
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {hubs.filter(h=>h.parent).map(h=><Line key={h.id} from={h} to={hubs.find(t=>t.id===h.parent)} kind="parent"/>)}
        {edges.map(edge=><Line key={edge.project+edge.topic} {...edge} lit={active(edge.topic)}/>)}
      </svg>
      {hubs.map(h=><button key={h.id} className="map-topic" style={place(h)} data-topic-id={h.id}
        aria-controls="phone-projects" aria-pressed={pin===h.id} onClick={()=>setPin(pin===h.id?null:h.id)}>
        <span>{shortTopic(h)}</span>
      </button>)}
      {nodes.map(n=><button key={n.id} style={place(n)} data-project-id={n.id}
        className={'home-graph-node'+(pin!=='all'&&shown.includes(n)?' lit':'')}
        aria-label={n.title} aria-haspopup="dialog" onClick={()=>onOpen(n.id)}><i/></button>)}
    </div>
    <div id="phone-projects" hidden={!pin}>
      <h3 aria-live="polite">{pin==='all'?'All projects':topicById.get(pin)?.name}</h3>
      {shown.map(n=><button key={n.id} onClick={()=>onOpen(n.id)}>{n.title}</button>)}
    </div>
  </section>
}


const projects=homeProjects.filter(p=>selectedPoints[p.id]).map(p=>p.id===28?{...p,topics:['teaching']}:p)
export default function HomeProjectMap({phone,controller,onOpen}){
  const View=phone?PhoneMap:DesktopMap
  return <View projects={projects} controller={controller} onOpen={onOpen}/>
}

function DesktopMap({projects,onOpen,controller}){
  const [pin,setPin]=useState(null)
  const [over,setOver]=useState(null)
  const [indexOpen,setIndexOpen]=useState(false)
  const [labels,setLabels]=useState(false)
  const {nodes,hubs,edges}=selectedLayout(layoutProjectMap(projects))
  const current=pin?null:over
  const project=current?.type==='project'?current.item:null
  const activeTopic=pin??(current?.type==='topic'?current.id:null)
  const reset=()=>{setPin(null);setOver(null)}
  useImperativeHandle(controller,()=>({
    highlightTopic(id){setPin(id);setOver(null);setIndexOpen(false)}
  }),[])
  const selectTopic=id=>{setPin(prev=>prev===id?null:id);setOver(null)}
  const preview=(type,item)=>{
    const enter=()=>setOver({type,id:item.id,item})
    return {
      onPointerEnter:e=>{if(e.pointerType!=='touch')enter()},
      onPointerLeave:()=>setOver(null),
      onFocus:e=>{if(e.currentTarget.matches(':focus-visible'))enter()},
      onBlur:()=>setOver(null)
    }
  }

  return <section className="map-study" aria-label="Project map" onKeyDown={e=>{
    if(e.key==='Escape'){reset();setIndexOpen(false)}
  }}>
    <div className="map-tools">
      <h2>Selected projects</h2>
      <div className="map-options">
        {!indexOpen&&<button className="label-toggle" onClick={()=>setLabels(!labels)} aria-pressed={labels}>{labels?'Fewer labels':'All labels'}</button>}
        <button aria-expanded={indexOpen} onClick={()=>setIndexOpen(!indexOpen)}>{indexOpen?'Map':'List'}</button>
      </div>
    </div>
    {indexOpen?<div className="map-list">{[...projects].sort((a,b)=>a.shortName.localeCompare(b.shortName)).map(item=>
      <button key={item.id} onClick={()=>onOpen(item.id)}><span>{item.title}{item.id===39&&<small> · Freelance</small>}</span><small>{item.years}</small></button>)}</div>:
    <div className="study-graph home-graph" onClick={e=>{if(!e.target.closest('button'))reset()}}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        {hubs.filter(t=>t.parent).map(t=><Line key={t.id} from={t} to={hubs.find(h=>h.id===t.parent)} kind="parent"/>)}
        {edges.map(edge=><Line key={edge.project+edge.topic} {...edge}
          lit={project?edge.project===project.id:activeTopic&&(edge.topic===activeTopic||topicById.get(edge.topic)?.parent===activeTopic)}/>)}
      </svg>
      {hubs.map(h=><button className={'map-topic'+(project&&projectInTopic(project,h.id)?' connected':'')}
        key={h.id} style={place(h)} data-topic-id={h.id}
        aria-pressed={pin===h.id} onClick={()=>selectTopic(h.id)} {...preview('topic',h)}>{shortTopic(h)}</button>)}
      {nodes.map(n=>{
        const marked=project?project.id===n.id:activeTopic&&projectInTopic(n,activeTopic)
        const named=labels||pin&&projectInTopic(n,pin)||[7,32,38,39].includes(n.id)
        return <button key={n.id} style={place(n)} data-project-id={n.id} aria-label={n.title}
          className={'map-point home-graph-node'+(marked?' marked':'')}
          data-side={n.x<16?'left':n.x>84?'right':'middle'} data-named={named}
          data-bottom={n.y>=90} aria-haspopup="dialog"
          onClick={()=>onOpen(n.id)} {...preview('project',n)}>
          <i/><span className="point-title">{n.shortName}</span>
        </button>
      })}
    </div>}
  </section>
}
