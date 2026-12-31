'use strict';
// AI chat through Ollama (runs locally on this PC, free)
const { command } = require('../lib/command');
const db = require('../lib/db'), C = require('../config'), { Say, clip } = require('../lib/util');
const base = () => (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const call = async (path, body) => {
    let r; try { r = await fetch(base() + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(180000) }); } catch { throw new Say('🤖 *AI offline.* (Ollama is not running)'); }
    const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('ollama', j.error); throw new Say('🤖 *AI error.* Check the model: *model*'); } return j;
};
const models = async () => ((await call('/api/tags')).models || []).map(m => m.name);
const mem = new Map(); let busy = false;
command({ name: 'ai', alias: ['gpt', 'chatgpt', 'askai', 'bot'], usage: '<question>', desc: 'AI chat', category: 'AI' }, async (m, { text, prefix: p }) => {
    const ask = [m.quoted?.text && `Quoted message: ${clip(m.quoted.text, 1500)}`, text].filter(Boolean).join('\n\n'); if (!ask) throw new Say(`🤖 *${p}ai <question>*`);
    if (busy) throw new Say('⏳ *The AI is busy.*'); busy = true;
    try {
        const model = db.data.settings.model || process.env.OLLAMA_MODEL || (await models())[0]; if (!model) throw new Say('🤖 *No model installed.*');
        const key = `${m.chat}|${m.uid}`, h = mem.get(key) || [], user = { role: 'user', content: clip(ask, 4000) };
        const j = await call('/api/chat', { model, stream: false, options: { num_predict: 700 }, messages: [{ role: 'system', content: `You are ${C.name}, a WhatsApp bot. Answer briefly and directly in the language of the question.` }, ...h, user] });
        const a = String(j.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim() || '-';
        mem.set(key, [...h, user, { role: 'assistant', content: a }].slice(-8)); if (mem.size > 200) mem.delete(mem.keys().next().value);
        return m.reply(`🤖 ${clip(a, 4000)}`);
    } finally { busy = false; }
});
/** single task without history */
async function once(system, text) {
    if (busy) throw new Say('⏳ *The AI is busy.*'); busy = true;
    try { const model = db.data.settings.model || process.env.OLLAMA_MODEL || (await models())[0]; if (!model) throw new Say('🤖 *No model installed.*'); const j = await call('/api/chat', { model, stream: false, options: { num_predict: 700 }, messages: [{ role: 'system', content: system }, { role: 'user', content: clip(text, 8000) }] }); return clip(String(j.message?.content || '-').replace(/<think>[\s\S]*?<\/think>/g, '').trim(), 4000); } finally { busy = false; }
}
for (const [name, alias, desc, icon, sys] of [['summarize', ['tldr'], 'Summarize a text', '📝', 'Summarize the text in at most 5 short bullet points, in the language of the text.'], ['explain', [], 'Explain it simply', '💡', 'Explain it briefly and simply, as if to a child, in the language of the question.'], ['fixtext', ['grammar'], 'Correct the spelling', '✏️', 'Correct spelling and grammar. Output only the corrected text.'], ['story', ['shortstory'], 'Write a short story', '📖', 'Write a short story (150 words at most) about the topic, in the language of the request.']])
    command({ name, alias, usage: '<text>', desc, category: 'AI' }, async (m, { text, prefix: p }) => { const t = text || m.quoted?.text; if (!t) throw new Say(`${icon} *${p}${name} <text>*`); return m.reply(`${icon} ${await once(sys, t)}`); });
command({ name: 'resetai', desc: 'Delete the AI history', category: 'AI' }, m => { mem.delete(`${m.chat}|${m.uid}`); return m.reply('✅ *History deleted.*'); });
command({ name: 'model', usage: '[name]', desc: 'Choose the AI model', category: 'AI', owner: true }, async (m, { args }) => { const l = await models(); if (!args[0]) return m.reply(`🤖 *MODELS*\n${l.map(x => `➤ ${x}${x === db.data.settings.model ? ' ✅' : ''}`).join('\n') || '-'}`); if (!l.includes(args[0])) throw new Say('❌ *Model not installed.*'); db.data.settings.model = args[0]; db.save(); return m.reply(`✅ *Model:* ${args[0]}`); });
