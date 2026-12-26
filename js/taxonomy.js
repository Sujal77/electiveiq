export const TOPICS = { psychology:'Psychology', society:'Society', policy:'Public policy', economics:'Economics', politics:'Politics', philosophy:'Philosophy', ethics:'Ethics', literature:'Literature', writing:'Writing', media:'Media', marketing:'Marketing', film:'Film', music:'Music', art:'Art', performance:'Performance', language:'Language', communication:'Communication', management:'Management', operations:'Operations', entrepreneurship:'Entrepreneurship', environment:'Environment', india:'India', technology:'Technology and society', logic:'Logic', math:'Mathematics', ai:'AI', data:'Data', software:'Software', systems:'Computer systems', electronics:'Electronics', algorithms:'Algorithms', simulation:'Simulation', manufacturing:'Manufacturing', materials:'Materials', solids:'Solid mechanics', fluids:'Fluids', thermal:'Thermal engineering', energy:'Energy', automotive:'Automotive', design:'Design', research:'Research methods', finance:'Finance', biology:'Biology', health:'Health', chemistry:'Chemistry', physics:'Physics', infrastructure:'Infrastructure' };
export const SKILLS = { quant:'Problem solving', coding:'Coding', writing:'Writing', reading:'Reading and recall', analysis:'Critical analysis', speaking:'Speaking', creative:'Creative work', handson:'Hands-on work' };
export const STYLES = { exams:'Written exams', quizzes:'Quizzes', projects:'Projects', writing:'Essays and papers', presentations:'Presentations', labs:'Labs' };
export const PRIORITIES = {
  balanced: { name:'Balanced semester', w:{ interest:20, strength:16, style:8, workload:18, research:6, career:24, grading:8 } },
  cgpa:     { name:'CGPA improvement',  w:{ interest:10, strength:36, style:10, workload:24, research:0, career:8, grading:40 } },
  research: { name:'Research or SOP',   w:{ interest:14, strength:14, style:6,  workload:8,  research:50, career:4, grading:4 } },
  light:    { name:'Low workload',      w:{ interest:10, strength:18, style:8, workload:42, research:0, career:8, grading:28 } },
  skills:   { name:'Skill development', w:{ interest:18, strength:8,  style:8,  workload:8,  research:8, career:46, grading:4 } }
};
// What the form asks. Career comes first for some students, marks for others.
export const GOALS = [['cgpa', 'Improve my CG'], ['light', 'Easy semester'], ['skills', 'My career'], ['balanced', 'A bit of each']];
export const FACTORS = { interest:'Interests', strength:'Academic strengths', style:'Assessment style', workload:'Workload', research:'Research and SOP', career:'Career goals', grading:'Past grading', study:'Further studies', want:'Your own words' };
export const GRADES = { A:10, 'A-':9, B:8, 'B-':7, C:6, 'C-':5, D:4, E:2 };
// Words students write -> topics. Plain data, so it can be read, tested and extended.
export const LEXICON = {
  psychology:['psycholog','behavio','mental','cognitive'], society:['social','society','sociolog','gender'], policy:['policy','governance','public sector'], economics:['econom','consult'], finance:['financ','bank','invest','trading','stock market','stocks','share market','quant'], biology:['biolog','biotech','genetic'], health:['health','pharma','medic','clinical','drug'], chemistry:['chemi'], physics:['physic','astro'], infrastructure:['infrastruct','civil eng','construction','urban','structural'], politics:['politic','diplom','civil service','upsc'], philosophy:['philosoph'], ethics:['ethic','responsible'], literature:['literature','novel','fiction'], writing:['writing','writer','journal','content','blog'], media:['media','news','journal'], marketing:['marketing','brand','advertis'], film:['film','movie','cinema','video'], music:['music'], art:['visual art','comics','illustrat'], performance:['theatre','drama','acting'], language:['linguist','language'], communication:['communicat','public speaking','presentation'], management:['manage','consult','product manager','leadership','human resource'], operations:['operations','supply chain','logistic'], entrepreneurship:['startup','start-up','entrepreneur','founder'], environment:['environment','climate','sustainab'], india:['india'], technology:['technology policy','digital societ'], logic:['logic','formal method','verification'], math:['mathemat','statistic'], ai:['artificial intelligence','machine learning','deep learning','neural','computer vision','nlp','generative','robot',' ai ',' ml '], data:['data','analytics','machine learning','statistic'], software:['software','web dev','backend','frontend','full stack','full-stack','sde','app dev'], systems:['operating system','distributed','cloud','embedded','robot','hpc'], electronics:['electronic','embedded','circuit','microcontroller','vlsi'], algorithms:['algorithm','competitive programming','icpc'], simulation:['simulat','cfd','fem','finite element','numerical','computational','digital twin'], manufacturing:['manufactur','3d print','additive','machining','industry 4'], materials:['material','composite','fatigue','metallurg','polymer','fracture'], solids:['solid mechanics','fatigue','fracture','structural','stress','fem','finite element','robot'], fluids:['fluid','cfd','aerodynam','aerospace','turbulen','hydro'], thermal:['thermal','heat','thermodynam','combustion','battery','hvac'], energy:['energy','renewable','solar','wind','battery','electric vehicle'], automotive:['automo','vehicle','ev ',' car','racing','formula student','baja'], design:['design','cad','robot'], research:['research','thesis','phd','higher stud','masters',' ms ','experiment']
};
export const DAY = ['Mon','Tue','Wed','Thu','Fri','Sat'];
// Career paths and fields of study. `main` topics are the work itself; `also` topics support it, which is where most
// humanities courses help. `d` lists the departments that see an entry first.
// ElectiveIQ's own judgement, kept here so it can be argued with and changed.
const list = (g, rows) => rows.map(([name, words, main, also, d = '']) => ({ g, name, words: words.split(','), main: main.split(' '), also: also.split(' '), d: d.split(' ') }));
export const CAREERS = [
  ...list('Tech', [
    ['Software engineering', 'software,sde,developer,backend,frontend,full stack,web dev,app dev', 'software algorithms systems data', 'technology logic communication design', 'CS'],
    ['AI and data science', 'machine learning,data scien,data analy,artificial intelligence,deep learning, ai , ml ', 'ai data algorithms math', 'logic technology research language', 'CS MATH'],
    ['Cybersecurity', 'cyber,security engineer,ethical hack,infosec', 'systems software algorithms math', 'logic technology ethics policy', 'CS'],
    ['Game development', 'game dev,gaming,game design', 'software design algorithms simulation', 'art film literature psychology'],
    ['UI and UX design', ' ux , ui ,ui/ux,user experience,product design', 'design psychology technology media', 'art communication marketing software']]),
  ...list('Engineering', [
    ['Core mechanical', 'mechanical,design engineer,machine design', 'design manufacturing solids automotive simulation thermal materials', 'environment management ethics technology', 'ME MF'],
    ['Automotive and EV', 'automo,vehicle, ev ,electric car,motorsport,racing', 'automotive design thermal electronics', 'energy manufacturing environment management', 'ME'],
    ['Robotics and automation', 'robot,automation,mechatronic,drone', 'ai electronics design systems simulation', 'logic technology ethics psychology', 'ME INSTR'],
    ['Aerospace', 'aerospace,aviation,aeronaut,space,rocket', 'fluids solids simulation materials', 'thermal physics policy'],
    ['Energy and climate', 'energy,renewable,battery,solar,climate,sustainab', 'energy thermal environment electronics', 'policy economics technology ethics', 'CHE'],
    ['Manufacturing and supply chain', 'manufactur,supply chain,operations,logistic,production', 'operations manufacturing management data', 'economics psychology communication design', 'MF'],
    ['Electronics and chips', 'electronic,vlsi,chip,semiconductor,embedded,telecom,electrical', 'electronics systems materials', 'technology energy logic', 'EEE ECE INSTR'],
    ['Civil and infrastructure', 'civil eng,infrastruct,construction,urban,structural', 'infrastructure solids design environment', 'policy society management economics', 'CE'],
    ['Chemical and process industry', 'chemical,process eng,oil and gas,petro,refiner', 'chemistry operations simulation energy', 'environment management ethics policy', 'CHE'],
    ['Materials and nanotech', 'material,nano,metallurg', 'materials chemistry physics electronics', 'research environment technology manufacturing', 'CHEM PHY']]),
  ...list('Business', [
    ['Consulting', 'consult,strategy', 'management economics operations data', 'communication psychology policy', 'ECON'],
    ['Finance', 'financ,bank,invest,trading,equity,chartered', 'finance economics math data', 'policy politics psychology management', 'ECON'],
    ['Quant trading', 'quant trad, quant ,quantitative,algo trad,hedge fund', 'math finance data algorithms', 'economics logic software', 'MATH'],
    ['Product management', 'product manag,product owner', 'management design entrepreneurship data', 'psychology technology communication marketing'],
    ['Business analytics', 'business analy,analytics', 'data management economics math', 'psychology communication operations', 'ECON'],
    ['Marketing and brand', 'marketing,brand,advertis,sales', 'marketing media psychology communication', 'writing film art management'],
    ['Human resources', 'human resource, hr ,recruit,people manag', 'psychology management communication', 'society ethics policy'],
    ['Startup', 'startup,start-up,founder,entrepreneur,own business,own company', 'entrepreneurship management marketing design', 'psychology communication economics operations']]),
  ...list('Science and health', [
    ['Research and teaching', 'research,higher stud,phd,professor,academia,scientist,teach', 'research simulation materials fluids math physics', 'writing logic philosophy language', 'PHY MATH BIO CHEM'],
    ['Pharma and biotech', 'pharma,biotech,biolog,drug', 'health biology chemistry operations', 'ethics policy management environment', 'PHA BIO CHEM'],
    ['Healthcare and medical devices', 'health,medic,hospital,biomed', 'health electronics biology design', 'psychology ethics policy management', 'BIO PHA']]),
  ...list('Public and creative', [
    ['Civil services', 'civil serv,upsc, ias , ips ,public service,government', 'policy politics india society economics', 'ethics environment writing'],
    ['Policy and social impact', 'policy,ngo,non-profit,social impact,social work,think tank', 'policy society economics environment', 'politics research ethics communication'],
    ['Law and patents', ' law,legal,patent,intellectual property', 'policy ethics politics', 'writing philosophy society logic'],
    ['Journalism and writing', 'journal,writer,writing,author,editor,news', 'writing media literature communication', 'politics society india film'],
    ['Media and design', 'media,film,content,creative,photograph,animation', 'media film writing design marketing', 'art literature performance communication']])
];
// Shown first, after the student's own department.
export const COMMON = ['Software engineering', 'AI and data science', 'Consulting', 'Finance', 'Product management'];

