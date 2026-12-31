'use strict';
// Gemeinsame Helfer für die Plugins.
const dns = require('dns').promises, net = require('net');
const pick = a => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const num = jid => String(jid || '').split('@')[0].split(':')[0];
const at = jid => `@${num(jid)}`;
const clip = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const fmt = n => (Number(n) >= 1e15 ? '∞' : Number(n).toLocaleString('de-DE'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function left(ms) {
    let s = Math.max(1, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600); s %= 3600; const mi = Math.floor(s / 60); s %= 60;
    return [h && `${h} Std.`, mi && `${mi} Min.`, !h && s && `${s} Sek.`].filter(Boolean).join(' ');
}
/** „10m“, „2h“, „1d“, „30s“ → ms (oder null) */
const duration = t => { const m = /^(\d{1,4})\s*(s|m|min|h|d)$/i.exec(t || ''); return m ? +m[1] * { s: 1e3, m: 6e4, min: 6e4, h: 36e5, d: 864e5 }[m[2].toLowerCase()] : null; };

const MAX = 60 * 1048576;
async function get(url, { ms = 25000, max = MAX, ...opt } = {}) {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...opt, headers: { 'user-agent': 'md-bot/1.0', ...(opt.headers || {}) } });
    if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
    if (Number(r.headers.get('content-length')) > max) throw new Error('Datei zu groß');
    return r;
}
const json = async (url, o) => (await get(url, o)).json();
const text = async (url, o) => (await get(url, o)).text();
const buffer = async (url, o) => Buffer.from(await (await get(url, o)).arrayBuffer());

/** Link von Nutzern: nur http(s) und nichts im Heimnetz/auf diesem PC. → URL oder null */
async function publicUrl(raw) {
    let u; try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
    if (!/^https?:$/.test(u.protocol) || u.username || !u.hostname.includes('.')) return null;
    const bad = ip => net.isIPv6(ip) ? /^(::|fc|fd|fe[89ab])/i.test(ip) : /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(ip);
    try { const ips = await dns.lookup(u.hostname, { all: true }); return ips.length && !ips.some(x => bad(x.address)) ? u.href : null; } catch { return null; }
}
/** Profilbild als Buffer (10 Min. gemerkt) oder null, wenn es privat ist */
const pics = new Map();
async function avatar(conn, jid) {
    const old = pics.get(jid); if (old && Date.now() - old.t < 6e5) return old.b;
    let b = null; try { b = await buffer(await Promise.race([conn.profilePictureUrl(jid, 'image'), sleep(6000).then(() => { throw new Error('Zeit'); })]), { ms: 6000, max: 5e6 }); } catch { /* privat */ }
    if (pics.size > 300) pics.clear(); pics.set(jid, { t: Date.now(), b }); return b;
}
/** Karte zeichnen; klappt das nicht, kommt null und der Befehl antwortet als Text */
async function card(fn) { try { return await fn(); } catch (e) { console.error('Karte:', e.message); return null; } }
/** Wer ist gemeint? @Erwähnung oder zitierte Nachricht */
const target = m => m.mentioned[0] || m.quoted?.sender || null;
const strip = s => String(s || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<(br|\/p|\/div|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*\n\s*/g, '\n\n').trim();
/** Fehler, deren Text direkt an den Nutzer darf */
class Say extends Error {}
module.exports = { pick, rand, num, at, clip, fmt, sleep, left, duration, get, json, text, buffer, publicUrl, target, strip, avatar, card, Say };
