'use strict';
// MD-Bot-Look: Marken-Banner, Kästen, Status-Tags, Footer – wie bei Levanter/Silva/GataBot.
const C = require('../config');

const BRAND = C.name, STUDIO = C.studio;
const FOOTER = `> ${BRAND} · ${STUDIO}`;
const RULE = '━━━━━━━━━━━━━━';

/** Großer Marken-Kopf fürs Menü */
const banner = (sub = '') =>
    `╭━━━━━━━━━━━━━━╮\n` +
    `   🤖 *${BRAND}*\n` +
    `   「 ${STUDIO} 」\n` +
    `╰━━━━━━━━━━━━━━╯` + (sub ? `\n${sub}` : '');

/** Kasten mit Titel und Zeilen */
const box = (title, lines) =>
    [`╭━━━〔 *${title}* 〕`, ...lines.map(l => `┃ ${l}`), `╰━${RULE}`].join('\n');

const tag = ok => (ok ? '✅' : '❌');
/** „✅ *Anti-Link* ist jetzt *an*.“ – knapp, ohne Erklärsatz */
const toggled = (name, on) => `${tag(on)} *${name}* ist jetzt *${on ? 'an' : 'aus'}*.`;
const status = (name, on) => `${tag(on)} *${name}*: *${on ? 'an' : 'aus'}*`;

/** Footer anhängen (nur wenn der Marken-Name nicht eh schon drinsteht) */
const withFooter = text => (String(text).includes(BRAND) ? String(text) : `${text}\n\n${FOOTER}`);

module.exports = { BRAND, STUDIO, FOOTER, RULE, banner, box, tag, toggled, status, withFooter };
