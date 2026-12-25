// A case study, told in beats: the same words and pictures as its page, cut to what a hoarding can hold.
// Nothing here is written for the scene; long passages stop at a full stop and the page has the rest.
import { PLAYS } from '../data.js';
import { caseOf } from '../casestudy.js';
import same from '../content/bb-same.json'; // hoarding picture -> the same one in its case study

const plain = (s) => String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/\[(.+?)\]\([^)]+\)/g, '$1');
// whole sentences, up to about so many words
export function brief(text, max = 34) {
  const s = plain(text).split(/\n{2,}/)[0].replace(/\n/g, ' ').match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*["”’)]*\s*/g) || [];
  let out = '';
  for (const q of s) {
    if (out && (out + q).split(/\s+/).length > max + 1) break;
    out += q;
  }
  return out.trim();
}
// (some of the copy stops in the middle of a sentence: end at the last whole one)
const whole = (t) => (/[.!?”’"')]$/.test(plain(t).trim()) ? plain(t) : plain(t).replace(/^(.*[a-z][.!?])\s+[^.!?]+$/s, '$1'));
const yt = (url = '') => /youtu\.?be/.test(url);
const film = (v) => (yt(v.url) ? { src: v.poster || null, cap: plain(v.caption), film: v.url } : { video: v.url || v.video, src: v.poster || null, cap: plain(v.caption) });

// [{ head, text, label, items, nums, quote, who, pics: [{ src, cap, film, video }], end }]
export function beatsOf(slug, meta, onBoard) {
  const c = caseOf(slug);
  const beats = [{ title: true, head: meta.title, label: [meta.client, meta.year].filter(Boolean).join(', '), sub: meta.role, text: whole(meta.tagline), nums: meta.metrics || [], pics: [] }];
  const used = new Set([onBoard, same[onBoard]]);
  const spare = meta.images.filter((q) => !used.has(q));
  const play = PLAYS[slug];
  if (play) for (const [k, label] of [['problem', 'The problem'], ['idea', 'The idea'], ['craft', 'The craft']]) {
    if (!play[k]) continue;
    const src = spare.shift();
    if (src) used.add(src);
    beats.push({ label, head: play[k], long: true, pics: src ? [{ src }] : [] });
  }
  // a picture belongs to the words before it
  const give = (pics, size = 5) => {
    const list = pics.filter((p) => p.film || p.video || (p.src && !used.has(p.src)));
    for (const p of list) if (p.src) used.add(p.src);
    if (!list.length) return;
    const last = beats.at(-1);
    if (!last.title && last.takes && last.pics.length + list.length <= size) last.pics.push(...list);
    else beats.push({ head: '', pics: list });
  };
  for (const b of c?.sections || []) {
    if (b.type === 'text') {
      // (said already, in the three beats above)
      if (play && /^the (brief|idea|problem|insight)$/i.test(b.label || '')) continue;
      const head = plain(b.title) || '';
      beats.push({ label: plain(b.label), head: head || brief(b.body, 26), long: !head, text: head ? brief(b.body) : '', pics: [], takes: true });
    } else if (b.type === 'statement' || b.type === 'quote') beats.push({ quote: plain(b.text), who: plain(b.who), pics: [] });
    else if (b.type === 'image') give([{ src: b.image, cap: plain(b.caption) }]);
    else if (b.type === 'image_grid') give((b.images || []).map((i) => ({ src: i.image, cap: plain(i.caption) })), 6);
    else if (b.type === 'compare') give([{ src: b.before, cap: plain(b.before_label) }, { src: b.after, cap: plain(b.after_label) }]);
    else if (b.type === 'steps') beats.push({ label: plain(b.label), head: plain(b.title), items: (b.items || []).map((i) => plain(i.title)), pics: [], takes: true });
    else if (b.type === 'metrics') beats.push({ label: plain(b.label), head: '', nums: (b.items || []).map((m) => [m.value, m.label]), pics: [], big: true });
    else if (b.type === 'video') beats.push({ label: 'Film', head: plain(b.caption) || meta.title, pics: [film(b)] });
    else if (b.type === 'video_grid' || b.type === 'clips') {
      const list = (b.videos || b.clips || []).map(film);
      if (list.length) beats.push({ label: plain(b.label) || 'Films', head: '', pics: list, reel: true });
    }
  }
  const rows = [['Client', meta.client], ['Role', meta.role], ['Made with', (c?.sections || []).filter((b) => b.type === 'tools' && !/topics/i.test(b.label || '')).flatMap((b) => b.items || []).map((t) => (typeof t === 'string' ? t : t.tool || t.name)).join(', ')], ['Recognition', (c?.awards || []).map((a) => [a.title, a.detail].filter(Boolean).join(', ')).join('. ')]].filter((r) => r[1]);
  beats.push({ end: true, head: meta.title, text: brief(meta.summary, 44), rows, pics: [{ src: onBoard }] });
  return beats.filter((b, i) => !i || b.head || b.quote || b.nums?.length || b.pics.length);
}

// how long a beat holds: time to read it, or to see its pictures
export function holds(b) {
  const words = [b.head, b.text, b.quote, b.tale, ...(b.items || []), ...(b.nums || []).flat()].join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(3.6, 2.2 + words * 0.31, from(b, b.pics.length));
}
// ...and when its nth picture goes up
export const from = (b, n) => b.pics.slice(0, n).reduce((t, p) => t + Math.max(p.video ? 4.6 : b.pics.length > 4 ? 2.6 : 3.6, p.cap ? 1.6 + p.cap.split(/\s+/).length * 0.3 : 0), 0);
