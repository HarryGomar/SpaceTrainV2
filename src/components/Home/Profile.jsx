import React, {useLayoutEffect} from 'react'
import {Link, useLocation} from 'react-router-dom'
import {profile,talkYears} from '../../data/profile'
import {topics} from './homeProjects'
import TldrToggle from '../Tldr/TldrToggle'

// One header for both routes. Only the body changes width in the short view.
export function ProfileHeader({summary=false}) {
  const {hash}=useLocation()
  useLayoutEffect(()=>{
    if(hash==='#writing') document.getElementById('writing')?.scrollIntoView()
  },[hash])
  return <header className="profile-header">
    <h1>{profile.name}</h1>
    <nav aria-label="Profile links">
      <a href={'mailto:'+profile.email}>{profile.email}</a>
      <a href="/home/harry-gomar-cv.pdf" download="Rafael Harry Gomar Dawson - CV.pdf">CV <small>PDF</small></a>
      <a href={profile.github} target="_blank" rel="noopener noreferrer">GitHub</a>
      {summary?<Link to="/#writing">Writing</Link>:<a href="#writing">Writing</a>}
    </nav>
    <Link to="/experience" className="profile-train">
      <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="12" cy="12" r="5.5"/>
        <ellipse cx="12" cy="12" rx="11" ry="3.8" transform="rotate(-32 12 12)"/>
        <circle cx="19.4" cy="4.7" r="1.5" fill="currentColor"/>
      </svg>
      <span>Space Train<span className="train-description"> · 3D portfolio</span></span>
    </Link>
    <TldrToggle enabled={summary}/>
  </header>
}

function Position({job:{organization,role,url,dates}}){
  return <article>
    <h3>{url?<a href={url} target="_blank" rel="noopener noreferrer">{organization}</a>:organization}</h3>
    <p>{role}</p>
    {dates&&dates!=='Present'&&<span>{dates.replace(' to present',' – present')}</span>}
    {organization.startsWith('MAKERS')&&<a href="https://makers.itam.mx/proyectos" className="makers-work" target="_blank" rel="noopener noreferrer">Computer Science projects ↗</a>}
  </article>
}

export function ProfileOverview(){
  return <div className="positions" id="profile">
    <section>
      <h2>Now</h2>
      {profile.current.map(job=><Position key={job.organization} job={job}/>)}
    </section>
    <section>
      <h2>Background</h2>
      {profile.background.map(job=><Position key={job.organization} job={job}/>)}
      <article><h3>{profile.education.institution}</h3><p>{profile.education.qualification}</p></article>
    </section>
  </div>
}

export function TalkList({openRecord}){
  return <section className="home-seminars" id="talks">
    <h2>Seminars and talks</h2>
    {[...talkYears].map(([year,groups])=><div key={year} className="talk-year">
      <time dateTime={year}>{year}</time>
      <ul className="talks-list" aria-label={'Talks in '+year}>
        {[...groups].map(([title,events])=>
        <li key={title}>
          <h3>{title}</h3>
          {events.map(talk=><div key={talk.index} className="talk-venue">
            {openRecord?
              <button onClick={()=>openRecord({kind:'seminar',id:'seminar-'+talk.index})}
                aria-label={title+' · '+talk.venue}>{talk.venue}</button>:
              talk.seriesUrl?<a href={talk.seriesUrl}>{talk.venue}</a>:talk.venue}
            {!openRecord&&talk.poster&&<> · <a href={talk.poster} target="_blank" rel="noopener noreferrer">Poster</a></>}
          </div>)}
        </li>)}
      </ul>
    </div>)}
  </section>
}


export function Research({controller,projects,open}){
  const projectLink=id=><button className="home-link" key={id} onClick={()=>open(id)}>
    {projects.find(project=>project.id===id).title}
  </button>
  function goToTopic(id){
    controller.current.highlightTopic(id)
    requestAnimationFrame(()=>{
      const topic=document.querySelector('.map-study [data-topic-id="'+id+'"]')
      topic?.focus({preventScroll:true})
      topic?.closest('.map-study').scrollIntoView({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    })
  }
  return <section className="interests" aria-label="Research themes">
      <h2>Research</h2>
      {topics.filter(topic=>topic.research).map(topic=>
        <article key={topic.id}>
          <h3><button title="Show on the map" onClick={()=>goToTopic(topic.id)}>{topic.name}</button></h3>
          <p>{topic.summary}</p>
          <div className="reading-links">{topic.highlights.map(projectLink)}
            {topic.id==='nlp'&&<a className="home-link" href={profile.publication.url}>ICITS 2025 paper</a>}
            {topic.id==='data-science'&&<button className="home-link" onClick={()=>goToTopic('geospatial')}>Geospatial projects ↗</button>}
          </div>
        </article>)}
    </section>
}
