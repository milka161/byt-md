'use strict';
// Web-Dashboard. Lauscht nur auf 127.0.0.1, ist also nur von diesem PC aus erreichbar.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const C = require('../config'), db = require('./db'), stats = require('./stats'), registry = require('./command'), H = require('./handler'), banner = require('./banner');
const TOKEN = crypto.randomBytes(24).toString('hex');                     // steckt in der Seite; fremde Websites kennen ihn nicht
const SWITCHES = { antilink: 'Links verbieten', antiwordOn: 'Wörter verbieten', antispam: 'Spam löschen', antidelete: 'Gelöschtes zeigen', welcome: 'Begrüßung', goodbye: 'Verabschiedung', levelup: 'Level-ups', autosticker: 'Bilder zu Stickern' };
const NEEDS_ADMIN = ['antilink', 'antiwordOn', 'antispam'];
const KEEP_ON = ['menu', 'mode', 'restart'];
let conn = null, online = false, port = 0, chats = new Map();

async function loadChats() {
    if (!conn || !online) return;
    const all = await conn.groupFetchAllParticipating(), me = H.meIds(conn), { norm } = require('./serialize');
    chats = new Map(Object.values(all).map(g => [g.id, { name: g.subject, size: g.participants.length, admin: g.participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].filter(Boolean).map(norm).some(j => me.includes(j))) }]));
    for (const [id, g] of chats) H.names.set(id, g.name);
}
function attach(c) {
    conn = c;
    c.ev.on('connection.update', ({ connection }) => {
        if (!connection || c !== conn) return;
        online = connection === 'open'; stats.bus.emit('status', online);
        if (online) setTimeout(() => loadChats().then(() => stats.bus.emit('chats')).catch(e => console.error('Gruppen laden:', e.message)), 4000).unref();
    });
}
function state() {
    const s = stats.all(), set = db.data.settings, today = stats.day();
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = stats.dayKey(d), x = s.days[k]; return { day: k, c: x?.c || 0, m: x?.m || 0 }; });
    const ids = new Set([...chats.keys(), ...Object.keys(db.data.groups).filter(id => id.endsWith('@g.us'))]);
    return {
        name: C.name, studio: C.studio, online, started: stats.started, ram: process.memoryUsage().rss, prefix: H.prefix(), mode: set.mode || C.mode, anticall: !!set.anticall,
        today: { c: today.c, m: today.m, e: today.e, h: today.h }, days, users: stats.users(), total: Object.values(s.cmds).reduce((a, b) => a + b, 0),
        people: Object.entries(s.people).sort((a, b) => b[1].c - a[1].c).slice(0, 200).map(([id, p]) => ({ id, name: p.n || '?', count: p.c, last: p.t, banned: !!db.data.users[id]?.banned, owner: H.isOwner([id]), level: H.isOwner([id]) ? 161 : db.data.users[id]?.level || 1 })),
        groups: [...ids].map(id => { const g = db.data.groups[id] || {}, c = chats.get(id); return { id, name: c?.name || 'Unbekannte Gruppe', known: !!c, size: c?.size || 0, admin: !!c?.admin, on: !g.banned, sw: Object.fromEntries(Object.keys(SWITCHES).map(k => [k, !!g[k]])), msgs: Object.values(g.msgs || {}).reduce((a, x) => a + x.n, 0) }; }).sort((a, b) => b.msgs - a.msgs || a.name.localeCompare(b.name)),
        switches: SWITCHES, needsAdmin: NEEDS_ADMIN, keepOn: KEEP_ON,
        commands: registry.commands.filter(c => !c.hidden).map(c => ({ name: c.name, desc: c.desc, usage: c.usage, cat: c.category, n: s.cmds[c.name] || 0, on: !(set.off || []).includes(c.name) })), cats: [...registry.byCategory().keys()],
    };
}
const bad = t => Object.assign(new Error(t), { code: 400 });
const actions = {
    mode({ value }) { if (!['public', 'private'].includes(value)) throw bad('Ungültig'); db.data.settings.mode = value; return `Modus: ${value}`; },
    prefix({ value }) { if (!/^[^\p{L}\p{N}\s]{1,2}$/u.test(value || '')) throw bad('Prefix: 1 bis 2 Sonderzeichen'); db.data.settings.prefix = value; return `Prefix: ${value}`; },
    anticall({ value }) { db.data.settings.anticall = value === true; return `Anrufe ablehnen: ${value ? 'an' : 'aus'}`; },
    command({ id, value }) { const c = registry.commands.find(x => x.name === id); if (!c || KEEP_ON.includes(id)) throw bad('Geht nicht'); const off = new Set(db.data.settings.off || []); if (value) off.delete(id); else off.add(id); db.data.settings.off = [...off]; return `.${id}: ${value ? 'an' : 'aus'}`; },
    group({ id, key, value }) {
        if (typeof id !== 'string' || !id.endsWith('@g.us') || (!chats.has(id) && !Object.hasOwn(db.data.groups, id))) throw bad('Gruppe unbekannt');
        const g = db.group(id), name = chats.get(id)?.name || 'Gruppe';
        if (key === 'on') { g.banned = !value; return `${name}: Bot ${value ? 'an' : 'aus'}`; }
        if (!Object.hasOwn(SWITCHES, key)) throw bad('Schalter unbekannt');
        g[key] = value ? g[key] || true : false; return `${name}: ${SWITCHES[key]} ${value ? 'an' : 'aus'}`;
    },
    user({ id, value }) { if (!Object.hasOwn(stats.all().people, id) || H.isOwner([id])) throw bad('Geht nicht'); db.user(id).banned = !value; return `${stats.all().people[id].n || 'User'}: ${value ? 'entsperrt' : 'gesperrt'}`; },
    async refresh() { if (!online) throw bad('Bot ist offline'); await loadChats(); return 'Gruppen neu geladen'; },
    bannerReset() { banner.reset(); return 'Banner zurückgesetzt'; },
    restart() { setTimeout(() => { db.flush(); process.exit(42); }, 400); return 'Neustart läuft'; },
};
const body = (req, max) => new Promise((res, rej) => { const l = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { rej(Object.assign(bad('Datei zu groß (max. 30 MB)'), { code: 413 })); req.pause(); } else l.push(d); }); req.on('end', () => res(Buffer.concat(l))); req.on('error', rej); });

