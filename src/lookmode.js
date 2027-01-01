// The open city (src/open), or the light island that iPhones and small devices get (src/mini)? The page decides, in
// index.html and src/boot.js; the builders the two share ask here which art to use.
export const CITY = document.documentElement.classList.contains('city');
export const LOOK = CITY ? 'pink' : 'classic';
export const PINK = CITY;