export const PLANS = [['', 'Not now'], ['maybe', 'Maybe'], ['ms', 'Masters'], ['phd', 'PhD'], ['mba', 'MBA']];
export const PLAN_AS = { maybe: 'further studies', ms: 'a masters', phd: 'a PhD', mba: 'an MBA' };
export const FIELDS = list('', [
  ['Computer science', 'computer scien,software,cyber', 'algorithms systems software math', 'logic data ai', 'CS'],
  ['AI and machine learning', 'machine learning,artificial intelligence,deep learning, ai , ml ', 'ai data math algorithms', 'logic language philosophy', 'CS MATH'],
  ['Data science and statistics', 'data,statistic,analytics', 'data math ai algorithms', 'economics logic research', 'MATH'],
  ['Mechanical engineering', 'mechanical,machine design,thermal,fluid', 'simulation solids thermal fluids design', 'materials manufacturing math', 'ME MF'],
  ['Robotics', 'robot,mechatronic,automation,control', 'ai electronics design systems simulation', 'logic math psychology', 'ME INSTR EEE'],
  ['Aerospace', 'aerospace,aeronaut,space', 'fluids solids simulation materials', 'thermal physics math'],
  ['Automotive engineering', 'automo,vehicle', 'automotive design thermal electronics', 'energy simulation materials', 'ME'],
  ['Manufacturing and industrial engineering', 'manufactur,industrial eng,supply chain,operations', 'manufacturing operations data management', 'economics design math', 'MF'],
  ['Materials science', 'material,nano,metallurg,polymer', 'materials chemistry physics solids', 'electronics manufacturing', 'CHEM CHE PHY'],
  ['Energy', 'energy,renewable,battery,solar', 'energy thermal environment electronics', 'policy economics fluids', 'CHE'],
  ['Electronics and VLSI', 'electronic,vlsi,chip,semiconductor,electrical,embedded,communication sys', 'electronics systems physics math', 'materials algorithms', 'EEE ECE INSTR'],
  ['Civil and environmental engineering', 'civil,environment,structural,urban,transport,construction', 'infrastructure environment solids simulation', 'policy materials design', 'CE'],
  ['Chemical engineering', 'chemical eng,process eng', 'chemistry simulation thermal fluids', 'materials operations energy', 'CHE'],
  ['Biotech and biomedical', 'biotech,biomed,bioengin,pharma,health,neuro', 'biology health chemistry data', 'ethics electronics research', 'BIO PHA'],
  ['Biology', 'biolog,genetic,life scien', 'biology health chemistry', 'data research environment', 'BIO'],
  ['Chemistry', 'chemistry', 'chemistry materials physics', 'simulation biology research', 'CHEM'],
  ['Physics', 'physic,astro,quantum', 'physics math simulation', 'materials electronics philosophy', 'PHY'],
  ['Mathematics', 'math', 'math logic algorithms', 'data physics philosophy', 'MATH'],
  ['Economics', 'econom', 'economics math data', 'policy politics finance', 'ECON'],
  ['Finance and financial engineering', 'financ,quant', 'finance math economics data', 'algorithms policy', 'ECON MATH'],
  ['Engineering management', 'management', 'management operations economics', 'communication psychology data'],
  ['Design', 'design', 'design psychology art', 'media technology manufacturing'],
  ['Public policy', 'policy,governance,international rel,politic', 'policy economics politics society', 'ethics environment research'],
  ['Psychology and cognitive science', 'psycholog,cognitive', 'psychology biology research', 'philosophy language data'],
  ['Law', ' law,legal', 'policy ethics politics', 'logic writing philosophy'],
  ['Humanities and social sciences', 'humanit,social scien,sociolog,literature,philosoph,history,linguist', 'society literature philosophy language', 'research writing politics']]);
