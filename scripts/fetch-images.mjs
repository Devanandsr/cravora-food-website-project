// Downloads real food photos from Unsplash (free API key: https://unsplash.com/developers)
// Usage:  npm run images -- YOUR_ACCESS_KEY
import fs from 'node:fs';
import path from 'node:path';
const KEY = process.argv[2] || process.env.UNSPLASH_KEY;
if (!KEY) { console.log('Usage: npm run images -- YOUR_UNSPLASH_ACCESS_KEY'); process.exit(1); }
const JOBS = [
  ['dishes','butter-chicken','butter chicken curry'],
  ['dishes','paneer-tikka','paneer tikka'],
  ['dishes','veg-biryani','vegetable biryani'],
  ['dishes','smash-burger','smash burger'],
  ['dishes','crispy-fries','french fries'],
  ['dishes','chicken-wrap','chicken wrap'],
  ['dishes','margherita','margherita pizza'],
  ['dishes','pepperoni','pepperoni pizza'],
  ['dishes','garlic-bread','garlic bread'],
  ['dishes','salmon-roll','salmon sushi roll'],
  ['dishes','ramen-bowl','ramen bowl'],
  ['dishes','gyoza','gyoza dumplings'],
  ['dishes','choco-lava','chocolate lava cake'],
  ['dishes','ice-cream-sundae','ice cream sundae'],
  ['dishes','donut-box','box of donuts'],
  ['dishes','kerala-fish-curry-meal','kerala fish curry meal'],
  ['dishes','appam-stew','appam stew kerala'],
  ['dishes','parotta-beef-fry','kerala parotta beef fry'],
  ['hero','burger','gourmet burger'],
  ['hero','pizza','pizza'],
  ['hero','donut','donuts'],
  ['hero','sushi','sushi platter'],
  ['hero','curry','indian curry bowl'],
  ['hero','fries','french fries'],
  ['hero','cake','chocolate cake slice']
];
const root = path.resolve('public/images');
const credits = [];
const H = { Authorization: 'Client-ID ' + KEY };
for (const [folder, name, q] of JOBS) {
  const out = path.join(root, folder, name + '.jpg');
  if (fs.existsSync(out)) { console.log('skip  ', name); continue; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try {
    const r = await fetch('https://api.unsplash.com/search/photos?query=' + encodeURIComponent(q) + '&per_page=1&orientation=squarish&content_filter=high', { headers: H });
    if (r.status === 403 || r.status === 429) { console.log('Rate limit reached. Wait an hour and run again; finished files are skipped.'); break; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const p = (await r.json()).results?.[0];
    if (!p) { console.log('no result for', q); continue; }
    const img = await fetch(p.urls.raw + '&w=800&h=800&fit=crop&q=80');
    fs.writeFileSync(out, Buffer.from(await img.arrayBuffer()));
    await fetch(p.links.download_location, { headers: H }).catch(() => {});
    credits.push('- ' + folder + '/' + name + '.jpg: photo by ' + p.user.name + ' on Unsplash (' + p.links.html + ')');
    console.log('saved ', name);
  } catch (e) { console.log('failed', name, e.message); }
}
if (credits.length) fs.appendFileSync(path.join(root, 'CREDITS.md'), credits.join('\n') + '\n');
console.log('Done. Restart or refresh the site to see the photos.');
