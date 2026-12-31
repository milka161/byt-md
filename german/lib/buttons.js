'use strict';
// Antwort-Buttons und Auswahllisten. Baileys sendet sie nicht von selbst: WhatsApp erwartet zusätzlich einen <biz>-Knoten.
// Zwei Bauarten für Buttons (plain/viewonce), weil iPhone und Android nicht immer dieselbe zeigen. Welche geht, zeigt .btntest.
// Listen sind bewusst die klassische listMessage, die neuere single_select-Liste blendet das iPhone aus.
const { generateWAMessageFromContent, prepareWAMessageMedia, normalizeMessageContent } = require('@whiskeysockets/baileys');
const clip = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
async function relay(conn, jid, content, nodes, quoted) {
    const msg = generateWAMessageFromContent(jid, content, { userJid: conn.user?.id, quoted });
    await conn.relayMessage(jid, msg.message, { messageId: msg.key.id, additionalNodes: nodes });
    return msg;
}
/** Antwort-Buttons, normal höchstens 3: buttons = [{ id, text }] */
async function replies(conn, jid, { text, footer, image, buttons, wrap = 'plain', quoted, max = 3 }) {
    const header = { title: '', hasMediaAttachment: false };
    if (image) { header.imageMessage = (await prepareWAMessageMedia({ image }, { upload: conn.waUploadToServer })).imageMessage; header.hasMediaAttachment = true; }
    const inner = {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: { header, body: { text }, ...(footer ? { footer: { text: footer } } : {}), nativeFlowMessage: { buttons: buttons.slice(0, max).map(b => ({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: clip(b.text, 24), id: b.id }) })), messageParamsJson: '', messageVersion: 1 } },
    };
    const nodes = [{ tag: 'biz', attrs: {}, content: [{ tag: 'interactive', attrs: { type: 'native_flow', v: '1' }, content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }] }] }];
    if (!String(jid).endsWith('@g.us')) nodes.push({ tag: 'bot', attrs: { biz_bot: '1' } });
    return relay(conn, jid, wrap === 'viewonce' ? { viewOnceMessage: { message: inner } } : inner, nodes, wrap === 'viewonce' ? undefined : quoted);
}
/** Auswahlliste: sections = [{ title, rows: [{ id, title, desc }] }] */
const list = (conn, jid, { title, text, footer, button, sections, quoted }) => relay(conn, jid, { listMessage: {
    title: title || '', description: text, footerText: footer || '', buttonText: clip(button, 20), listType: 1,
    sections: sections.map(s => ({ title: clip(s.title, 24), rows: s.rows.map(r => ({ rowId: r.id, title: clip(r.title, 24), description: clip(r.desc || '', 72) })) })),
} }, [{ tag: 'biz', attrs: {}, content: [{ tag: 'list', attrs: { type: 'product_list', v: '2' } }] }], quoted);
/** Angetippter Knopf oder Listeneintrag → id, sonst null */
function tapped(message) {
    const c = normalizeMessageContent(message) || {}, nf = c.interactiveResponseMessage?.nativeFlowResponseMessage;
    if (nf?.paramsJson) try { const p = JSON.parse(nf.paramsJson); const id = p.id ?? p.selectedRowId; if (id != null) return String(id); } catch { /* kein Knopf von uns */ }
    return c.buttonsResponseMessage?.selectedButtonId || c.listResponseMessage?.singleSelectReply?.selectedRowId || c.templateButtonReplyMessage?.selectedId || null;
}
module.exports = { replies, list, tapped };
