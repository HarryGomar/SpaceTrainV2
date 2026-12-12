import React from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter,Route,Routes,useLocation} from 'react-router-dom';
import Home from './Home';
import {homeProjects,layoutProjectMap,projectInTopic,projectsInTopic,relatedRecords,topicById,topics} from './homeProjects';
import originalProjects from '../Projects/projects.json';

function Location(){const location=useLocation();return <output data-testid="location">{location.pathname}</output>;}
function mount(path='/'){
    return render(<MemoryRouter initialEntries={[path]}><Location/><Routes><Route path="/" element={<Home/>}/><Route path="/projects" element={<Home/>}/><Route path="/projects/:id" element={<Home/>}/></Routes></MemoryRouter>);
}
const map=()=>screen.getByRole('region',{name:'Project map'})
const node=id=>map().querySelector('[data-project-id="'+id+'"]')
const hub=id=>map().querySelector('[data-topic-id="'+id+'"]')
beforeEach(()=>{
    HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
    HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
    Element.prototype.scrollIntoView=vi.fn();
});
afterEach(()=>cleanup());

describe('Live academic homepage',()=>{
    it('shows the research themes without an introductory statement, and keeps the archive collapsed',()=>{
        const {container}=mount();
        expect(container.querySelector('.home-statement')).toBeNull();
        const themes=screen.getByRole('region',{name:'Research themes'});
        expect(within(themes).getAllByRole('heading',{level:3}).map(heading=>heading.textContent)).toEqual(topics.filter(topic=>topic.research).map(topic=>topic.name));
        expect(within(themes).getByRole('link',{name:'ICITS 2025 paper'}).getAttribute('href')).toMatch(/^https:\/\/doi.org\//);
        const archive=screen.getByRole('region',{name:'All projects'});
        expect(within(archive).queryAllByRole('link')).toHaveLength(0);
        fireEvent.click(within(archive).getByRole('button',{name:'View all projects'}));
        const links=within(archive).getAllByRole('link');
        expect(links).toHaveLength(originalProjects.length);
        for(const item of originalProjects)expect(links.some(link=>link.getAttribute('href')===`/projects/${item.id}`)).toBe(true);
        expect(container.querySelectorAll('.home-graph-node')).toHaveLength(18);
        expect(container.querySelectorAll('.map-topic')).toHaveLength(6);
        expect(screen.getByRole('link',{name:'Space Train · 3D portfolio'}).getAttribute('href')).toBe('/experience');
        expect(container.querySelector('.profile-header a[download]').getAttribute('href')).toBe('/home/harry-gomar-cv.pdf');
    });
    it('separates the current team, completed work and degree',()=>{
        const {container}=mount()
        const now=container.querySelector('.positions section')
        expect(within(now).getAllByRole('heading',{level:3}).map(n=>n.textContent)).toEqual(['Mantis'])
        expect(screen.getByText('Former coordinator, Makers Code')).toBeTruthy()
        expect(screen.getByText('Aug 2025 – Dec 2026')).toBeTruthy()
        expect(screen.getByText('Computer Engineering graduate')).toBeTruthy()
    })
    it('supports deep links and closes with Escape without hiding the archive',()=>{
        mount('/projects/30');
        const dialog=screen.getByRole('dialog');
        expect(within(dialog).getByRole('heading',{name:'Commercial informality in Mexico'})).not.toBeNull();
        expect(within(dialog).getByText('Geospatial · 2025')).not.toBeNull();
        fireEvent(dialog,new Event('cancel',{cancelable:true}));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('region',{name:'All projects'})).not.toBeNull();
    });
    it('opens talks and image enlargement and handles unknown project URLs',()=>{
        const view=mount();
        fireEvent.click(screen.getByRole('button',{name:/^Player2Vec/}));
        expect(within(screen.getByRole('dialog')).getByRole('heading',{name:/Player2Vec/})).not.toBeNull();
        fireEvent.click(screen.getByRole('button',{name:'Close details'}));
        fireEvent.click(screen.getByRole('button',{name:'Enlarge Point-cloud study'}));
        expect(within(screen.getByRole('dialog')).getByRole('img').getAttribute('src')).toBe('/home/clusters-overview.png');
        view.unmount();
        mount('/projects/999');
        expect(within(screen.getByRole('dialog')).getByRole('heading',{name:'Project not found'})).not.toBeNull();
    });
});

