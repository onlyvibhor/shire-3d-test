# Vibhor Mathur: a portfolio you can walk through

**Live: [onlyvibhor.com](https://onlyvibhor.com)**

![The open city](public/share.jpg)

An open 3D city that plays in the browser, built with [three.js](https://threejs.org) and [Vite](https://vite.dev).
Old Jaipur below, glass towers above, and the work on its streets. You start as a designer, pick a name and a look,
and make campaigns: ten missions that follow how a brand film, a TV ad, an event, a launch or a wall really gets made.
In between there are cars and motorcycles to drive, races, rooftop runs, ropeways, rooms to walk into, and every
project, award and talk to find.

iPhones, iPads and devices short of memory get a light island with the same work in it (`src/mini`).

## Play

- **WASD** move, **Shift** sprint, **Space** jump, vault and climb, **E** use, talk or get in.
- The full list of controls is in the game, under Settings.
- `?mini` opens the light island, `?full` the city, whatever the device.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Every push to the default branch goes live through Vercel. `vercel.json` says how long browsers may keep files.

## Edit

- **Text and projects:** [`src/data.js`](src/data.js). Case studies are in `src/content/`, their pictures and films in
  `public/work`, `public/behance` and `public/assets`. When you replace a picture, give it a new name: browsers keep
  the old one for a day.
- **Your own pictures on the city's numbered boards:** see [`src/content/slots`](src/content/slots/README.md).
- **Contact form:** `CONTACT.endpoint` in `src/data.js`.

## Code map

- `index.html`, `src/boot.js`: the loading screen, and whether to open the city or the light island.
- `src/open/main.js`: the city's loop, camera and controls. `build.js` puts everything solid into a few big meshes,
  `lean.js` frees memory, `pace.js` keeps the frame rate even.
- `src/open/`: the city itself: `plan.js`, `land.js`, `street.js`, `houses.js`, `towers.js`, `places.js`, `boards.js`,
  traffic, races, rooftops, skywalks, ropeway, interface and music.
- `src/open/shoots/`: the ten missions.
- `src/rooms/`, `src/interiors.js`: the insides of buildings.
- `src/people.js`, `src/charbody.js`, `src/characters.js`: the people and how they move.
- `src/cardrive.js`, `src/carspecs.js`, `src/ridemodels.js`: how vehicles drive, and how they look.
- `src/casestudy.js`, `src/ui.js`: project pages and panels.
- `tools/blender/`: the scripts that make the models and textures in `public/assets/city`.
