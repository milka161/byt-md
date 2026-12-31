'use strict';
// Kleiner JSON-Speicher: verzögert, atomar. Eine kaputte Datei wird nie mit leeren Daten überschrieben.
const fs = require('fs'), path = require('path');
const FILE = process.env.BYT_DATA_FILE || path.join(__dirname, '..', 'data.json');

let data = {};
if (fs.existsSync(FILE)) {
    try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
    catch (e) {
        const copy = `${FILE}.kaputt-${Date.now()}`;
        fs.copyFileSync(FILE, copy);
        console.error(`❌ data.json ist beschädigt (${e.message}). Kopie: ${copy}`);
    }
}
for (const k of ['groups', 'users', 'settings', 'notes', 'reminders']) data[k] = data[k] || (k === 'reminders' ? [] : {});

let timer = null;
function flush() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(data, null, 1)); fs.renameSync(FILE + '.tmp', FILE); }
    catch (e) { console.error('Speichern:', e.message); save(); }
}
function save() { if (!timer) timer = setTimeout(flush, 500); }
process.on('exit', flush);

const group = id => (data.groups[id] = data.groups[id] || {});
function user(id) {
    const u = data.users[id] = data.users[id] || {};
    for (const [k, v] of Object.entries({ coins: 100, bank: 0, xp: 0, level: 1 })) if (u[k] === undefined) u[k] = v;
    u.cd = u.cd || {};
    return require('./handler').isOwner([id]) ? new Proxy(u, OWNER) : u;
}
// Owner: unendlich Coins und fest Level 161. Nur beim Lesen so, die gespeicherten Werte bleiben normal und ändern sich nicht.
const FIX = { coins: 1e15, bank: 1e15, level: 161, xp: 100 * 160 ** 2, endless: true };
const OWNER = { get: (u, k) => (Object.hasOwn(FIX, k) ? FIX[k] : u[k]), set: (u, k, v) => { if (!Object.hasOwn(FIX, k)) u[k] = v; return true; } };
module.exports = { data, save, flush, group, user };