export const MBA_FIELDS = list('', [
  ['Finance', 'financ,bank,invest', 'finance economics math', 'data management policy'],
  ['Consulting and strategy', 'consult,strategy', 'management economics data', 'communication psychology operations'],
  ['Marketing', 'marketing,brand,sales', 'marketing psychology media', 'communication economics writing'],
  ['Operations and supply chain', 'operations,supply chain,logistic', 'operations management manufacturing', 'data economics'],
  ['Human resources', 'human resource, hr ,people', 'psychology management communication', 'society ethics'],
  ['Entrepreneurship', 'entrepreneur,startup,start-up,business', 'entrepreneurship management marketing', 'design economics communication'],
  ['Product and technology', 'product,technology,tech', 'management design technology', 'data entrepreneurship psychology'],
  ['General management', 'general,management,not sure', 'management economics communication', 'psychology operations ethics']]);

// "What matters most?" in the student's own words. Goals pick one of the four options; the rest steer the ranking.
export const WANTS = {
  goals: { cgpa: ['cg ', 'cgpa', 'gpa', 'grade', 'grading', 'marks', 'pointer', 'scoring'], light: ['easy', 'easier', 'light ', 'lite', 'chill', 'relax', 'less work', 'low work', 'workload', 'free time', 'less stud', 'less effort', 'less stress', 'no stress', 'no pressure', 'less pressure'], skills: ['career', 'job', 'placement', 'intern', 'resume', 'cv '], balanced: ['balance', 'bit of each', 'bit of everything'] },
  skills: { quant: ['maths', 'math ', 'problem solving', 'numericals', 'calculation'], coding: ['coding', 'code', 'programming'], writing: ['writing', 'essay', 'assignment'], reading: ['theory', 'reading', 'memori', 'mugging', 'rote'], analysis: ['critical', 'analysis'], speaking: ['speaking', 'presentation', 'debate', 'confidence'], creative: ['creativ'], handson: ['hands-on', 'hands on', 'practical', 'workshop', 'lab ', 'labs '] },
  styles: { exams: ['exam', 'midsem', 'compre'], quizzes: ['quiz'], projects: ['project'], writing: ['essay', 'term paper', 'assignment'], presentations: ['presentation'], labs: ['lab ', 'labs '] }
};
// "I am good at physics" names a subject; this says which skill it shows.
export const USES = { quant: ['math', 'physics', 'finance', 'economics', 'solids', 'fluids', 'thermal', 'electronics', 'logic'], coding: ['software', 'algorithms', 'ai', 'data', 'systems'], writing: ['writing', 'literature'], reading: ['biology', 'chemistry', 'psychology', 'politics', 'society', 'philosophy', 'health'], speaking: ['communication', 'performance'], creative: ['design', 'art', 'film', 'music'], handson: ['manufacturing'] };
// Everyday words for project areas whose titles do not contain them. Our own judgement.
export const AREA_WORDS = { ev: 'battery car bike motor racing fuel cell', design: 'robot robotics drone mechanism gear', cfd: 'aerodynamics aircraft drone rocket turbulence wind', fatigue: 'crack failure strength testing carbon fibre', am: 'printing printer prototype', solar: 'wind panel climate', heat: 'cooling hvac refrigeration', vibration: 'noise bearing maintenance sensor', mems: 'sensor chip nano', ml: 'prediction neural kaggle', nlp: 'chatbot llm text speech translation', vision: 'image camera detection opencv', dist: 'cloud parallel gpu', db: 'sql backend app', algo: 'competitive programming icpc', vlsi: 'chip processor semiconductor circuit', iot: 'arduino drone smart home embedded robot', wireless: 'antenna network telecom', struct: 'bridge building earthquake concrete', water: 'pollution river waste', transport: 'traffic road metro railway', genomics: 'dna gene crispr', neuro: 'brain cognitive memory', medicinal: 'drug medicine pharma', corp: 'startup valuation stock company', fineng: 'trading quant stock option crypto', metrics: 'forecast prediction survey', stats: 'forecast prediction sports', astro: 'space star galaxy black hole planet', optics: 'laser light photon', condensed: 'quantum superconductor' };
