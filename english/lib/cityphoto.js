'use strict';
// Photo of a city: Wikidata knows a picture for every GeoNames id (it comes from the weather API).
// The photographer is named, every city is looked up only once and then kept in cache/.
const fs = require('fs'), path = require('path');
const { json, buffer, strip, clip } = require('./util');
const DIR = process.env.BYT_CACHE_DIR || path.join(__dirname, '..', 'cache'), KEEP = 200;
const BAD = /collage|montage|mosaic|infobox|flag|wappen|coat|logo|karte|\bmap\b|locator|\.(svg|png|gif|tiff?)$/i;
const OWN = path.join(__dirname, '..', 'cities');                             // your own city photos: <GeoNames id>.jpg
let pause = 0;                                                               // Wikimedia slows down when there are many requests, then pause for a moment
/** → { data, credit } or null */
async function cityPhoto(id) {
    if (!/^\d+$/.test(String(id))) return null; const base = path.join(DIR, `city${id}`);
    const own = path.join(OWN, `${id}.jpg`); if (fs.existsSync(own)) return { data: fs.readFileSync(own), credit: '' };   // your own picture comes first
    try { const i = JSON.parse(fs.readFileSync(`${base}.json`, 'utf8')); if (!i.none) return { data: fs.readFileSync(`${base}.jpg`), ...i }; if (Date.now() - i.t < 7 * 864e5) return null; } catch { /* not there yet */ }
    if (Date.now() < pause) return null;
    let hit; try { hit = await find(id); } catch (e) { if (e.status === 429) pause = Date.now() + 6e4; return null; }
    try {
        fs.mkdirSync(DIR, { recursive: true }); const old = fs.readdirSync(DIR).filter(x => /^city\d+\.json$/.test(x));
        if (old.length >= KEEP) for (const x of old.slice(0, 20)) for (const e of ['json', 'jpg']) fs.rmSync(path.join(DIR, x.replace('json', e)), { force: true });
        if (hit) fs.writeFileSync(`${base}.jpg`, hit.data); fs.writeFileSync(`${base}.json`, JSON.stringify(hit ? { credit: hit.credit, title: hit.title } : { none: true, t: Date.now() }));
    } catch (e) { console.error('City photo:', e.message); }
    return hit;
}
async function find(id) {
    const o = { ms: 7000 }, item = (await json(`https://www.wikidata.org/w/api.php?action=query&format=json&list=search&srlimit=1&srsearch=haswbstatement:P1566=${id}`, o)).query?.search?.[0]?.title; if (!item) return null;
    const c = (await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${item}`, o)).entities?.[item]?.claims || {};
    // main picture, panorama, aerial view, night view
    const files = ['P18', 'P4291', 'P8592', 'P3451'].flatMap(p => (c[p] || []).sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred')).map(x => x.mainsnak?.datavalue?.value)).filter(f => typeof f === 'string' && !BAD.test(f)).slice(0, 6); if (!files.length) return null;
    const pages = Object.values((await json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1280&titles=${encodeURIComponent(files.map(f => `File:${f}`).join('|'))}`, o)).query?.pages || {});
    const list = files.map(f => pages.find(p => p.title.slice(5).replace(/_/g, ' ') === f.replace(/_/g, ' '))).filter(p => { const i = p?.imageinfo?.[0]; return i && i.width >= 900 && i.width / i.height > 0.6 && i.width / i.height < 3.2; });
    for (const p of list.slice(0, 2)) {
        const i = p.imageinfo[0], e = i.extmetadata || {}, by = strip(e.Artist?.value || '').replace(/\s+/g, ' ');
        try { return { data: await buffer(i.thumburl || i.url, { ms: 9000, max: 12e6 }), credit: `Photo: ${clip(by || 'Wikimedia Commons', 60)}, ${e.LicenseShortName?.value || 'Wikimedia Commons'}`, title: p.title }; } catch (x) { if (x.status === 429) throw x; }
    }
    return null;
}
module.exports = { cityPhoto };
