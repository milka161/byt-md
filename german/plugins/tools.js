'use strict';
const { command, on } = require('../lib/command');
const db = require('../lib/db');
const { Say, json, text: getText, buffer, publicUrl, clip, strip, duration, left, target, at } = require('../lib/util');
const cat = 'Tools', q = encodeURIComponent;
const need = (t, u) => { if (!t) throw new Say(`⌨️ *${u}*`); return t; };

command({ name: 'translate', alias: ['tr', 'trt'], usage: '<sprache> <text>', desc: 'Übersetzen', category: cat }, async (m, { args, prefix: p }) => {
    const a = [...args], l = /^[a-z]{2}(-[a-z]{2})?$/i.test(a[0] || '') ? a.shift().toLowerCase() : 'de', t = need(a.join(' ') || m.quoted?.text, `${p}translate en Guten Morgen`);
    const j = await json(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${l}&dt=t&q=${q(clip(t, 1500))}`);
    return m.reply(`🌐 *${String(j[2]).toUpperCase()} ➜ ${l.toUpperCase()}*\n\n${j[0].map(x => x[0]).join('')}`);
});
/** Kleiner Taschenrechner ohne eval: + - * / % ^ ( ) sqrt pi */
function calc(src) {
    const s = src.toLowerCase().replace(/,/g, '.').replace(/[×x]/g, '*').replace(/[÷:]/g, '/').replace(/\*\*/g, '^').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/\s+/g, ''); let i = 0;
    const bad = () => { throw new Say('❌ *Ungültige Rechnung.*'); };
    const atom = () => {
        if (s[i] === '-') { i++; return -pow(); } if (s[i] === '+') { i++; return pow(); }
        if (s.startsWith('sqrt', i)) { i += 4; return Math.sqrt(atom()); } if (s.startsWith('pi', i)) { i += 2; return Math.PI; }
        if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') bad(); return v; }
        const n = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i)); if (!n) bad(); i += n[0].length; return +n[0];
    };
    const pow = () => { const a = atom(); if (s[i] === '^') { i++; return a ** pow(); } return a; };
    const mul = () => { let a = pow(); while (/[*/%]/.test(s[i] || '')) { const o = s[i++], b = pow(); a = o === '*' ? a * b : o === '/' ? a / b : a % b; } return a; };
    const sum = () => { let a = mul(); while (/[+-]/.test(s[i] || '')) { const o = s[i++], b = mul(); a = o === '+' ? a + b : a - b; } return a; };
    if (s.length > 200) bad(); const v = sum(); if (i < s.length || !Number.isFinite(v)) bad(); return +v.toPrecision(14);
}
command({ name: 'calc', alias: ['calculator', 'rechner'], usage: '<rechnung>', desc: 'Taschenrechner', category: cat }, (m, { text, prefix: p }) => m.reply(`🧮 *${need(text, `${p}calc 5*(3+2)`)}* = *${calc(text).toLocaleString('de-DE', { maximumFractionDigits: 10 })}*`));
command({ name: 'qr', alias: ['qrcode'], usage: '<text>', desc: 'QR-Code erstellen', category: cat }, async (m, { text, prefix: p }) => m.send({ image: await buffer(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=20&data=${q(clip(need(text, `${p}qr <text>`), 900))}`), caption: '✅ *QR-Code*' }));
command({ name: 'ss', alias: ['ssweb'], usage: '<link>', desc: 'Screenshot einer Website', category: cat }, async (m, { args, prefix: p }) => { const u = await publicUrl(need(args[0], `${p}ss <link>`)); if (!u) throw new Say('❌ *Ungültiger Link.*'); return m.send({ image: await buffer(`https://image.thum.io/get/width/1200/crop/900/noanimate/${u}`, { ms: 45000 }), caption: `📸 ${u}` }); });
command({ name: 'short', alias: ['tinyurl', 'acortar'], usage: '<link>', desc: 'Link kürzen', category: cat }, async (m, { args, prefix: p }) => { const u = await publicUrl(need(args[0], `${p}short <link>`)); if (!u) throw new Say('❌ *Ungültiger Link.*'); return m.reply(`🔗 ${await getText(`https://tinyurl.com/api-create.php?url=${q(u)}`)}`); });
command({ name: 'base64', usage: '<e|d> <text>', desc: 'Base64 kodieren/dekodieren', category: cat }, (m, { args, prefix: p }) => { const t = args.slice(1).join(' '); if (!['e', 'd'].includes(args[0]) || !t) throw new Say(`⌨️ *${p}base64 e | d <text>*`); return m.reply(args[0] === 'e' ? Buffer.from(t).toString('base64') : Buffer.from(t, 'base64').toString('utf8') || '-'); });
const MO = Object.fromEntries('a.- b-... c-.-. d-.. e. f..-. g--. h.... i.. j.--- k-.- l.-.. m-- n-. o--- p.--. q--.- r.-. s... t- u..- v...- w.-- x-..- y-.-- z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----. ä.-.- ö---. ü..-- ?..--..'.split(' ').map(x => [x[0], x.slice(1)]));
command({ name: 'morse', usage: '<text|code>', desc: 'Morsecode', category: cat }, (m, { text, prefix: p }) => { need(text, `${p}morse <text>`); const back = Object.fromEntries(Object.entries(MO).map(([k, v]) => [v, k])); return m.reply(/^[.\-/\s]+$/.test(text) ? text.trim().split(/\s*\/\s*/).map(w => w.split(/\s+/).map(c => back[c] || '?').join('')).join(' ').toUpperCase() : text.toLowerCase().split(/\s+/).map(w => [...w].map(c => MO[c] || '').filter(Boolean).join(' ')).join(' / ') || '-'); });
const range = (U, l, d) => t => [...t].map(c => { const n = c.charCodeAt(0); return n >= 65 && n <= 90 ? String.fromCodePoint(U + n - 65) : n >= 97 && n <= 122 ? String.fromCodePoint(l + n - 97) : d && n >= 48 && n <= 57 ? String.fromCodePoint(d + n - 48) : c; }).join('');
const small = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'][i]]));
const STYLES = [range(0x1D400, 0x1D41A, 0x1D7CE), range(0x1D468, 0x1D482), range(0x1D4D0, 0x1D4EA), range(0x1D56C, 0x1D586), range(0x1D5D4, 0x1D5EE, 0x1D7EC), range(0x1D63C, 0x1D656), range(0x1D670, 0x1D68A, 0x1D7F6), range(0xFF21, 0xFF41, 0xFF10), range(0x24B6, 0x24D0), t => [...t.toLowerCase()].map(c => small[c] || c).join(''), t => [...t].join('\u0336') + '\u0336'];
command({ name: 'fancy', alias: ['styletext', 'font'], usage: '[nr] <text>', desc: 'Schriftarten', category: cat }, (m, { args, prefix: p }) => { const n = args.length > 1 && +args[0], one = n >= 1 && n <= STYLES.length, t = clip(need(args.slice(one ? 1 : 0).join(' ') || m.quoted?.text, `${p}fancy <text>`), 200); return m.reply(one ? STYLES[n - 1](t) : STYLES.map((f, i) => `*${i + 1}.* ${f(t)}`).join('\n')); });
command({ name: 'readmore', usage: '<oben> | <unten>', desc: '„Mehr lesen“ einbauen', category: cat }, (m, { text, conn, prefix: p }) => { const [a, ...b] = need(text, `${p}readmore oben | unten`).split('|'); return conn.sendMessage(m.chat, { text: a.trim() + String.fromCharCode(8206).repeat(4001) + b.join('|').trim() }); });
command({ name: 'time', alias: ['tz', 'uhrzeit'], usage: '[Europe/Vienna]', desc: 'Uhrzeit weltweit', category: cat }, (m, { args }) => { const f = z => new Date().toLocaleString('de-DE', { timeZone: z, weekday: 'short', hour: '2-digit', minute: '2-digit' }); if (args[0]) { try { return m.reply(`🕐 *${args[0]}*\n${f(args[0])}`); } catch { throw new Say('❌ *Unbekannt.* Beispiel: Asia/Tokyo'); } } return m.reply(`🕐 *ZEIT*\n\n${[['🇦🇹', 'Europe/Vienna'], ['🇬🇧', 'Europe/London'], ['🇹🇷', 'Europe/Istanbul'], ['🇺🇸', 'America/New_York'], ['🇧🇷', 'America/Sao_Paulo'], ['🇮🇳', 'Asia/Kolkata'], ['🇯🇵', 'Asia/Tokyo']].map(([e, z]) => `${e} ${z.split('/')[1].replace('_', ' ')}: ${f(z)}`).join('\n')}`); });
command({ name: 'pp', alias: ['getpp'], usage: '@user', desc: 'Profilbild holen', category: cat }, async (m, { conn }) => { const t = target(m) || m.sender; let u; try { u = await conn.profilePictureUrl(t, 'image'); } catch { /* privat */ } if (!u) throw new Say('❌ *Kein Profilbild sichtbar.*'); return m.send({ image: { url: u }, caption: `🖼️ ${at(t)}`, mentions: [t] }); });

// ── Notizen (pro Chat) ──
const notes = m => (db.data.notes[m.chat] = db.data.notes[m.chat] || {});
command({ name: 'save', usage: '<name> <text>', desc: 'Notiz speichern', category: cat }, (m, { args, text, prefix: p }) => { const k = (args[0] || '').toLowerCase(), v = text.slice((args[0] || '').length).trim() || m.quoted?.text; if (!k || !v) throw new Say(`⌨️ *${p}save <name> <text>*`); const n = notes(m); if (!Object.hasOwn(n, k) && Object.keys(n).length >= 50) throw new Say('❌ *Maximal 50 Notizen.*'); n[k] = clip(v, 2000); db.save(); return m.reply(`✅ *${k}* gespeichert.`); });
command({ name: 'get', usage: '<name>', desc: 'Notiz abrufen', category: cat }, (m, { args }) => { const k = (args[0] || '').toLowerCase(), n = notes(m); if (!Object.hasOwn(n, k)) throw new Say('❌ *Nicht gefunden.*'); return m.reply(n[k]); });
command({ name: 'notes', alias: ['savelist'], desc: 'Alle Notizen', category: cat }, m => m.reply(`🗒️ *NOTES*\n${Object.keys(notes(m)).map(k => `➤ ${k}`).join('\n') || '-'}`));
command({ name: 'delnote', usage: '<name>', desc: 'Notiz löschen', category: cat }, async (m, { args }) => { if (!m.isOwner && m.isGroup && !await m.isAdmin()) throw new Say('🛡️ *Nur für Admins!*'); const k = (args[0] || '').toLowerCase(), n = notes(m); if (!Object.hasOwn(n, k)) throw new Say('❌ *Nicht gefunden.*'); delete n[k]; db.save(); return m.reply(`✅ *${k}* gelöscht.`); });

// ── Erinnerungen (überstehen einen Neustart) ──
command({ name: 'reminder', alias: ['remind'], usage: '<10m|2h|1d> <text>', desc: 'Erinnerung', category: cat }, (m, { args, prefix: p }) => { const ms = duration(args[0]), t = args.slice(1).join(' '); if (!ms || !t) throw new Say(`⏰ *${p}reminder 10m Pizza*`); if (ms > 30 * 864e5) throw new Say('❌ *Maximal 30 Tage.*'); if (db.data.reminders.filter(r => r.uid === m.uid).length >= 10) throw new Say('❌ *Maximal 10 Erinnerungen.*'); db.data.reminders.push({ at: Date.now() + ms, chat: m.chat, jid: m.sender, uid: m.uid, text: clip(t, 500) }); db.save(); return m.reply(`⏰ *In ${left(ms)}:* ${t}`); });
let tick = null;
on('connect', conn => { clearInterval(tick); tick = setInterval(async () => { for (const r of db.data.reminders.filter(x => x.at <= Date.now())) { try { await conn.sendMessage(r.chat, { text: `⏰ *REMINDER* ${at(r.jid)}\n${r.text}`, mentions: [r.jid] }); db.data.reminders = db.data.reminders.filter(x => x !== r); db.save(); } catch { break; } } }, 10000); tick.unref(); });

// ── Wegwerf-Mail (nur im Privatchat, sonst liest die Gruppe mit) ──
const box = new Map(), gm = p => json(`https://api.guerrillamail.com/ajax.php?${new URLSearchParams(p)}`);
const priv = m => { if (m.isGroup) throw new Say('✉️ *Nur im Privatchat!*'); };
command({ name: 'tempmail', alias: ['dropmail'], usage: '[new]', desc: 'Wegwerf-Mail', category: cat }, async (m, { args, prefix: p }) => { priv(m); let b = box.get(m.uid); if (!b || args[0] === 'new') { const j = await gm({ f: 'get_email_address' }); b = { mail: j.email_addr, sid: j.sid_token, ids: [] }; box.set(m.uid, b); } return m.reply(`📧 *TEMPMAIL*\n\n${b.mail}\n\n> *Usage:*\n- ${p}inbox\n- ${p}inbox <nr>\n- ${p}tempmail new`); });
command({ name: 'inbox', usage: '[nr]', desc: 'Mails der Wegwerf-Mail', category: cat }, async (m, { args, prefix: p }) => {
    priv(m); const b = box.get(m.uid); if (!b) throw new Say(`📧 Zuerst *${p}tempmail*`);
    if (args[0]) { const id = b.ids[args[0] - 1]; if (!id) throw new Say('❌ *Nicht gefunden.*'); const j = await gm({ f: 'fetch_email', email_id: id, sid_token: b.sid }); return m.reply(`📧 *${strip(j.mail_subject)}*\n👤 ${strip(j.mail_from)}\n\n${clip(strip(j.mail_body), 3000)}`); }
    const l = (await gm({ f: 'get_email_list', offset: 0, sid_token: b.sid })).list || []; b.ids = l.map(x => x.mail_id);
    return m.reply(`📬 *INBOX* ${b.mail}\n\n${l.slice(0, 10).map((x, i) => `*${i + 1}.* ${strip(x.mail_subject)}\n👤 ${strip(x.mail_from)}`).join('\n\n') || '📭 Leer.'}`);
});
module.exports = { calc };
