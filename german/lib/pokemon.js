'use strict';
// Pokémon für .guesspokemon: Bilder und deutsche Namen von PokeAPI (kein Key). Namen und Bilder werden gemerkt.
const { json, buffer, rand } = require('./util');
const GEN = [[1, 151], [152, 251], [252, 386], [387, 493], [494, 649], [650, 721], [722, 809], [810, 905], [906, 1025]];
const names = new Map(), arts = new Map();
async function name(id) {
    if (!names.has(id)) { const l = (await json(`https://pokeapi.co/api/v2/pokemon-species/${id}`, { ms: 10000 })).names, by = c => l.find(x => x.language.name === c)?.name; names.set(id, { id, de: by('de') || by('en'), en: by('en') }); }
    return names.get(id);
}
async function art(id) {
    if (arts.has(id)) return arts.get(id);
    const b = await buffer(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`, { ms: 12000, max: 5e6 });
    if (arts.size > 40) arts.delete(arts.keys().next().value); arts.set(id, b); return b;
}
/** gen 1 bis 9 oder 0 für alle. used = Nummern, die gerade dran waren. Die falschen Antworten kommen aus derselben Generation. */
async function round(gen, used = new Set()) {
    const [a, b] = GEN[(gen || rand(1, 9)) - 1]; let id; for (let i = 0; i < 50; i++) { id = rand(a, b); if (!used.has(id)) break; }
    const ids = new Set([id]); while (ids.size < 4) ids.add(rand(a, b));
    const [pic, ...list] = await Promise.all([art(id), ...[...ids].map(name)]);
    return { mon: list[0], pic, options: list };
}
module.exports = { round, GEN };
