// Which version to show, from the address alone (nothing is remembered):
//   http://…/              the open city (src/open): its own land, drawn with the Pink City's art
//   http://…/?look=pink    the illustrated Pink City island with its avenues
//   http://…/?look=island  the earlier island: original look and plain roads
// (the page itself decides on the city, in index.html, so that its loading screen is right from the start)
// A tiny module of its own so the world builders can ask without importing the look itself.
const look = new URLSearchParams(location.search).get('look');
export const CITY = document.documentElement.classList.contains('city');
export const LOOK = look === 'pink' || CITY ? 'pink' : 'classic';
export const PINK = LOOK === 'pink';
