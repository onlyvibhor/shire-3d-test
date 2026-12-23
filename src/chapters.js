// (Pink City island) the career in order, for the Story Road (src/storyroad.js). Nothing here is new
// copy about the work: years, roles, results and lines come from src/data.js and src/content/about.json.
import { AWARD_LIST, CAREERS, PROJECTS } from './data.js';
import about from './content/about.json';

const [, , school] = about.timeline.items;
const metric = (slug, k) => { const [v, l] = PROJECTS[slug].metrics[k]; return `${v} ${l}`; };
const shows = [...new Set(AWARD_LIST.map((a) => a.show))];
const awardLines = AWARD_LIST.map((a) => `${a.show} ${a.year}: ${a.title}, ${a.category}`);
const list = (slugs) => slugs.map((s) => PROJECTS[s].title).join(', ').replace(/, ([^,]*)$/, ' and $1');

// title and line go on the gate; `screens` are the pictures between this gate and the next; the rest
// fills the sheet that opens when you read a chapter
export const CHAPTERS = [
  {
    id: 'start', years: '2010 – 2014', title: 'Roots in Jaipur', line: 'A self-taught designer with a degree in computer engineering.', color: '#ff8a4f', icon: '🪁',
    sub: school.org, role: school.role,
    story: [about.intro[0], school.note], did: [], projects: [], screens: ['jaipur-ai'], frames: 'jaipur-ai',
  },
  {
    id: 'grofers', years: '2015 – 2021', title: 'Grofers', line: CAREERS.grofers.headline, color: '#ffb03a', icon: '🛍️',
    sub: CAREERS.grofers.years, role: CAREERS.grofers.role, story: CAREERS.grofers.story, did: CAREERS.grofers.did, projects: CAREERS.grofers.projects,
    screens: ['grofers-brand-films', 'moms-priceless', 'timeformom', 'grofers-corporate', 'rakhi', 'love-story', 'winter-foods', 'diwali-2020', 'grofery'],
  },
  {
    id: 'junkyard', years: '2017 – 2018', title: 'Modern Junkyard', line: PROJECTS['modern-junkyard'].tagline, color: '#ffe04a', icon: '🎞️',
    sub: PROJECTS['modern-junkyard'].client, role: PROJECTS['modern-junkyard'].role, story: [PROJECTS['modern-junkyard'].summary], did: [],
    projects: ['modern-junkyard', 'urbanclap', 'veggie-people', 'holi-stop-motion', 'valentines-week'], screens: ['modern-junkyard', 'urbanclap', 'veggie-people', 'holi-stop-motion', 'valentines-week'],
  },
  {
    id: 'razorpay', years: '2021 – now', title: 'Razorpay', line: CAREERS.razorpay.headline, color: '#5b8cff', icon: '₹',
    sub: CAREERS.razorpay.years, role: CAREERS.razorpay.role, story: CAREERS.razorpay.story, did: CAREERS.razorpay.did, projects: CAREERS.razorpay.projects,
    screens: ['conv', 'toolkit'],
  },
  {
    id: 'ai-campaigns', years: '2023', title: 'Campaigns made with AI', line: `${list(['money', 'passport', 'whatsapp'])}.`, color: '#33e6ff', icon: '✺',
    sub: 'Razorpay', role: PROJECTS.money.role, story: ['money', 'passport', 'whatsapp'].map((s) => `${PROJECTS[s].title}. ${PROJECTS[s].summary}`),
    did: ['money', 'passport', 'whatsapp'].map((s) => `${PROJECTS[s].title}: ${metric(s, 0)}`), projects: ['money', 'passport', 'whatsapp'], screens: ['money', 'passport', 'whatsapp'],
  },
  {
    id: 'trial', years: '2025', title: PROJECTS.trial.title, line: PROJECTS.trial.tagline, color: '#c79bff', icon: '⚖️',
    sub: PROJECTS.trial.client, role: PROJECTS.trial.role, story: [PROJECTS.trial.summary], did: PROJECTS.trial.metrics.map(([v, l]) => `${v} ${l}`), projects: ['trial'], screens: ['trial'],
  },
  {
    id: 'films', years: '2026', title: 'Thirty founders. Zero shoots.', line: `${list(['btb', 't20', 'ring'])}.`, color: '#ff4fd8', icon: '🎬',
    sub: 'Razorpay', role: PROJECTS.btb.role, story: ['btb', 't20', 'ring', 'ace'].map((s) => `${PROJECTS[s].title}. ${PROJECTS[s].summary}`),
    did: [`${PROJECTS.t20.title}: ${metric('t20', 0)}, ${metric('t20', 1)}`, `${PROJECTS.btb.title}: ${metric('btb', 0)}`, `${PROJECTS.ring.title}: ${metric('ring', 0)}`],
    projects: ['btb', 't20', 'ring', 'ace', 'magic-checkout'], screens: ['t20', 'btb', 'ring', 'ace', 'magic-checkout'],
  },
  {
    id: 'awards', years: '2026', title: `${AWARD_LIST.length} awards`, line: `${shows.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, color: '#ffd45e', icon: '🏆',
    sub: 'For the work and for the team', role: 'Recognition', story: awardLines, did: [], projects: ['trial'], screens: ['trial'], visit: 'awards',
  },
  {
    id: 'mentoring', years: PROJECTS.mentor.year.replace('–', ' – 20'), title: PROJECTS.mentor.title, line: PROJECTS.mentor.tagline, color: '#5ee08a', icon: '🎓',
    sub: PROJECTS.mentor.client, role: PROJECTS.mentor.role, story: [PROJECTS.mentor.summary], did: PROJECTS.mentor.metrics.map(([v, l]) => `${v} ${l}`),
    projects: ['mentor', 'mentor-samanvaya', 'mentor-growthschool', 'mentor-iiitd', 'mentor-designland'], screens: ['mentor', 'mentor-samanvaya', 'mentor-growthschool', 'mentor-iiitd', 'mentor-designland', 'mentor-designtank', 'mentor-groundbreakin', 'mentor-xtended'],
  },
].map((c, k) => ({ ...c, n: k + 1, projects: c.projects.filter((s) => PROJECTS[s]) }));