describe('Topic map data',()=>{
    it('gives every project known topics and every topic at least one project',()=>{
        for(const project of homeProjects){
            expect(project.topics.length).toBeGreaterThan(0);
            for(const id of project.topics)expect(topicById.has(id)).toBe(true);
        }
        for(const topic of topics)expect(projectsInTopic(homeProjects,topic.id).length).toBeGreaterThan(0);
        for(const topic of topics.filter(topic=>topic.research))
            for(const id of topic.highlights)expect(projectInTopic(homeProjects.find(project=>project.id===id),topic.id)).toBe(true);
    });
    it('draws one edge per project topic and keeps nodes and hubs apart inside the drawing',()=>{
        const {nodes,hubs,edges}=layoutProjectMap(homeProjects);
        expect(edges).toHaveLength(homeProjects.reduce((sum,project)=>sum+project.topics.length,0));
        expect(new Set(nodes.map(node=>node.id)).size).toBe(homeProjects.length);
        const points=[...nodes,...hubs,...relatedRecords];
        for(const point of points){
            expect(point.x).toBeGreaterThan(4);expect(point.x).toBeLessThan(96);
            expect(point.y).toBeGreaterThan(3);expect(point.y).toBeLessThan(97);
            for(const other of points.filter(other=>other!==point))expect(Math.hypot(point.x-other.x,point.y-other.y)).toBeGreaterThan(10);
        }
    });
});

