// Which version to show, from the address alone (nothing is remembered):
//   http://…/            the earlier island: original look and plain roads
//   http://…/?look=pink  the illustrated Pink City island with its avenues
//   http://…/?look=city  the open city (src/open): its own land, drawn with the Pink City's art
// A tiny module of its own so the world builders can ask without importing the look itself.
const look = new URLSearchParams(location.search).get('look');
export const LOOK = look === 'pink' || look === 'city' ? 'pink' : 'classic';
export const PINK = LOOK === 'pink';
export const CITY = look === 'city';
