'use strict';
// Songs für .songquiz: kurze Hörproben und Titel von der öffentlichen Deezer-Suche (kein Konto nötig).
const { json, buffer, pick } = require('./util'), M = require('./media');
const API = 'https://api.deezer.com/';
const GENRES = {
    deutschrap: ['Sido', 'Bushido', 'Capital Bra', 'Apache 207', 'Kontra K', 'RAF Camora', 'Bonez MC', 'Haftbefehl', 'K.I.Z', 'Cro', 'Marteria', 'Peter Fox', 'Luciano', 'Shirin David', 'Ski Aggu', '01099', 'Die Fantastischen Vier', 'Casper', 'Alligatoah'],
    rap: ['Eminem', '50 Cent', 'Drake', 'Kendrick Lamar', 'Travis Scott', 'JAY-Z', 'Snoop Dogg', 'Dr. Dre', '2Pac', 'The Notorious B.I.G.', 'Post Malone', 'Lil Wayne', 'Nicki Minaj', 'Cardi B', 'Juice WRLD', 'A$AP Rocky', 'OutKast'],
    pop: ['Taylor Swift', 'Ed Sheeran', 'Dua Lipa', 'Rihanna', 'Katy Perry', 'Bruno Mars', 'Lady Gaga', 'Billie Eilish', 'Ariana Grande', 'Justin Bieber', 'The Weeknd', 'Harry Styles', 'Miley Cyrus', 'Adele', 'Sabrina Carpenter', 'Shakira'],
    rock: ['Queen', 'AC/DC', "Guns N' Roses", 'Nirvana', 'Red Hot Chili Peppers', 'Linkin Park', 'Green Day', 'Foo Fighters', 'The Rolling Stones', 'Bon Jovi', 'Aerosmith', 'Pink Floyd', 'Muse', 'The Killers', 'Arctic Monkeys'],
    metal: ['Metallica', 'Iron Maiden', 'Black Sabbath', 'Slipknot', 'System Of A Down', 'Rammstein', 'Volbeat', 'Judas Priest', 'Megadeth', 'Motörhead', 'Slayer', 'Disturbed', 'Pantera'],
    punk: ['Green Day', 'blink-182', 'The Offspring', 'Die Ärzte', 'Die Toten Hosen', 'Sum 41', 'Ramones', 'Sex Pistols', 'The Clash', 'Rise Against', 'WIZO', 'Feine Sahne Fischfilet', 'ZSK', 'Dead Kennedys'],
    techno: ['The Prodigy', 'Scooter', 'Paul Kalkbrenner', 'Darude', 'Robert Miles', 'Faithless', 'Eiffel 65', 'Gigi D\'Agostino', 'Fisher', 'Robin Schulz', 'Alle Farben', 'Marusha'],
    edm: ['Avicii', 'David Guetta', 'Calvin Harris', 'Martin Garrix', 'Marshmello', 'Kygo', 'Swedish House Mafia', 'Skrillex', 'Tiësto', 'Alan Walker', 'Daft Punk', 'Deadmau5', 'Zedd'],
    schlager: ['Helene Fischer', 'Andrea Berg', 'Wolfgang Petry', 'Roland Kaiser', 'Matthias Reim', 'Udo Jürgens', 'DJ Ötzi', 'Beatrice Egli', 'Vanessa Mai', 'Jürgen Drews', 'Nena'],
    rnb: ['Beyoncé', 'Usher', 'Alicia Keys', 'SZA', 'Chris Brown', 'Mary J. Blige', 'TLC', "Destiny's Child", 'Frank Ocean', 'Ne-Yo'],
    '80er': ['a-ha', 'Michael Jackson', 'Madonna', 'Depeche Mode', 'Eurythmics', 'Duran Duran', 'Falco', 'Nena', 'Prince', 'Wham!', 'Cyndi Lauper', 'The Police', 'Modern Talking', 'Toto'],
    '90er': ['Backstreet Boys', 'Spice Girls', 'Nirvana', 'Oasis', 'Haddaway', 'Dr. Alban', 'Culture Beat', 'Snap!', 'Ace Of Base', 'Aqua', 'Eiffel 65', 'Vengaboys', 'Take That', 'Scooter'],
    '2000er': ['Britney Spears', 'Eminem', 'Black Eyed Peas', 'Nelly Furtado', 'Linkin Park', 'Coldplay', 'P!nk', 'Rihanna', 'Usher', '50 Cent', 'Avril Lavigne', 'Gorillaz', 'O-Zone', 'Christina Aguilera'],
};
const ALIAS = { hiphop: 'rap', germanrap: 'deutschrap', deutsch: 'deutschrap', electro: 'edm', elektro: 'edm', dance: 'edm', house: 'edm', heavymetal: 'metal', punkrock: 'punk', rb: 'rnb', '80s': '80er', '90s': '90er', '2000s': '2000er' };
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]+/gu, '');
const genre = t => { const k = plain(t); return Object.hasOwn(GENRES, k) ? k : ALIAS[k] || null; };
/** Kleiner Zwischenspeicher, damit nicht jede Runde neu gesucht wird */
const memo = new Map();
async function cached(key, ms, fn) {
    const o = memo.get(key); if (o && Date.now() - o.t < ms) return o.v;
    const v = await fn(); if (memo.size > 400) memo.clear(); memo.set(key, { t: Date.now(), v }); return v;
}
const api = async path => { const j = await json(API + path, { ms: 10000 }); if (j.error) throw new Error(`Deezer: ${j.error.message || j.error.code}`); return j.data || []; };
const artist = name => cached('a:' + plain(name), 864e5, async () => {
    const l = await api('search/artist?limit=10&q=' + encodeURIComponent(name)), fans = (a, b) => b.nb_fan - a.nb_fan, same = l.filter(a => plain(a.name) === plain(name)).sort(fans);
    const big = [...l].sort(fans)[0]; if (same[0] && big && big === l[0] && big.nb_fan > 50 * same[0].nb_fan) return { id: big.id, name: big.name };     // unbekannter Namensvetter
    const a = same[0] || l.filter(a => plain(a.name).includes(plain(name)) || plain(name).includes(plain(a.name))).sort(fans)[0]; return a ? { id: a.id, name: a.name } : null;
});
/** „Song (Live) [Remix]“ → „Song“ */
const short = t => String(t.title_short || t.title).replace(/\s*[([](?:feat|ft|with|mit|prod|from|aus|live|remaster|radio|single|album|bonus|explicit)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(?:live|remaster|radio|single).*$/i, '').trim();
const top = a => cached('t:' + a.id, 6e5, async () => {                 // Hörproben-Links laufen ab, deshalb nur 10 Min. merken
    const seen = new Set();
    return (await api(`artist/${a.id}/top?limit=50`)).filter(t => t.preview && t.artist?.id === a.id && !/\b(live|remix|karaoke|instrumental|sped up|slowed|acoustic|version|edit|mix)\b/i.test(`${t.title} ${t.title_version || ''}`))
        .map(t => ({ id: t.id, title: short(t), artist: t.artist?.name || a.name, preview: t.preview, cover: t.album?.cover_xl || t.album?.cover_big, seconds: t.duration }))
        .filter(t => t.title && !seen.has(plain(t.title)) && seen.add(plain(t.title)));
});
const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/** Runde für ein Genre oder einen Künstler. used = Song-IDs, die gerade dran waren. → { song, options, label } oder null */
async function round(query, used = new Set()) {
    const g = query ? genre(query) : pick(['deutschrap', 'rap', 'pop', 'rock', '80er', '90er', '2000er', 'edm']);
    if (!g) {
        const a = await artist(query); if (!a) return null;
        const l = await top(a); if (l.length < 4) return null;
        const song = pick(l.filter(t => !used.has(t.id)).slice(0, 30)) || pick(l);
        return { song, label: a.name, options: mix([song, ...mix(l.filter(t => t !== song)).slice(0, 3)]).map(t => ({ id: t.id, text: t.title })) };
    }
    const lists = (await Promise.all(mix(GENRES[g]).slice(0, 6).map(async n => { try { const a = await artist(n); return a ? (await top(a)).slice(0, 12) : []; } catch { return []; } }))).filter(l => l.length).slice(0, 4);
    if (lists.length < 4) throw new Error('Zu wenige Songs gefunden');
    const picks = lists.map(l => pick(l.filter(t => !used.has(t.id))) || pick(l)), song = pick(picks);
    if (new Set(picks.map(t => t.id)).size < 4) throw new Error('Doppelte Songs');
    return { song, label: { rap: 'Rap', rnb: 'R&B', edm: 'EDM' }[g] || g[0].toUpperCase() + g.slice(1), options: mix(picks).map(t => ({ id: t.id, text: `${t.title} – ${t.artist}` })) };
}
/** 8 Sekunden aus der Hörprobe als Sprachnachricht */
const clip = async song => M.ff(await buffer(song.preview, { ms: 12000, max: 5e6 }), ['-vn', '-af', `atrim=start=${Math.floor(Math.random() * 16)}:duration=8,asetpts=PTS-STARTPTS,afade=t=in:d=0.2,afade=t=out:st=7.4:d=0.6`, '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1'], 'ogg', 'mp3');
module.exports = { GENRES, artist, top, genre, round, clip, plain, mix };
