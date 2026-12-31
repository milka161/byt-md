'use strict';
// KI-Chat über Ollama (läuft lokal auf diesem PC, kostenlos)
const { command } = require('../lib/command');
const db = require('../lib/db'), C = require('../config'), { Say, clip } = require('../lib/util');
const base = () => (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const call = async (path, body) => {
    let r; try { r = await fetch(base() + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(180000) }); } catch { throw new Say('🤖 *KI offline.* (Ollama läuft nicht)'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('ollama', j.error); throw new Say('🤖 *KI-Fehler.* Modell prüfen: *model*'); } return j;
};
const models = async () => ((await call('/api/tags')).models || []).map(m => m.name);
const mem = new Map(); let busy = false;
command({ name: 'ai', alias: ['gpt', 'chatgpt', 'ki', 'bot'], usage: '<frage>', desc: 'KI-Chat', category: 'KI' }, async (m, { text, prefix: p }) => {
    const ask = [m.quoted?.text && `Zitierte Nachricht: ${clip(m.quoted.text, 1500)}`, text].filter(Boolean).join('\n\n'); if (!ask) throw new Say(`🤖 *${p}ai <frage>*`);
    if (busy) throw new Say('⏳ *KI ist beschäftigt.*'); busy = true;
    try {
        const model = db.data.settings.model || process.env.OLLAMA_MODEL || (await models())[0]; if (!model) throw new Say('🤖 *Kein Modell installiert.*');
        const key = `${m.chat}|${m.uid}`, h = mem.get(key) || [], user = { role: 'user', content: clip(ask, 4000) };
        const j = await call('/api/chat', { model, stream: false, options: { num_predict: 700 }, messages: [{ role: 'system', content: `Du bist ${C.name}, ein WhatsApp-Bot. Antworte kurz und direkt in der Sprache der Frage.` }, ...h, user] });
        const a = String(j.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim() || '-';
        mem.set(key, [...h, user, { role: 'assistant', content: a }].slice(-8)); if (mem.size > 200) mem.delete(mem.keys().next().value);
        return m.reply(`🤖 ${clip(a, 4000)}`);
    } finally { busy = false; }
});
/** einzelne Aufgabe ohne Verlauf */
async function once(system, text) {
    if (busy) throw new Say('⏳ *KI ist beschäftigt.*'); busy = true;
    try { const model = db.data.settings.model || process.env.OLLAMA_MODEL || (await models())[0]; if (!model) throw new Say('🤖 *Kein Modell installiert.*'); const j = await call('/api/chat', { model, stream: false, options: { num_predict: 700 }, messages: [{ role: 'system', content: system }, { role: 'user', content: clip(text, 8000) }] }); return clip(String(j.message?.content || '-').replace(/<think>[\s\S]*?<\/think>/g, '').trim(), 4000); } finally { busy = false; }
}
for (const [name, alias, desc, icon, sys] of [['summarize', ['tldr'], 'Text zusammenfassen', '📝', 'Fasse den Text in höchstens 5 kurzen Stichpunkten zusammen, in der Sprache des Textes.'], ['explain', [], 'Einfach erklären', '💡', 'Erkläre es kurz und einfach, wie für ein Kind, in der Sprache der Frage.'], ['fixtext', ['korrektur'], 'Rechtschreibung korrigieren', '✏️', 'Korrigiere Rechtschreibung und Grammatik. Gib nur den korrigierten Text aus.'], ['story', ['geschichte'], 'Kurzgeschichte schreiben', '📖', 'Schreibe eine kurze Geschichte (höchstens 150 Wörter) zum Thema, in der Sprache der Anfrage.']])
    command({ name, alias, usage: '<text>', desc, category: 'KI' }, async (m, { text, prefix: p }) => { const t = text || m.quoted?.text; if (!t) throw new Say(`${icon} *${p}${name} <text>*`); return m.reply(`${icon} ${await once(sys, t)}`); });
command({ name: 'resetai', desc: 'KI-Verlauf löschen', category: 'KI' }, m => { mem.delete(`${m.chat}|${m.uid}`); return m.reply('✅ *Verlauf gelöscht.*'); });
command({ name: 'model', usage: '[name]', desc: 'KI-Modell wählen', category: 'KI', owner: true }, async (m, { args }) => { const l = await models(); if (!args[0]) return m.reply(`🤖 *MODELS*\n${l.map(x => `➤ ${x}${x === db.data.settings.model ? ' ✅' : ''}`).join('\n') || '-'}`); if (!l.includes(args[0])) throw new Say('❌ *Modell nicht installiert.*'); db.data.settings.model = args[0]; db.save(); return m.reply(`✅ *Modell:* ${args[0]}`); });
