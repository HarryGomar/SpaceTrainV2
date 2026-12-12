// Profile facts approved in homepage study #48, transcribed from the user's CV.
export const profile = {
  name: 'Harry Gomar',
  fullName: 'Rafael Harry Gomar Dawson',
  email: 'harrygomardawson@gmail.com',
  github: 'https://github.com/HarryGomar',
  role: 'Computer Engineering graduate from ITAM',
  highlights: ['Springer publication, ICITS 2025', 'INEGI Datatón winner, 2025', 'Past teaching, MIT IAP and MIT Sloan'],
  writingTopics: ['Representation learning', 'Data science', 'Building software'],
  projects: [
    {
      id:'leyes', title:'Universo de Leyes', node:'Universo de Leyes', area:'NLP',
      summary:'Extracting legal references to map the relationships between Mexican laws.',
      detail:'I developed an information-extraction system that turns Mexican legal texts into citation graphs. The work included building an annotated dataset, fine-tuning RoBERTa, and training a spaCy named entity recognition pipeline.',
      outcome:'The research led to a paper presented at ICITS 2025 and published by Springer.',
      methods:['Information extraction','RoBERTa','spaCy','Knowledge graphs'],
    },
    {
      id:'tellus', title:'Tellus', node:'Tellus', area:'Geospatial',
      summary:'Geospatial planning for ATM locations for three major banks in Mexico.',
      detail:'I built a geospatial decision-support platform for identifying high-potential ATM locations for three major banks in Mexico. Representation learning and machine learning were used to model local demand, competitor coverage, and transaction potential.',
      outcome:'The platform brings these signals together to support decisions about where to expand ATM networks.',
      methods:['Representation learning','Machine learning','Geospatial analysis'],
    },
    {
      id:'semovi', title:'SEMOVI route extraction', node:'SEMOVI routes', area:'Geospatial',
      summary:'Converting scanned public-transport records into geospatial routes.',
      detail:'I built a route-extraction pipeline for SEMOVI that digitizes written public-transport routes. The system processes official scanned documents, extracts route information, and reconstructs the corresponding geospatial paths.',
      outcome:'The work connects information extraction from documents with usable map data.',
      methods:['Image processing','Information extraction','Geospatial data'],
    },
    {
      id:'informality', title:'Commercial informality in Mexico', node:'Commercial informality', area:'Policy',
      summary:'Winning INEGI Datatón 2025 analysis of where formalization policies could help.',
      detail:'I worked on the winning INEGI Datatón 2025 analysis to identify products, regions, and business segments where targeted interventions could reduce commercial informality in Mexico.',
      outcome:'The prioritization model used wages, social-security coverage, educational attainment, and Economic Census data to diagnose barriers to formalization and recommend targeted policy actions.',
      methods:['Public policy','Economic Census data','Prioritization models'],
    },
    {
      id:'autoparts', title:'Auto-parts catalogue extraction and matching', node:'Auto-parts catalogues', area:'NLP',
      summary:'Information extraction for automotive catalogues with inconsistent formats.',
      detail:'I collaborated with InvierteSustentable and JetzApp to explore information extraction for sustainable automotive-part alternatives. I experimented with LLM-based agents that adapt Python data-processing functions to the differing characteristics of catalogues.',
      outcome:'The work explored how to process inconsistent catalogue structures for comparison across suppliers.',
      methods:['LLM agents','Python','Information extraction'],
    },
    {
      id:'cosmic', title:'COSMIC software analysis', node:'COSMIC analysis', area:'NLP',
      summary:'An NLP prototype for software functional size analysis at Spingere.',
      detail:'During research internships at Spingere in 2022 and 2023, I researched, planned, and prototyped an NLP solution to automate COSMIC software functional size analysis.',
      outcome:'The project examined how written software requirements could support automated functional analysis.',
      methods:['NLP','Software requirements','Research prototyping'],
    },
  ],
  education:{institution:'ITAM',qualification:'Computer Engineering graduate'},
  current:[
    {organization:'Mantis',role:'Founding Team',dates:'Present',url:'https://mantis.csail.mit.edu/'},
  ],
  background:[
    {organization:'Kellis Lab · MIT CSAIL',role:'Collaborating Researcher',dates:'Aug 2025 – Dec 2026',summary:'Embedding methods for law, patents and political science.',description:'Interdisciplinary research on representation learning and embedding-based methods across law, patents, political science, and other applied domains.'},
    {organization:'MAKERS · ITAM',role:'Former coordinator, Makers Code',dates:'',url:'https://makers.itam.mx/',summary:'Mentored 15 students across 16 projects.',description:'Led and mentored 15 students across 7 development and 9 research projects. Coordinated recruitment and work in data science and software development.'},
  ],
  earlier:[
    {organization:'Universo de Leyes',role:'Lead Researcher',dates:'Nov 2022 to 2025',description:'Built the annotated dataset, information-extraction pipeline, and citation graphs for Mexican legal texts.'},
    {organization:'Spingere',role:'Research Intern',dates:'Jun to Aug 2022 and Jun to Jul 2023',description:'Research and prototyping of NLP methods for COSMIC software functional size analysis.'},
  ],
  publication:{
    title:'Comparative Analysis of Information Extraction Techniques in the Mexican Legal System',
    authors:'F. Valdés-Souto, R. H. Gomar-Dawson, D. A. Méndez-Uzcátegui',
    venue:'Information Technology and Systems, ICITS 2025. Springer, pp. 179–188.',
    shortVenue:'ICITS 2025 · Springer · pp. 179–188',
    url:'https://doi.org/10.1007/978-3-031-93103-1_18',
  },
  teaching:'Former instructor and lecturer for 6.S189, 6.S187 and 15.S65. Topics included applied AI, machine learning and deployment.',
  talks:[
    {
      title:'Universo de Leyes',shortTitle:'Universo de Leyes',
      series:'Seminario de Ingeniería de Software y sus implicaciones',institution:'Facultad de Ciencias, UNAM',
      graphLabel:'Ing. de software\nUNAM',
      venue:'UNAM · Seminario de Ingeniería de Software y sus implicaciones',when:'2024-11',date:'Nov 2024',projectId:7,
      summary:'Presentación de los métodos de extracción de información y grafos de conocimiento de Universo de Leyes, aplicados al análisis de textos jurídicos mexicanos.',
      seriesUrl:'https://www.fciencias.unam.mx/vida-en-ciencias/actividades/eventos/seminarios-2022',
    },
    {
      title:'Universo de Leyes: Aplicando el procesamiento del lenguaje natural para vincular textos jurídicos con un enfoque integral',shortTitle:'Universo de Leyes',
      series:'Seminario Recursivo',institution:'División Académica de Ciencias de la Computación, ITAM',
      graphLabel:'Seminario Recursivo\nUniverso de Leyes',
      venue:'ITAM · Seminario Recursivo',seriesUrl:'https://eventos.itam.mx/es/evento/universo-de-leyes-aplicando-el-procesamiento-del-lenguaje-natural-para-vincular-textos',
      when:'2024-11-14',date:'14 Nov 2024',time:'14:00–15:00',location:'Salón 310',projectId:7,
      poster:'/home/talks/universo-de-leyes-itam.png',
      abstract:'"El Universo de Leyes" es un proyecto centrado en el desarrollo de herramientas de procesamiento de lenguaje natural (PLN) para facilitar el acceso y análisis en el ámbito jurídico. Desde funciones básicas de regex hasta modelos de Reconocimiento de Entidades Nombradas (NER), el proyecto se enfoca en optimizar la extracción de información, brindando una nueva perspectiva para visualizar el vasto universo jurídico de México.\n\nEn un estudio comparativo, se evaluaron diversos enfoques de extracción de información en el sistema legal mexicano, contrastando métodos tradicionales basados en reglas con técnicas modernas que emplean transformadores. Los resultados subrayan que los modelos NER, especialmente aquellos basados en arquitecturas BERT, ofrecen una destacada adaptabilidad y capacidad de recuperación en el tratamiento de documentos legales.\n\nEste enfoque automatizado de PLN se presenta como una herramienta esencial que supera las búsquedas manuales en rapidez y, en algunos casos, en precisión, estableciendo una base sólida para el desarrollo de soluciones robustas e innovadoras en el análisis legal.',
    },
    {
      title:'¿Y si pudiéramos entender el contexto a través de los datos? · Player2Vec',shortTitle:'Player2Vec',
      series:'ITAM Sports Analytics Conference',institution:'Hudl StatsBomb · ITAM',
      graphLabel:'StatsBomb\nPlayer2Vec',
      venue:'ITAM Sports Analytics Conference · Hudl StatsBomb',seriesUrl:'https://eventos.itam.mx/es/evento/isac-2025-itam-sports-analytics-conference-0',
      when:'2025-11-06',date:'6 Nov 2025',projectId:10,
      summary:'Presentación de Player2Vec, un experimento que representa jugadores y eventos de fútbol mediante embeddings aprendidos para estudiar el contexto de las secuencias de juego.',
    },
    {
      title:'Cartografías cognitivas: Abstracciones y aprendizaje de representaciones',shortTitle:'Cartografías cognitivas',
      series:'Seminario Recursivo',institution:'División Académica de Ciencias de la Computación, ITAM',
      graphLabel:'Seminario Recursivo\nCartografías cognitivas',
      venue:'ITAM · Seminario Recursivo',when:'2026-03-10',date:'10 Mar 2026',time:'14:00',location:'Sala de conferencias',topicId:'representation',
      poster:'/home/talks/cartografias-cognitivas.jpg',
      abstract:'Los mapas son herramientas fundamentales que, a lo largo de la historia, han estructurado nuestro entendimiento, impulsado la exploración y facilitado la toma de decisiones. Con el desarrollo del aprendizaje de representaciones, nuestra capacidad cartográfica ya no se limita a la geografía física; hoy existen nuevos esfuerzos por trazar territorios semánticos, lo cual abre paso a nuevas preguntas y respuestas.\n\nEste seminario explora la importancia de estas abstracciones, detalla algunos métodos computacionales para generarlas y presenta ejemplos de su aplicación en diversas industrias. Su objetivo es poner en perspectiva el potencial de estas herramientas y motivar la curiosidad de estos nuevos enfoques analíticos.',
    },
    {
      title:'La geometría de la política: mapas, conceptos y lenguaje',shortTitle:'La geometría de la política',
      series:'CDAS',institution:'Centro ITAM Datos + Algoritmos + Sociedad',
      graphLabel:'CDAS',
      venue:'CDAS · Centro ITAM Datos + Algoritmos + Sociedad',when:'2026',date:'2026',projectId:36,
      summary:'Charla sobre el uso de representaciones del lenguaje para explorar el discurso político. La presentación introduce el modelado de temas y de conceptos, explica el contraste entre lenguaje orientado a evidencia e intuición, y muestra exploraciones de ese contraste en debates parlamentarios mexicanos.\n\nLos mapas y las medidas se presentan como herramientas para estudiar patrones del discurso, con atención a las decisiones de representación e interpretación.',
    },
  ],
  recognition:['INEGI Datatón winner, 2025','ISAC Hackathon winner, 2025','ITAM Hackathon winner, 2023','ITAM Engineering Academic Excellence Recognition, 2023–2025'],
};

const talks=profile.talks.map((talk,index)=>({...talk,index,year:talk.when.slice(0,4)}))
export const talkYears=new Map()
for(const talk of [...talks].sort((a,b)=>(b.when||'').localeCompare(a.when||''))){
  const title=talk.shortTitle||talk.title
  if(!talkYears.has(talk.year))talkYears.set(talk.year,new Map())
  const year=talkYears.get(talk.year)
  if(!year.has(title))year.set(title,[])
  year.get(title).push(talk)
}
