// A chapter of the career, told in beats: its arch on the story wall, what was written about those years
// (all of it, a few sentences at a time), then the work on its hoardings, then the arch that comes next.
import { AWARD_LIST } from '../data.js';

// the whole text, in pages of whole sentences
export function pages(text, max = 34) {
  const out = [];
  let page = '';
  for (const q of String(text).match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*["”’)]*\s*/g) || []) {
    if (page && (page + q).trim().split(/\s+/).length > max) out.push(page.trim()), (page = '');
    page += q;
  }
  if (page.trim()) out.push(page.trim());
  return out;
}
// where in the city each one happened
export const SET = { start: 'home', grofers: 'grofers', junkyard: 'fun', razorpay: 'pmm', 'ai-campaigns': 'ai', trial: 'pmm', films: 'pmm', awards: 'awards', mentoring: 'mentorship' };
const MOST = 6; // projects shown one by one; the rest are named

// arch(k): the shot of the kth arch; air: shots of the part of town; board(slug): its hoarding
export function chapterBeats(chapters, k, { projects, arch, air, board }) {
  const c = chapters[k];
  const next = chapters[k + 1];
  const beats = [{ title: true, label: `Chapter ${c.n} of ${chapters.length}, ${c.years}`, head: c.title, sub: c.sub, text: c.line, chips: [c.role], shot: arch(k), pics: [], rail: true }];
  // a paragraph that is a project's own summary goes with that project's picture
  const told = new Map();
  const rest = [];
  for (const p of c.id === 'awards' ? [] : c.story) {
    const slug = c.projects.find((s) => p.endsWith(projects[s].summary));
    if (slug) told.set(slug, projects[slug].summary);
    else rest.push(p);
  }
  let i = 0;
  const shot = () => air[i++ % air.length];
  for (const p of rest) for (const tale of pages(p)) beats.push({ label: c.years, tale, shot: shot(), pics: [] });
  // (what was measured there is on the projects' own beats)
  if (!told.size) for (const d of c.did) beats.push({ label: 'What I did', head: d, long: true, shot: shot(), pics: [] });
  if (c.id === 'awards') for (const show of new Set(AWARD_LIST.map((a) => a.show))) {
    const list = AWARD_LIST.filter((a) => a.show === show);
    beats.push({ label: list[0].year, head: show, items: list.map((a) => `${a.title}, ${a.category}`), plain: true, shot: shot(), pics: [] });
  }
  const work = (c.projects.length ? c.projects : [c.frames]).filter((s) => projects[s]);
  const shown = work.filter((s) => board(s)).slice(0, MOST);
  for (const s of shown) {
    const q = projects[s];
    const [text, ...more] = told.has(s) ? pages(told.get(s), 46) : [q.tagline];
    const say = { label: [q.client, q.year].filter(Boolean).join(', '), board: board(s), slug: s, pics: [] };
    beats.push({ ...say, head: q.title, sub: q.role, text, nums: (q.metrics || []).slice(0, 4) });
    for (const tale of more) beats.push({ ...say, tale });
  }
  const left = work.filter((s) => !shown.includes(s));
  if (left.length) beats.push({ label: c.years, head: 'Also from this chapter', long: true, items: left.map((s) => projects[s].title), plain: true, shot: shot(), pics: [] });
  beats.push(next
    ? { label: `Next, ${next.years}`, head: next.title, text: next.line, shot: arch(k + 1), pics: [], rail: true }
    : { label: `Chapter ${c.n} of ${chapters.length}`, head: c.title, text: c.line, shot: arch(k), pics: [], rail: true });
  return beats;
}
