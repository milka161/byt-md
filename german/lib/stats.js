'use strict';
// Zählt Befehle und Nachrichten und sammelt die Live-Logs fürs Dashboard.
// Gespeichert werden nur Zahlen und Namen, nie Nachrichtentexte.
const { EventEmitter } = require('events');
const db = require('./db');
const bus = new EventEmitter(); bus.setMaxListeners(50);
const lines = [], started = Date.now();
const s = () => { const x = db.data.stats = db.data.stats || {}; for (const k of ['days', 'cmds', 'people']) x[k] = x[k] || {}; return x; };
const dayKey = (d = new Date()) => d.toLocaleDateString('sv');
function day() {
    const { days } = s(), k = dayKey();
    if (!days[k]) { days[k] = { c: 0, m: 0, e: 0, h: Array(24).fill(0) }; for (const old of Object.keys(days).sort().slice(0, -60)) delete days[old]; }
    return days[k];
}
function log(kind, text, extra = {}) {
    const e = { id: (lines.at(-1)?.id || 0) + 1, t: Date.now(), kind, text: String(text).slice(0, 600), ...extra };
    lines.push(e); if (lines.length > 400) lines.shift();
    bus.emit('line', e);
}
function message() { day().m++; db.save(); }
/** ok | note (Hinweis an den Nutzer) | error */
function command(m, name, state, ms, where) {
    const d = day(), x = s(); d.c++; d.h[new Date().getHours()]++; if (state === 'error') d.e++;
    x.cmds[name] = (x.cmds[name] || 0) + 1;
    const p = x.people[m.uid] = x.people[m.uid] || { c: 0 }; p.c++; p.n = m.pushName; p.t = Date.now(); db.save();
    log(state === 'error' ? 'error' : 'command', name, { who: m.pushName, where, ms, state });
}
/** Konsole mitschreiben. QR-Codes und Pairing-Codes bleiben draußen, damit kommt man ins Konto. */
function captureConsole() {
    for (const [fn, kind] of [['log', 'info'], ['error', 'error']]) {
        const real = console[fn];
        console[fn] = (...a) => { real(...a); const t = a.map(x => (x instanceof Error ? x.message : String(x))).join(' '); if (t.trim() && !/[█▄▀]|Pairing/.test(t)) log(kind, t); };
    }
}
const users = () => Object.keys(s().people).length;
module.exports = { bus, lines, started, log, message, command, captureConsole, users, day, dayKey, all: s };
