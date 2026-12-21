// Which version of the island to show, from the address alone (nothing is remembered):
//   http://…/            the earlier island: original look and plain roads
//   http://…/?look=pink  the illustrated Pink City island with its avenues
// A tiny module of its own so the world builders can ask without importing the look itself.
export const LOOK = new URLSearchParams(location.search).get('look') === 'pink' ? 'pink' : 'classic';
export const PINK = LOOK === 'pink';
