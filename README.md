# cravora-food-website-project
# Cravora

Animated 3D food-ordering frontend (Vite + three.js + GSAP).

## Run
```
npm install
npm run dev
```
Open the URL shown (usually http://localhost:5173). Needs Node 18+.

## Build
```
npm run build
npm run preview
```

## Structure
- `index.html`  page markup
- `src/style.css`  styles and theme tokens
- `src/data.js`  restaurants, dishes, options
- `src/models.js`  procedural 3D food models
- `src/main.js`  scene, animations, pages, cart, checkout, intro

Next phase: replace `src/data.js` and the localStorage calls with a Django REST API.

## Real food images
The site shows real photos when they exist, and falls back to the built-in 3D shapes if not.
1. Easiest: get a free key at https://unsplash.com/developers (New Application), then run
   `npm run images -- YOUR_ACCESS_KEY`  (the free tier allows about 50 calls/hour; run again later to finish).
2. Or put your own square JPGs in `public/images/dishes` and `public/images/hero` (names in `public/images/README.txt`).
3. Optional: drop real 3D models (`burger.glb` etc.) in `public/models`.
Photos from Unsplash are free to use; keep `public/images/CREDITS.md` and credit the photographers.

## Real toppings
Put transparent PNG cut-outs in `public/images/toppings` (`cheese.png`, `sauce.png`, `egg.png`, `salad.png`, `chilli.png`). They fall onto the dish photo when the extra is selected.

## Real burger
Put side-view transparent PNG layers in `public/images/burger` (see the README.txt there). The intro and the Smash Burger customiser use them; without them the site falls back to the 3D burger.

## Realistic 3D dishes and extras
- `src/pbr.js` studio lighting (soft-box reflections), procedural textures, physically based materials with filmic grading.
- `src/ingredients.js` real geometry for bun, patty, cheese, tomato, lettuce, egg, onion, chilli, shredded cheese, and the squeeze bottle.
- `src/extras.js` extras that land on any dish; `src/food3d.js` the dishes plus the burger layer rig.
- Customiser: extra sauce is poured from a squeeze bottle (the bun lifts, the bottle traces a zig-zag), extra cheese rains down and melts,
  the egg drops and splats, salad tumbles in, spice adds sliced chillies and flakes. Works on burger, pizza, fries, wrap and garlic bread.
- Tuning: exposure is in `src/pbr.js` (`x*=.78`); light-box strengths are in `makeEnv`; pour duration is `dur` in `pourSauce` calls.
