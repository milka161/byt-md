'use strict';
// Remembers WhatsApp names (the ones people give themselves), so cards never show numbers or LIDs.
// Stays on this PC in names.json. How someone is saved in your phone book is not used on purpose.
const fs = require('fs'), path = require('path');
const db = require('./db'), { norm } = require('./serialize');
const FILE = process.env.BYT_NAMES_FILE || path.join(path.dirname(process.env.BYT_DATA_FILE || path.join(__dirname, '..', 'data.json')), 'names.json');
let map = new Map(), timer = null;
try { map = new Map(Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')))); } catch { /* new or broken: fills up again by itself */ }
function flush() { if (!timer) return; clearTimeout(timer); timer = null; try { fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(Object.fromEntries(map))); fs.renameSync(`${FILE}.tmp`, FILE); } catch (e) { console.error('Names:', e.message); } }
process.on('exit', flush);
/** Is the name usable? Plain numbers and empty names are not. */
const ok = n => { n = String(n ?? '').replace(/\s+/g, ' ').trim(); return n && n !== 'you' && !/^[+~]?[\d\s()/-]{5,}$/.test(n) ? [...n].slice(0, 60).join('') : ''; };
function learn(ids, name) {
    name = ok(name); if (!name) return;
    for (const id of ids.filter(Boolean).map(norm)) if (/@(lid|s\.whatsapp\.net)$/.test(id) && map.get(id) !== name) { map.delete(id); map.set(id, name); if (!timer) { timer = setTimeout(flush, 3000); timer.unref(); } }
    while (map.size > 20000) map.delete(map.keys().next().value);
}
/** All ids of the same person: LID and number */
async function idsOf(conn, chat, jid) {
    const ids = new Set([norm(jid)]); let found = null;
    if (String(chat).endsWith('@g.us')) try { found = (await require('./handler').groupInfo(conn, chat)).meta.participants.find(x => [x.id, x.lid, x.phoneNumber].filter(Boolean).map(norm).includes(norm(jid))); } catch { /* no group data */ }
    for (const x of [found?.id, found?.lid, found?.phoneNumber]) if (x) ids.add(norm(x));
    const lm = conn.signalRepository?.lidMapping;
    if (lm && ids.size === 1) try { const o = jid.endsWith('@lid') ? await lm.getPNForLID(jid) : await lm.getLIDForPN(jid); if (o) ids.add(norm(o)); } catch { /* unknown */ }
    return { ids: [...ids], found };
}
/** → name or "Unknown", never a number */
async function nameOf(conn, chat, jid) {
    const { ids, found } = await idsOf(conn, chat, jid), me = [conn.user?.id, conn.user?.lid].filter(Boolean).map(norm);
    for (const i of ids) if (map.has(i)) return map.get(i);
    const own = ids.some(i => me.includes(i)) ? conn.user?.name : '';
    return ok(own) || ok(found?.notify) || ids.map(i => ok(db.data.users[i]?.name) || ok(db.data.stats?.people?.[i]?.n)).find(Boolean) || 'Unknown';
}
/** For cards: { name, pic } */
async function person(conn, chat, jid) {
    const { avatar } = require('./util'), { ids } = await idsOf(conn, chat, jid); let pic = null;
    for (const i of ids) if ((pic = await avatar(conn, i))) break;
    return { name: await nameOf(conn, chat, jid), pic };
}
function attach(conn) {
    const contact = c => learn([c.id, c.lid, c.phoneNumber], c.notify || c.verifiedName);
    conn.ev.on('messages.upsert', ({ messages }) => { for (const { key, pushName } of messages || []) if (pushName) learn(key.fromMe ? [conn.user?.id, conn.user?.lid] : [key.participant || key.remoteJid, key.participantAlt || (key.participant ? null : key.remoteJidAlt)], pushName); });
    for (const e of ['contacts.upsert', 'contacts.update']) conn.ev.on(e, l => (l || []).forEach(contact));
    conn.ev.on('messaging-history.set', ({ contacts }) => (contacts || []).forEach(contact));
}
module.exports = { attach, learn, nameOf, person, flush, ok };
