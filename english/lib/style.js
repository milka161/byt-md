'use strict';
// MD bot look: brand banner, boxes, status tags, footer, like Levanter/Silva/GataBot.
const C = require('../config');

const BRAND = C.name, STUDIO = C.studio;
const FOOTER = `> ${BRAND} · ${STUDIO}`;
const RULE = '━━━━━━━━━━━━━━';

/** Large brand header for the menu */
const banner = (sub = '') =>
    `╭━━━━━━━━━━━━━━╮\n` +
    `   🤖 *${BRAND}*\n` +
    `   「 ${STUDIO} 」\n` +
    `╰━━━━━━━━━━━━━━╯` + (sub ? `\n${sub}` : '');

/** Box with title and lines */
const box = (title, lines) =>
    [`╭━━━〔 *${title}* 〕`, ...lines.map(l => `┃ ${l}`), `╰━${RULE}`].join('\n');

const tag = ok => (ok ? '✅' : '❌');
/** "✅ *Anti-Link* is now *on*.", short, without an explanation */
const toggled = (name, on) => `${tag(on)} *${name}* is now *${on ? 'on' : 'off'}*.`;
const status = (name, on) => `${tag(on)} *${name}*: *${on ? 'on' : 'off'}*`;

/** Add the footer (only if the brand name is not in there already) */
const withFooter = text => (String(text).includes(BRAND) ? String(text) : `${text}\n\n${FOOTER}`);

module.exports = { BRAND, STUDIO, FOOTER, RULE, banner, box, tag, toggled, status, withFooter };
