# Daggara దగ్గర

Finds the shortest way to go by bike or car, anywhere in India. It compares an **easy route** (fewest km) with a **fast route** (least time), shows how many kilometres you save, and guides you with a moving map, GPS and voice. *Daggara* is Telugu for "near".

One web app for phone, tablet and PC. Plain HTML, CSS and JavaScript, with nothing to build.

## Run it on your PC

Needs [Node.js](https://nodejs.org).

```
npm start
```

Open http://localhost:5178. Run the checks with `npm test`.

## The screens

| Screen | What it does |
|---|---|
| Home | Your regular trip and your saved places |
| New route | Start, end, and what to show first: fewest km or least time |
| Route | The map, bike or car, and the route cards |
| Ride | Next turn, time and distance left, live movement |
| Arrived | What you rode and what you saved |
| Trips | Kilometres saved this week, and your recent rides |

## Project structure

```
route-time-optimizer/
├── index.html                 Every screen, one <section> each
├── src/
│   ├── main.js                Starts the app. Read this first
│   ├── config.js              Settings. No keys in here
│   ├── keys.local.js          Your key, on your PC only. Never on GitHub
│   │
│   ├── features/              One folder for each thing you see
│   │   ├── places/            Search, start and end, saved places, pick on map
│   │   ├── routes/            Finding, comparing and showing routes
│   │   ├── map/               The map, its colours and menu, your live location
│   │   ├── navigation/        The ride: movement, rerouting, voice, next turn
│   │   ├── traffic/           Live traffic on the map and the trip bar
│   │   └── trips/             Finished trips, the week, your regular trip
│   │
│   ├── services/              The only files that talk to other websites
│   │   ├── route.service.js           Valhalla: routes, and picking easy and fast
│   │   ├── route-check.service.js     TomTom: live times and closed roads
│   │   ├── place-search.service.js    Photon: places by name
│   │   ├── address-search.service.js  TomTom: buildings and addresses
│   │   ├── satellite.service.js       TomTom: satellite photos
│   │   └── traffic.service.js         TomTom: live traffic
│   │
│   ├── core/                  Shared by every feature: state, screens, storage, distances
│   └── styles/                Colours, screens, route, map, ride, phone
│
├── assets/                    Icons, bike and car pictures, the MapLibre map library
├── tests/                     One test file for each file it checks
├── tools/server.js            Runs the app on your PC
├── manifest.webmanifest       Lets phones install the app
└── sw.js                      Lets the app open on a weak connection
```

If you know Angular: `features` are like components, `services` are services, `config.js` is `environment.ts`, and `core/screens.js` is a small router.

### What happens on a trip

1. `places/place-search-box.js` finds each place and saves it in `core/state.js`.
2. **Find routes** opens the Route screen, and `routes/route-finder.js` asks `route.service.js` for routes.
3. You tap **Bike** or **Car**. `routes/route-panel.js` draws the cards and `routes/route-map.js` draws the lines.
4. **Start** hands over to `navigation/live-ride.js`.
5. On arrival, `trips/trip-log.js` saves the ride in this browser.

### Where do I change…?

| I want to change | Open |
|---|---|
| Colours of buttons, cards and the route | `src/styles/colours.css` |
| Colours of roads, water and buildings | `src/features/map/map-colours.js` |
| Words or layout | `index.html` and `src/styles/` |
| Which servers are used, or the second map language | `src/config.js` |
| How places are searched | `src/services/place-search.service.js` |
| City names and their other spellings | `src/core/cities.js` |
| How the easy and fast routes are chosen | `src/services/route.service.js` |
| Bike speed, and roads closed to bikes | `src/core/road-times.js` |
| The words on the route cards | `src/features/routes/route-words.js` |
| What the voice says | `src/features/navigation/announcer.js` |
| Rerouting and arrival | `src/features/navigation/live-ride.js` |
| How the bike and car move | `src/features/navigation/motion.js` and `riding-view.js` |
| The bike and car pictures | `assets/vehicles/` (keep the same file names) |

## The TomTom key

The app works without a key. A free [TomTom](https://docs.tomtom.com/pricing) key adds live traffic, better address search and satellite photos.

The key is **never in this repository**. It lives in one of two places:

- **On any phone or PC:** open the app's Map menu, paste the key and tap **Save**. It stays on that device.
- **On your own PC:** in `src/keys.local.js`, as `export const TOMTOM_KEY = '…';`. Git ignores this file.

Get a key at https://my.tomtom.com/keys. `npm test` fails if a key ever ends up in a file that goes to GitHub.

TomTom's [terms](https://docs.tomtom.com/legal/terms-and-conditions) do not allow its data during turn-by-turn navigation, or keeping its answers. So traffic and satellite photos are off during a ride, and places it found are saved only as the text you typed. Read the terms before you share the app widely.

## Put it on GitHub

Use [GitHub Desktop](https://desktop.github.com). It follows `.gitignore`, so your key stays on your PC. **Do not drag the folder into the GitHub website:** that would upload the key file too.

1. Run `npm test`. It must say `fail 0`.
2. In GitHub Desktop: **File > Add local repository**, and choose this folder. When it says this is not a repository yet, choose **create a repository**. Leave the README box empty and Git ignore on **None**, then **Create repository**.
3. Open **History**, click the first commit, and check that `src/keys.local.js` is **not** in the list.
4. Choose **Publish repository**. Untick **Keep this code private**, because free GitHub Pages needs a public repository.

Later changes: write a short message, **Commit to main**, then **Push origin**.

## Put it online

1. In the repository on github.com, open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/ (root)**. Save.
3. After a few minutes the link appears there: `https://YOUR-NAME.github.io/route-time-optimizer/`

## Install it on your phone, without a cable

1. Open that link in Chrome on the phone.
2. Tap **⋮**, then **Add to Home screen** or **Install app**.
3. Open it and allow **precise** location.
4. For live traffic, paste the TomTom key once in the Map menu.

Every push to GitHub updates the phone by itself the next time the app opens online. GPS works only on secure links, so your PC's own address (`http://192.168…`) will not find you.

## Good to know

- The bike or car moves only when the phone really moves. Small GPS jumps while you stand still are ignored.
- If you leave the route, a new one is found from where you are.
- Add the city to an address, such as `Lalbagh, Bengaluru`, to look only around that city.
- Some buildings are not in the free maps. Then the app offers the nearest area: drag the pin to the exact spot, or use **Pick on map**, and save the place once.
- Keep the app open and the screen on while riding. Browsers stop GPS when the phone is locked.
- Times use live traffic when there is a TomTom key. Without one they are rough. They adjust to your pace after your first full ride, by a third at most.
- Map services give bikes the same speed as cars. The app assumes a bike averages at most 60 km/h on open roads and gets past half of any traffic delay, so in the city both times are often nearly the same.
- Bikes are kept off the Outer Ring Road's main lanes, roads named "Expressway", and the new Khammam to Devarapalli highway (NH365BG), where reports about bikes disagree. Always follow the signs.
- Saved places and trips stay in the browser on each device. **Copy trip link** moves one trip to another device. Anyone with that link can see both places.
- Your start, end and position when rerouting go to the routing server. Searches go to Photon, and to TomTom when there is a key. The lettering loads from Google Fonts.

## Before sharing it widely

Routes come from a free public [Valhalla](https://github.com/valhalla/valhalla) server that asks for at most one request per second. For more than personal use, run your own and change `VALHALLA_URL` in `src/config.js`.

Map data © OpenStreetMap contributors. Map tiles by OpenFreeMap. Place search by Photon. Map display by MapLibre GL JS (licence in `assets/maplibre`).
