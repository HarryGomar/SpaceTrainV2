import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { profile } from '../../data/profile';
import { homeProjects } from '../Home/homeProjects';
import {ProfileHeader,TalkList} from '../Home/Profile';
import './Tldr.css';

const selectedProjects = [
    {id:39,summary:'Freelance design and prototyping for a restaurant booking app.'},
    { id: 7, summary: 'Built an NLP pipeline to map citations between Mexican laws.' },
    { id: 32, summary: 'Organized document collections into topic hierarchies.' },
    { id: 16, summary: 'Built a system to compare candidate ATM locations in Mexico.' },
    { id: 10, title: 'Player2Vec', summary: 'Used a transformer to learn representations of football players and events.' },
    { id: 30, summary: 'Used census data to identify where formalization policies could help.' },
    { id: 14, summary: 'Matched street names from scanned route records to OpenStreetMap.' },
    { id: 34, summary: 'Mapped campus rooms and linked faculty to publications and research topics.' },
];

const projectTitles = new Map(homeProjects.map(project => [project.id, project.title]));
const projectLinkState = { returnTo: '/tldr' };

export default function Tldr() {
    useEffect(() => {
        document.title = `${profile.name} · TLDR`;
    }, []);

    const { publication } = profile;

    return (
        <main className="tldr-page">
            <div className="tldr-content">
                <ProfileHeader summary/>

                <section>
                    <h2>Positions</h2>
                    <ul>
                        {[...profile.current,...profile.background,...profile.earlier].map(({ organization, role, dates, url }) => (
                            <li key={organization}>
                                <strong>{role}</strong>, {url ? <a href={url}>{organization}</a> : organization}
                                {dates&&<span className="tldr-meta"> · {dates}</span>}
                            </li>
                        ))}
                    </ul>
                </section>

                <section><h2>Education</h2><p>{profile.education.qualification}, {profile.education.institution}</p></section><section>
                    <h2>Selected projects</h2>
                    <ul>
                        {selectedProjects.map(({ id, title, summary }) => (
                            <li key={id}>
                                <Link to={`/projects/${id}`} state={projectLinkState}>{title ?? projectTitles.get(id)}</Link>. {summary}
                            </li>
                        ))}
                        <li><a href="/art-atlas/">Art Atlas</a>. An interactive study of painting preferences.</li>
                    </ul>
                </section>

                <section>
                    <h2>Publications</h2>
                    <p><a href={publication.url}>{publication.title}</a></p>
                    <p className="tldr-meta">{publication.authors}</p>
                    <p className="tldr-meta">{publication.shortVenue}</p>
                </section>

                <TalkList/>

                <section>
                    <h2>Teaching</h2>
                    <p><Link to="/projects/31" state={projectLinkState}>MIT IAP and MIT Sloan</Link>. {profile.teaching}</p>
                </section>

                <section>
                    <h2>Recognition</h2>
                    <ul>
                        {profile.recognition.map(item => <li key={item}>{item}</li>)}
                    </ul>
                </section>
            </div>
        </main>
    );
}
