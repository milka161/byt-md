'use strict';
// Befehls-Register: jedes Plugin meldet seine Befehle per command({...}, handler) an, das Menü baut sich daraus.
// on('message' | 'delete' | 'group', fn): Plugins können zusätzlich auf Ereignisse reagieren (Antilink, Welcome …).
const commands = [], byName = new Map(), hooks = { message: [], delete: [], group: [], connect: [] };

/**
 * command({ name, alias?, desc, usage?, category?, admin?, botAdmin?, owner?, group?, hidden? }, handler)
 *   handler(m, ctx)  – ctx = { conn, args, text, prefix, command }
 */
function command(opts, handler) {
    const names = [opts.name, ...(opts.alias || [])].map(s => String(s).toLowerCase());
    const entry = {
        name: names[0], names, desc: opts.desc || '', usage: opts.usage || '', category: opts.category || 'Allgemein',
        admin: !!opts.admin, botAdmin: !!opts.botAdmin, owner: !!opts.owner,
        group: !!(opts.group || opts.admin || opts.botAdmin), hidden: !!opts.hidden, handler,
    };
    for (const n of names) {
        if (byName.has(n)) throw new Error(`Befehl .${n} gibt es doppelt (${byName.get(n).name} / ${entry.name})`);
        byName.set(n, entry);
    }
    commands.push(entry);
    return entry;
}
const on = (event, fn) => hooks[event].push(fn);
const find = name => byName.get(String(name || '').toLowerCase()) || null;

const ORDER = ['Allgemein', 'Download', 'Suche', 'Sticker', 'Bild', 'Logo', 'Audio', 'Video', 'Tools', 'KI', 'Spiele', 'Fun', 'Reaktionen', 'RPG', 'Gruppe', 'Schutz', 'Owner'];
function byCategory() {
    const map = new Map();
    for (const c of commands) if (!c.hidden) map.set(c.category, [...(map.get(c.category) || []), c]);
    const pos = k => (ORDER.includes(k) ? ORDER.indexOf(k) : 99);
    return new Map([...map].sort((a, b) => pos(a[0]) - pos(b[0])));
}
module.exports = { commands, command, on, hooks, find, byCategory };