async function handle(req, res) {
    const send = (code, data, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; img-src 'self' blob:; media-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" }); res.end(Buffer.isBuffer(data) || typeof data === 'string' ? data : JSON.stringify(data)); };
    const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
    if (!hosts.includes(req.headers.host)) return send(403, { error: 'Nur lokal' });          // schützt vor umgebogenen Domains
    const site = req.headers['sec-fetch-site']; const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') return send(200, fs.readFileSync(path.join(__dirname, 'dashboard.html'), 'utf8').replace('__TOKEN__', TOKEN).replaceAll('__NAME__', C.name), 'text/html; charset=utf-8');
    if (req.method === 'GET' && url.pathname === '/favicon.ico') return send(204, '');
    if (site && site !== 'same-origin') return send(403, { error: 'Nur vom Dashboard' });
    const auth = (req.headers['x-token'] || url.searchParams.get('t') || ''); if (auth.length !== TOKEN.length || !crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(TOKEN))) return send(401, { error: 'Seite neu laden' });
    if (req.method === 'GET') {
        if (url.pathname === '/api/state') return send(200, state());
        if (url.pathname === '/api/banner') { const b = await banner.get(); return send(200, b.data, b.kind === 'video' ? 'video/mp4' : 'image/jpeg'); }
        if (url.pathname === '/api/events') {
            res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
            const put = (ev, d) => res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`), line = l => put('line', l), st = o => put('status', o), ch = () => put('chats', 1);
            put('backlog', stats.lines); put('status', online);
            stats.bus.on('line', line).on('status', st).on('chats', ch); const beat = setInterval(() => res.write(': \n\n'), 25000);
            req.on('close', () => { clearInterval(beat); stats.bus.off('line', line).off('status', st).off('chats', ch); });
            return;
        }
    }
    if (req.method === 'POST' && url.pathname === '/api/banner') { const video = /^video\//.test(req.headers['content-type'] || ''); if (!video && !/^image\//.test(req.headers['content-type'] || '')) throw bad('Bild oder Video wählen'); const b = await body(req, 30 * 1048576); try { await banner.set(b, video); } catch { throw bad('Datei konnte nicht gelesen werden'); } stats.log('info', 'Dashboard · Banner geändert'); return send(200, { ok: 'Banner geändert' }); }
    if (req.method === 'POST' && url.pathname === '/api/set') {
        let j; try { j = JSON.parse(await body(req, 10000)); } catch { throw bad('Ungültige Anfrage'); }
        if (!j || !Object.hasOwn(actions, j.do)) throw bad('Unbekannt');
        const ok = await actions[j.do](j); db.save(); stats.log('info', `Dashboard · ${ok}`); return send(200, { ok });
    }
    send(404, { error: 'Nicht gefunden' });
}
function start(p) {
    port = p;
    const srv = http.createServer((q, r) => handle(q, r).catch(e => { if (!e.code || e.code > 499) console.error('Dashboard:', e.message); if (!r.headersSent) { r.writeHead(Number.isInteger(e.code) ? e.code : 500, { 'content-type': 'application/json; charset=utf-8', connection: 'close' }); r.end(JSON.stringify({ error: Number.isInteger(e.code) ? e.message : 'Fehler, siehe Logs' })); } }));
    srv.on('error', e => { if (e.code !== 'EADDRINUSE') return console.error('Dashboard:', e.message); console.error(`Dashboard: Port ${p} ist belegt, neuer Versuch in 15 Sek. (Port ändern: config.js)`); setTimeout(() => srv.listen(p, '127.0.0.1'), 15000).unref(); });
    srv.listen(p, '127.0.0.1', () => { port = srv.address().port; console.log(`📊 Dashboard: http://localhost:${port}`); });
    return srv;
}
module.exports = { start, attach, state, loadChats };