describe('Selected work',()=>{
    it('opens a project in one click and keeps the topic pinned when closed',()=>{
        mount()
        const before=node(32).style.cssText
        fireEvent.click(hub('nlp'))
        expect(node(32).dataset.named).toBe('true')
        fireEvent.click(node(32))
        expect(screen.getByRole('dialog').textContent).toContain('Hierarchical Topic Modeling (HTM)')
        fireEvent.click(screen.getByRole('button',{name:'Close details'}))
        expect(hub('nlp').getAttribute('aria-pressed')).toBe('true')
        expect(node(32).style.cssText).toBe(before)
        fireEvent.keyDown(hub('nlp'),{key:'Escape'})
        expect(hub('nlp').getAttribute('aria-pressed')).toBe('false')
    })
    it('previews projects without dimming or rearranging the graph',()=>{
        mount()
        const layout=()=>Array.from(map().querySelectorAll('.home-graph-node'),n=>n.style.cssText)
        const before=layout()
        fireEvent.pointerEnter(node(31))
        expect(hub('representation').classList.contains('connected')).toBe(true)
        expect(hub('teaching').classList.contains('connected')).toBe(true)
        fireEvent.pointerLeave(node(31))
        expect(hub('teaching').classList.contains('connected')).toBe(false)
        expect(layout()).toEqual(before)
    })
    it('keeps SEMOVI under geospatial and data science and MIT under both of its topics',()=>{
        mount()
        for(const [topic,id,marked] of [['nlp',14,false],['geospatial',14,true],['data-science',14,true],['teaching',31,true],['representation',31,true]]){
            fireEvent.click(hub(topic))
            expect(node(id).classList.contains('marked')).toBe(marked)
        }
    })
    it('retains a keyboard accessible list and returns from it via a research heading',async()=>{
        mount()
        fireEvent.click(within(map()).getByText('List'))
        expect(within(map()).getByText('Trading Table')).toBeTruthy()
        fireEvent.click(within(screen.getByRole('region',{name:'Research themes'})).getByText('Representation learning'))
        expect(hub('representation').getAttribute('aria-pressed')).toBe('true')
        await new Promise(requestAnimationFrame)
        expect(hub('representation').closest('.map-study').scrollIntoView).toHaveBeenCalled()
    })
    it('opens freelance work and the live art project, omitting retired items from the archive',()=>{
        mount()
        expect(homeProjects.some(p=>[21,23,24,25].includes(p.id))).toBe(false)
        fireEvent.click(node(39))
        expect(screen.getByRole('dialog').textContent).toContain('Freelance')
        fireEvent.click(screen.getByRole('button',{name:'Close details'}))
        fireEvent.click(node(38))
        expect(screen.getByRole('link',{name:'Open Art Atlas'}).getAttribute('href')).toBe('/art-atlas/')
    })
    it('groups talks by year while keeping both November 2024 venues',()=>{
        const {container}=mount()
        expect(Array.from(container.querySelectorAll('#talks time'),n=>n.dateTime)).toEqual(['2026','2025','2024'])
        expect(within(screen.getByRole('list',{name:'Talks in 2024'})).getAllByRole('button')).toHaveLength(2)
        fireEvent.click(screen.getByRole('button',{name:/^Cartografías cognitivas/}))
        const dialog=screen.getByRole('dialog')
        expect(dialog.textContent).toContain('10 Mar 2026')
        expect(within(dialog).getByRole('link',{name:'Ver cartel'}).getAttribute('href')).toContain('cartografias-cognitivas.jpg')
    })
    it('opens the archive from its direct route, grouped by topic, and collapses it again',()=>{
        mount('/projects');
        const archive=screen.getByRole('region',{name:'All projects'});
        expect(within(archive).getAllByRole('link')).toHaveLength(originalProjects.length);
        expect(within(archive).getAllByRole('heading',{level:3}).map(heading=>heading.textContent)).toEqual(topics.map(topic=>topic.name));
        fireEvent.click(within(archive).getByRole('button',{name:'Hide projects'}));
        expect(within(archive).queryAllByRole('link')).toHaveLength(0);
        fireEvent.click(screen.getByRole('button',{name:'View all projects'}));
        expect(within(archive).getAllByRole('link')).toHaveLength(originalProjects.length);
    });
});

 describe('Connected work',()=>{
 it('places football in data science and keeps Tellus connected to software',()=>{
 expect(homeProjects.find(p=>p.id===13).topics).toEqual(['data-science']);
 expect(projectsInTopic(homeProjects,'data-science').map(p=>p.id)).toEqual(expect.arrayContaining([12,13,14,16,30]));
 expect(projectsInTopic(homeProjects,'software').map(p=>p.id)).toContain(16);
 });
 it('keeps one catalogue project and preserves its old experiment URL',()=>{
 const view=mount('/projects/8');
 const dialog=screen.getByRole('dialog');
 expect(homeProjects.filter(project=>[8,15].includes(project.id))).toHaveLength(1);
 expect(within(dialog).getByRole('heading',{name:'Auto-parts catalogue extraction and matching'})).not.toBeNull();
 expect(within(dialog).getByText(/formatted 4 of 10 brand catalogues/)).not.toBeNull();
 view.unmount();
 mount('/projects/30');
 expect(within(screen.getByRole('dialog')).getByRole('link',{name:'Visit project'}).getAttribute('href')).toBe('https://informal-dataton-2025.vercel.app/');
 });

 it('opens the ITAM poster abstract from the project and keeps invited talks out of MIT teaching',()=>{
 const view=mount('/projects/7');
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Seminario Recursivo',exact:true}));
 const dialog=screen.getByRole('dialog');
 expect(within(dialog).getByRole('heading',{name:/Universo de Leyes: Aplicando/})).not.toBeNull();
 expect(within(dialog).getByText(/En un estudio comparativo/)).not.toBeNull();
 expect(within(dialog).getByText('14 Nov 2024 · 14:00–15:00 · Salón 310')).not.toBeNull();
 view.unmount();
 mount('/projects/31');
 const teaching=screen.getByRole('dialog');
 expect(within(teaching).getByText(/MIT IAP 6.S189 and 6.S187/)).not.toBeNull();
 expect(within(teaching).queryByText(/My invited talks/)).toBeNull();
 expect(within(teaching).queryByRole('heading',{name:'Presentations'})).toBeNull();
 });

});
describe('MAKERS additions',()=>{
    it('connects all six additions to valid topics, affiliations and related work without adding Vaso',()=>{
        const additions=homeProjects.filter(project=>project.id>=32&&project.id<=37);
        expect(additions.map(project=>project.id)).toEqual([32,33,34,35,36,37]);
        expect(homeProjects.some(project=>/vaso|cup.wallet/i.test(project.title))).toBe(false);
        for(const project of additions){
            expect(project.affiliations).toContain('makers');
            expect(project.contribution).toBeTruthy();
            for(const relatedId of project.relatedProjectIds)expect(homeProjects.some(item=>item.id===relatedId)).toBe(true);
        }
        expect(homeProjects.find(project=>project.id===35).topics).toEqual(['teaching','software']);
    });

    it('presents platform engineering and event organization, with working links between project details',()=>{
        const view=mount('/projects/33');
        const platform=screen.getByRole('dialog');
        expect(within(platform).getByText(/Deliberately oversized/)).not.toBeNull();
        expect(within(platform).getByText(/pnpm and Turborepo monorepo/)).not.toBeNull();
        expect(within(platform).getByRole('link',{name:'MAKERS public site'}).getAttribute('href')).toBe('https://makers.itam.mx/');
        fireEvent.click(within(platform).getByRole('button',{name:'Mapa ITAM and the academic atlas'}));
        expect(screen.getByTestId('location').textContent).toBe('/projects/34');
        view.unmount();
        mount('/projects/35');
        const event=screen.getByRole('dialog');
        expect(within(event).getByText('Co-organizer and web development')).not.toBeNull();
        expect(within(event).getByText(/Co-organized through MAKERS/)).not.toBeNull();
        expect(within(event).getByRole('link',{name:'Visit project'}).getAttribute('href')).toBe('https://espacioslatentes.org/es/');
    });

    it('connects the CDAS talk to Congreso in both detail views',()=>{
        mount()
        fireEvent.click(screen.getByRole('button',{name:/^La geometría de la política/}))
        const talk=screen.getByRole('dialog');
        expect(within(talk).getByRole('heading',{name:'La geometría de la política: mapas, conceptos y lenguaje'})).not.toBeNull();
        expect(within(talk).getByRole('heading',{name:'Sobre la charla'})).not.toBeNull();
        fireEvent.click(within(talk).getByRole('button',{name:'Mexican parliamentary discourse'}));
        expect(screen.getByTestId('location').textContent).toBe('/projects/36');
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'CDAS'}));
        expect(within(screen.getByRole('dialog')).getByRole('heading',{name:/La geometría de la política/})).not.toBeNull();
    });
});
