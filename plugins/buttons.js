'use strict';
// .device und der Button-Test
const { getDevice } = require('@whiskeysockets/baileys');
const { command } = require('../lib/command'), B = require('../lib/buttons'), S = require('../lib/style'), db = require('../lib/db');
const { nameOf } = require('../lib/names'), { norm } = require('../lib/serialize');
const NAME = { ios: 'iPhone', android: 'Android', web: 'WhatsApp Web', desktop: 'Desktop-App', unknown: 'Unbekannt' };
const device = id => getDevice(String(id || ''));

command({ name: 'device', alias: ['getdevice', 'gerät'], usage: '(Nachricht)', desc: 'iPhone, Android oder Web?', category: 'Tools' }, async (m, { conn }) => {
    const q = m.quoted, key = q ? q.key : m.key, who = q ? q.sender : m.sender, mine = [conn.user?.id, conn.user?.lid].filter(Boolean).map(norm).includes(who);
    const d = device(key.id), bot = mine && d === 'web';                // der Bot selbst schreibt mit Web-Kennung
    return m.reply(S.withFooter(S.box('DEVICE', [`👤 ${await nameOf(conn, m.chat, who)}`, `📱 ${bot ? 'Bot oder WhatsApp Web' : NAME[d]}`])));
});

// ── Test: welche Bauart kommt auf welchem Gerät an? Jeder Tipp trägt das Gerät in dieselbe Ergebnis-Nachricht ein. ──
const TESTS = { A: 'Buttons', B: 'Buttons, andere Bauart', C: 'Buttons mit Bild', D: 'Buttons mit Bild, andere Bauart', E: 'Auswahlliste' };
const result = () => (db.data.settings.btn = db.data.settings.btn || {});
const table = () => Object.entries(TESTS).map(([k, t]) => `*${k}* ${t}: ${(result()[k] || []).map(d => NAME[d]).join(', ') || '–'}`).join('\n');
let live = null;                                                          // Ergebnis-Nachricht, die bearbeitet wird
command({ name: 'btntest', desc: 'Test: Wer sieht Buttons?', category: 'Owner', owner: true }, async (m, { conn, args, prefix: p }) => {
    if (args[0] === 'reset') { delete db.data.settings.btn; db.save(); return m.reply('✅ *Test zurückgesetzt.*'); }
    const img = await require('../lib/banner').draw(conn), btn = k => [{ id: `${p}btnok ${k}`, text: `Test ${k}` }];
    const send = { A: () => B.replies(conn, m.chat, { text: `*Test A*\n${TESTS.A}`, buttons: btn('A') }), B: () => B.replies(conn, m.chat, { text: `*Test B*\n${TESTS.B}`, buttons: btn('B'), wrap: 'viewonce' }),
        C: () => B.replies(conn, m.chat, { text: `*Test C*\n${TESTS.C}`, image: img, buttons: btn('C') }), D: () => B.replies(conn, m.chat, { text: `*Test D*\n${TESTS.D}`, image: img, buttons: btn('D'), wrap: 'viewonce' }),
        E: () => B.list(conn, m.chat, { title: 'Test E', text: TESTS.E, button: 'Öffnen', sections: [{ title: 'Antippen', rows: Array.from({ length: 21 }, (_, i) => ({ id: `${p}btnok E`, title: `Eintrag ${i + 1}`, desc: 'Test' })) }] }) };
    await m.reply('🧪 *BUTTON TEST*\n\nEs kommen 5 Nachrichten: *A, B, C, D, E*.\nTippt auf iPhone und Android jeden Knopf an, den ihr seht.');
    for (const [k, fn] of Object.entries(send)) try { await fn(); } catch (e) { console.error(`Button-Test ${k}:`, e.message); }
    const s = await m.send({ text: `📊 *ERGEBNIS*\n\n${table()}` }); live = { chat: m.chat, key: s?.key, t: Date.now() };
});
command({ name: 'btnok', desc: 'Button-Test', hidden: true }, async (m, { conn, args }) => {
    const k = String(args[0] || '').toUpperCase(); if (!m.tap || !Object.hasOwn(TESTS, k)) return m.reply('🧪 Tippe dafür den Knopf im Test an.');
    const d = device(m.key.id), r = result(); r[k] = [...new Set([...(r[k] || []), d])]; db.save();
    await m.react('✅'); const text = `📊 *ERGEBNIS*\n\n${table()}`;
    if (live?.key && live.chat === m.chat && Date.now() - live.t < 12 * 6e4) return conn.sendMessage(m.chat, { text, edit: live.key });
    const s = await m.send({ text }); live = { chat: m.chat, key: s?.key, t: Date.now() };
});
// Bestätigt am 29.12.2026: A bis E kommen auf dem iPhone an, C und E auf Android. Deshalb ist das Menü mit Buttons Standard.
command({ name: 'buttons', usage: '[on|off]', desc: 'Menü mit Buttons', category: 'Owner', owner: true }, (m, { args, prefix: p }) => {
    const st = db.data.settings;
    if (!['on', 'off'].includes(args[0])) return m.reply(`${S.status('Buttons', st.buttons !== 'off')}\n\n> *Usage:*\n- ${p}buttons on\n- ${p}buttons off\n- ${p}btntest`);
    if (args[0] === 'off') st.buttons = 'off'; else delete st.buttons;
    db.save(); return m.reply(S.toggled('Buttons', args[0] === 'on'));
});
module.exports = { device, TESTS };
