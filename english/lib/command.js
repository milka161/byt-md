'use strict';
// Command registry: every plugin adds its commands with command({...}, handler), the menu is built from that.
// on('message' | 'delete' | 'group', fn): plugins can also react to events (antilink, welcome …).
const commands = [], byName = new Map(), hooks = { message: [], delete: [], group: [], connect: [] };

/**
 * command({ name, alias?, desc, usage?, category?, admin?, botAdmin?, owner?, group?, hidden? }, handler)
 *   handler(m, ctx)  – ctx = { conn, args, text, prefix, command }
 */
function command(opts, handler) {
    const names = [opts.name, ...(opts.alias || [])].map(s => String(s).toLowerCase());
    const entry = {
        name: names[0], names, desc: opts.desc || '', usage: opts.usage || '', category: opts.category || 'General',
        admin: !!opts.admin, botAdmin: !!opts.botAdmin, owner: !!opts.owner,
        group: !!(opts.group || opts.admin || opts.botAdmin), hidden: !!opts.hidden, handler,
    };
    for (const n of names) {
        if (byName.has(n)) throw new Error(`Command .${n} exists twice (${byName.get(n).name} / ${entry.name})`);
        byName.set(n, entry);
    }
    commands.push(entry);
    return entry;
}
const on = (event, fn) => hooks[event].push(fn);
const find = name => byName.get(String(name || '').toLowerCase()) || null;

const ORDER = ['General', 'Download', 'Search', 'Sticker', 'Image', 'Logo', 'Audio', 'Video', 'Tools', 'AI', 'Games', 'Fun', 'Reactions', 'RPG', 'Group', 'Protection', 'Owner'];
function byCategory() {
    const map = new Map();
    for (const c of commands) if (!c.hidden) map.set(c.category, [...(map.get(c.category) || []), c]);
    const pos = k => (ORDER.includes(k) ? ORDER.indexOf(k) : 99);
    return new Map([...map].sort((a, b) => pos(a[0]) - pos(b[0])));
}
module.exports = { commands, command, on, hooks, find, byCategory };
