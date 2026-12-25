// A look round each building: the stops and words of its own story (src/roomstory.js), and where the
// camera stands for each. In room coordinates, the door at +z: [camera], [what it's looking at], the
// project shown there if there is one.
import { STORIES } from '../roomstory.js';

const SHOTS = {
  ai: [
    [[0, 3.2, 12.6], [0, 5, 4]], [[3.4, 2.4, 19], [0.6, 4.4, 13.2]], [[-14.8, 2.7, 13.6], [-15, 2.9, 6.2], 'toolkit'], [[11.5, 2.8, 13.4], [18.9, 3.4, 14.6], 't20'],
    [[-11.5, 2.9, -0.5], [-18.9, 3, -0.5]], [[12.5, 2.8, -1.8], [12.5, 3.2, -7.8], 'jaipur-ai'], [[0, 3.6, -9.5], [0, 4.4, -19.9], 'houseparty'],
  ],
  home: [
    [[0, 2.8, 13.4], [0, 2.8, 2]], [[4.6, 2.5, 12.4], [4.8, 1.9, 4], 'btb'], [[-6, 2.4, 9.4], [-12.4, 1.4, 11]], [[1, 2.5, -8.4], [1, 2.6, -14.9]],
    [[-9.4, 2.6, -7.2], [-15.9, 2.6, -7.2]], [[-9, 2.5, -0.6], [-4.2, 2.4, -1], 'mentor'], [[9.4, 2.3, -6.4], [14.8, 2, -6.4]], [[9.6, 2.2, 2.8], [9.6, 1.6, -1.6]],
  ],
  fun: [
    [[0, 3.2, 18], [0, 3.6, 4]], [[-1, 2.5, 15.6], [5, 1.8, 11.5]], [[-7, 4, -6], [-7, 4.4, -19.9], '*'], [[7, 2.6, 6], [14, 2, 3], 'modern-junkyard'],
    [[11.6, 3, -12.4], [11.6, 3, -19.8], 'power'], [[11.4, 2.4, 14], [16.8, 1.7, 14], 'eyes'], [[-11.5, 2.6, 13], [-17.9, 3, 13]],
  ],
  awards: [
    [[0, 3.4, 18], [0, 4.6, 2]], [[-4.5, 3, 6.4], [0, 3, -1]], [[2, 2.4, 7.4], [0, 2.4, 1.6]], [[-10, 2.6, 0], [-16.2, 2, 0], 'trial'],
    [[10, 2.6, 0], [16.2, 2, 0], 'trial'], [[0, 3.4, -8.5], [0, 3.9, -19.9], 'trial'], [[11, 2.8, 14.1], [16.9, 3, 14.1]],
  ],
};
const FOV = 52;
const LIFT = 0.4 * Math.tan((FOV * Math.PI) / 360); // (the subject sits above the words)

export function roomBeats(room, frame) {
  const story = STORIES[room.id];
  const o = room.origin;
  const shot = (k) => {
    const [p, s] = SHOTS[room.id][k];
    const d = Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]);
    return { pos: [o.x + p[0], o.y + p[1], o.z + p[2]], look: [o.x + s[0], o.y + s[1] - d * LIFT, o.z + s[2]], fov: FOV };
  };
  const at = (k) => SHOTS[room.id][k][1];
  return [
    { title: true, head: story.title, text: story.intro, shot: shot(0), pics: [] },
    ...story.chapters.map((c, i) => {
      const slug = SHOTS[room.id][i + 1][2];
      const s = at(i + 1);
      const board = slug && frame(slug, o.x + s[0], o.z + s[2]);
      const on = board && board.of.userData.action.slug;
      return { label: `${i + 1} of ${story.chapters.length}`, head: c.title, text: c.line, shot: shot(i + 1), pics: [], ...(board ? { slug: on, board } : {}) };
    }),
  ];
}
// the stop somebody is standing at, if it isn't the first
export function stopAt(room, x, z) {
  const k = STORIES[room.id].chapters.findIndex((c) => Math.hypot(c.at[0] + room.origin.x - x, c.at[1] + room.origin.z - z) < 2.6);
  return k > 0 ? k + 1 : 0;
}
