'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
// yt-dlp is faked for the 403 test, otherwise the real program runs
const cp = require('child_process'), realExec = cp.execFile; let ytFail = 0, ytRuns = 0;
cp.execFile = (f, a, o, cb) => (f !== 'yt-dlp' || !ytFail ? realExec(f, a, o, cb) : (ytRuns++, ytRuns < ytFail ? cb(new Error('x'), '', 'ERROR: unable to download video data: HTTP Error 403: Forbidden') : (require('fs').writeFileSync(a[a.indexOf('-o') + 1], 'x'), cb(null, '{"title":"T","duration":5}', ''))));
const { say, sent, calls, conn, state, fixtures, media, files, H, M, ANNA, BEN, ADM, OWNER, G } = require('./helper');
const { commands, hooks } = require('../lib/command'), db = require('../lib/db'), { publicUrl } = require('../lib/util');
let who = 100; const fresh = () => `${++who}@lid`;
test.before(fixtures);

test('Menu: all commands, category, details', async () => {
    const t = (await say('.menu all')).text; for (const c of commands) if (!c.hidden) assert.ok(t.includes(`.${c.name}`), c.name);
    assert.match((await say('.menu download')).text, /DOWNLOAD[\s\S]*\.play/); assert.match((await say('.menu play')).text, /\.play[\s\S]*Music/);
    assert.match((await say('.menu nonsense')).text, /not found/);
});
test('Rights: admin, owner, group, bot admin, private, banned, old', async () => {
    assert.match((await say('.tagall')).text, /Admins only/); assert.match((await say('.mode private')).text, /Owner only/);
    assert.match((await say('.groupinfo', { chat: '55@s.whatsapp.net' })).text, /Groups only/);
    assert.equal((await say('.ping', { age: 999 })).out.length, 0);
    await say('.mode private', { from: OWNER }); assert.equal((await say('.ping', { from: BEN })).out.length, 0); assert.ok((await say('.ping', { from: OWNER })).out.length); assert.ok((await say('.ping', { fromMe: true })).out.length); await say('.mode public', { from: OWNER });
    await say('.banuser', { from: OWNER, mention: [BEN] }); assert.equal((await say('.ping', { from: BEN })).out.length, 0); await say('.unbanuser', { from: OWNER, mention: [BEN] });
    state.botAdmin = false; await H.groupInfo(conn, G, true); assert.match((await say('.mute', { from: ADM })).text, /need to be an admin/); state.botAdmin = true; await H.groupInfo(conn, G, true);
});
test('Command limit: at most 8 in 10 seconds', async () => {
    const key = i => ({ id: `F${i}`, remoteJid: G, participant: '500@lid' }); H.flood.clear(); const a = sent.length;
    for (let i = 0; i < 12; i++) await H.onMessage(conn, { key: key(i), message: { conversation: '.alive' } }); assert.equal(sent.length - a, 8);
});
test('Kick protects owner, bot and admins', async () => {
    calls.length = 0; for (const j of [OWNER, '99@lid', ADM]) await say('.kick', { from: ADM, mention: [j] }); assert.equal(calls.length, 0);
    assert.match((await say('.kick', { from: ADM, mention: ['4911@s.whatsapp.net'] })).text, /removed/); assert.deepEqual(calls[0].slice(2), [[ANNA], 'remove']);
});
test('Antilink, Antiword', async () => {
    assert.match((await say('.antilink on', { from: ADM })).text, /^✅ \*Antilink\* is now \*on\*\.$/);
    let r = await say('come https://chat.whatsapp.com/abc'); assert.ok(r.out[0].delete); assert.match(r.text, /ANTILINK/);
    assert.equal((await say('https://example.com')).out.length, 0); assert.equal((await say('https://chat.whatsapp.com/abc', { from: ADM })).out.length, 0);
    await say('.antilink all', { from: ADM }); assert.ok((await say('https://example.com')).out[0].delete); await say('.antilink off', { from: ADM });
    await say('.antiword add crap', { from: ADM }); assert.ok((await say('What a crap!')).out[0].delete); assert.equal((await say('scrapbook')).out.length, 0); await say('.antiword off', { from: ADM });
});
test('Antidelete: only own deletions, no view once', async () => {
    await say('.antidelete on', { from: fresh() }); assert.ok(!db.group(G).antidelete); await say('.antidelete on', { from: ADM });
    const del = async (key, by) => { const a = sent.length; await H.onMessage(conn, { key: { id: 'D', remoteJid: G, participant: by }, message: { protocolMessage: { type: 0, key } } }); return sent.slice(a); };
    assert.match((await del((await say('secret')).key, ANNA))[0].text, /ANTIDELETE[\s\S]*secret/); assert.equal((await del((await say('x')).key, ADM)).length, 0);
    const key = { id: 'V1', remoteJid: G, participant: ANNA }; await H.onMessage(conn, { key, message: { viewOnceMessageV2: { message: { imageMessage: {} } } } }); assert.equal((await del(key, ANNA)).length, 0);
    await say('.antidelete off', { from: ADM });
});
test('Welcome with own text, AFK, warnings', async () => {
    await say('.welcome set Hi &user in &group', { from: ADM }); const a = sent.length; for (const h of hooks.group) await h(conn, { chat: G, action: 'add', people: [BEN] }); assert.equal(sent[a].caption, 'Hi @12 in Test');
    await say('.afk lunch', { from: BEN }); assert.match((await say('hey', { mention: [BEN] })).text, /AFK[\s\S]*lunch/); db.data.users[BEN].afk.t -= 9000; assert.match((await say('here', { from: BEN })).text, /back/);
    calls.length = 0; for (let i = 0; i < 3; i++) await say('.warn', { from: ADM, mention: [BEN] }); assert.equal(calls[0][0], 'groupParticipantsUpdate');
});
test('Games: answers without a prefix, TTT for two', async () => {
    const { games } = require('../plugins/games'); await say('.math', { from: fresh() }); const r = await say(games.get(G).solution); assert.match(r.text, /= \?[\s\S]*Anna\* got it/); assert.ok(r.out[0].edit); assert.equal(r.out.length, 1); assert.equal(games.size, 0);
    const g0 = (await say('.ttt', { from: ANNA, mention: [BEN] })).out[0]; assert.ok(Buffer.isBuffer(g0.image)); const mv = await say('9', { from: ANNA }); assert.ok(mv.out[0].image && mv.out[1].delete, 'new picture, old one gone'); assert.equal((await say('9', { from: BEN })).out.length, 0); await say('.stopgame', { from: ANNA }); await say('.ttt', { from: ANNA, mention: [BEN] }); assert.equal((await say('5', { from: ADM })).out.length, 0);
    for (const [p, x] of [[ANNA, 1], [BEN, 4], [ANNA, 2], [BEN, 5]]) await say(String(x), { from: p }); assert.match((await say('3')).text, /wins/); assert.equal(games.size, 0);
    await say('.guess', { from: BEN }); const gg = games.get(G), low = (await say('1', { from: BEN })); assert.ok(low.out[0].edit); for (let i = 0; i < 13; i++) await say('blabla'); const n2 = await say('100', { from: BEN }); assert.ok(games.has(G) ? !n2.out[0].edit && n2.out[1].delete : true, 'far up: new one at the bottom, old one gone'); clearTimeout(gg.timer); games.clear();
    await say('.hangman', { from: BEN }); assert.match((await say('.stopgame', { from: BEN })).text, /Stopped/);
});
test('RPG: no money gets lost, nothing negative, cooldown', async () => {
    const u = fresh(), o = { from: u }; await say('.daily', o); assert.equal(db.user(u).coins, 600); assert.match((await say('.daily', o)).text, /Cooldown/);
    await say('.deposit 200', o); assert.deepEqual([db.user(u).coins, db.user(u).bank], [400, 200]); assert.match((await say('.withdraw 999', o)).text, /Not enough/); assert.match((await say('.pay -5', { ...o, mention: [BEN] })).text, /Amount is missing/);
    const b = db.user(BEN).coins; await say('.pay 100', { ...o, mention: [BEN] }); assert.equal(db.user(BEN).coins, b + 100); assert.equal(db.user(u).coins, 300);
    const w = fresh(); db.user(w); await say('.slot all', { from: w }); assert.ok(db.user(w).coins >= 0);
});
test('Calculator', () => { const { calc } = require('../plugins/tools'); assert.equal(calc('5*(3+2)-2^3'), 17); assert.equal(calc('0,1+0,2'), 0.3); assert.equal(calc('sqrt(16)/2'), 2); for (const b of ['process.exit()', '1/0', '2+', '(1']) assert.throws(() => calc(b)); });
test('Links into the own network are blocked', async () => { for (const u of ['http://127.0.0.1', 'http://localhost:8080', '192.168.0.1', 'file:///c:/x', 'http://169.254.169.254/']) assert.equal(await publicUrl(u), null, u); assert.match((await say('.tiktok http://127.0.0.1/a', { from: fresh() })).text, /Not a TikTok/); assert.match((await say('.play http://192.168.0.1', { from: fresh() })).text, /Not a YouTube/); });
test('Stickers, pictures and audio return real files', async () => {
    const run = async (c, k, field, magic) => { const f = (await say(c, { from: fresh(), quote: k && media(k) })).out[0]; assert.ok(Buffer.isBuffer(f?.[field]), `${c}: ${JSON.stringify(f)?.slice(0, 120)}`); assert.ok(magic.some(x => f[field].subarray(0, 12).toString('latin1').includes(x)), c); return f[field]; };
    const W = ['WEBP'], P = ['PNG', '\xff\xd8'], A = ['ID3', '\xff\xfb'];
    for (const c of ['.sticker', '.circle', '.smeme a | b']) await run(c, 'image', 'sticker', W);
    await run('.sticker', 'video', 'sticker', W); await run('.take x | y', 'sticker', 'sticker', W); await run('.toimg', 'sticker', 'image', P);
    for (const c of ['.ttp Hello World', '.brat hello', '.qc Hey <b> & so', '.dado']) await run(c, null, 'sticker', W);
    const at = await run('.attp Hi', null, 'sticker', W); assert.ok((await M.sharp(at, { animated: true }).metadata()).pages > 1);
    for (const c of commands.filter(x => x.category === 'Image' && /image/.test(x.usage))) await run(`.${c.name} 90`, 'image', 'image', P);
    for (const c of commands.filter(x => x.category === 'Audio' && /\(audio\)$/.test(x.usage) && x.name !== 'toptt')) await run(c.name === 'cut' ? '.cut 0 1' : `.${c.name}`, 'audio', 'audio', A);
    await run('.tomp3', 'video', 'audio', A); await run('.toptt', 'audio', 'audio', ['OggS']);
});
test('Video, Logos, PDF', async () => {
    const one = async (c, k) => (await say(c, { from: fresh(), quote: k && media(k) })).out[0], mp4 = b => Buffer.isBuffer(b) && b.subarray(4, 8).toString() === 'ftyp';
    for (const c of commands.filter(x => x.category === 'Video' && /video/.test(x.usage) && x.name !== 'thumb')) assert.ok(mp4((await one(c.name === 'vcut' ? '.vcut 0 1' : `.${c.name}`, 'video')).video), c.name);
    for (const c of ['black', 'avec', 'waves']) assert.ok(mp4((await one(`.${c}`, 'audio')).video), c); assert.ok((await one('.thumb', 'video')).image.length > 500);
    for (const c of commands.filter(x => x.category === 'Logo')) assert.ok((await one(`.${c.name} Hello <b>`)).image.length > 2000, c.name);
    assert.ok((await M.sharp((await one('.triggered', 'image')).sticker, { animated: true }).metadata()).pages > 1); assert.ok((await M.sharp((await one('.ascii', 'image')).image).metadata()).width > 1000);
    const old = files.stickerMessage; files.stickerMessage = (await one('.attp Hi')).sticker; assert.ok(mp4((await one('.mp4', 'sticker')).video)); files.stickerMessage = old;
    const o = { from: fresh(), quote: media('image') }; await say('.page', o); await say('.page', o); const d = (await say('.topdf', o)).out[0].document, t = d.toString('latin1'); assert.match(t, /^%PDF/); assert.match(t, /Count 2/); const x = +/startxref\n(\d+)/.exec(t)[1]; assert.equal(t.slice(x, x + 4), 'xref'); for (const [i, l] of t.slice(x).split('\n').slice(3, 11).entries()) assert.ok(t.slice(+l.slice(0, 10)).startsWith(`${i + 1} 0 obj`)); if (process.env.PDF_OUT) require('fs').writeFileSync(process.env.PDF_OUT, d);
});
test('Group: filters, tog, antispam, antifake, schedule, vote, counter', async () => {
    await say('.filter servus | Howdy', { from: ADM }); assert.equal((await say('well servus!')).text, 'Howdy'); assert.equal((await say('servusle')).out.length, 0); await say('.stopfilter servus', { from: ADM }); assert.equal((await say('servus')).out.length, 0);
    await say('.tog alive off', { from: ADM }); assert.equal((await say('.alive')).out.length, 0); await say('.tog alive on', { from: ADM }); assert.ok((await say('.alive')).out.length);
    await say('.antispam on', { from: ADM }); let del = 0; for (let i = 0; i < 10; i++) del += (await say('spam', { from: '700@lid' })).out.filter(x => x.delete).length; assert.equal(del, 3); await say('.antispam off', { from: ADM });
    await say('.antifake on 49', { from: ADM }); calls.length = 0; for (const h of hooks.group) await h(conn, { chat: G, action: 'add', people: [ANNA] }); assert.equal(calls.length, 0); await say('.antifake on 43', { from: ADM }); for (const h of hooks.group) await h(conn, { chat: G, action: 'add', people: [ANNA] }); assert.deepEqual(calls[0].slice(2), [[ANNA], 'remove']); for (const h of hooks.group) await h(conn, { chat: G, action: 'add', people: [BEN] }); assert.equal(calls.length, 1); await say('.antifake off', { from: ADM });
    const { schedule } = require('../plugins/activity'); calls.length = 0; const n = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); db.group(G).amute = { at: n, last: '' }; await schedule(conn); await schedule(conn); assert.equal(calls.filter(c => c[0] === 'groupSettingUpdate').length, 1); delete db.group(G).amute;
    await say('.vote Pizza?', { from: ADM }); const a = sent.length; await say('yes'); assert.ok(sent[a].react); assert.match((await say('.msgs')).text, /@11/);
});
test('Four in a row, blackjack, shop, marriage', async () => {
    await say('.connect4', { mention: [BEN] }); let r; for (let i = 0; i < 3; i++) { await say('1'); await say('2', { from: BEN }); } r = await say('1'); assert.match(r.text, /wins/);
    const u = fresh(), o = { from: u }; db.user(u).coins = 5000; for (let i = 0; i < 30; i++) { const c0 = db.user(u).coins; r = await say('.blackjack 100', o); if (!/BLACKJACK!/.test(r.text)) r = await say('stand', o); const d = db.user(u).coins - c0; assert.ok([-100, 0, 100, 150].includes(d), String(d)); }
    db.user(u).coins = 3000; await say('.buy ring', o); assert.equal(db.user(u).coins, 500); assert.match((await say('.buy ring', o)).text, /Not enough/); assert.match((await say('.sell ring 5', o)).text, /missing/); assert.match((await say('.buy constructor', o)).text, /shop/);
    await say('.marry', { ...o, mention: [BEN] }); assert.match((await say('.accept', { from: ANNA })).text, /No open proposal/); assert.match((await say('.accept', { from: BEN })).text, /JUST MARRIED/); assert.equal(db.user(BEN).partner, u); await say('.divorce', { from: BEN }); assert.ok(!db.user(u).partner);
});
test('Every command without input: a clear answer instead of an error', async () => {
    const errs = [], real = console.error; console.error = (...a) => errs.push(a.join(' ')); globalThis.fetch = async () => { throw new Error('offline'); };
    const skip = new Set(['restart', 'backup', 'ytupdate']); const net = /offline/;
    try { for (const c of commands) if (!skip.has(c.name)) { const r = await say(`.${c.name}`, { from: c.owner || c.admin ? OWNER : fresh() }); assert.ok(r.out.length, `.${c.name} says nothing`); } } finally { console.error = real; }
    assert.deepEqual(errs.filter(e => !net.test(e) && !/private/.test(e)), []);
});
test('Buttons off for the banner test', () => say('.buttons off', { from: OWNER }));
test('Cards: menu banner, pictures instead of text, text as a fallback', async () => {
    const u = fresh(), o = { from: u }, B = b => b?.subarray(0, 2).toString('hex') === 'ffd8'; let r = await say('.menu', o);
    assert.ok(B(r.out[0].image)); for (const x of [/Uptime/, /Users : \d/, /Rank : 🥚 Newbie · Level 1/]) assert.match(r.out[0].caption, x); assert.ok(r.out[0].caption.length < 1000); assert.equal(r.out.length, 1); assert.match(r.text, /\*2\* 📥 Download/);
    await say('.setbanner', { from: OWNER, quote: media('image') }); r = await say('.menu', o); const own = await M.sharp(r.out[0].image).metadata(); assert.equal(own.width, 320); await say('.setbanner', { from: OWNER, quote: media('video') }); r = await say('.menu', o); assert.ok(r.out[0].video && r.out[0].gifPlayback); await say('.setbanner reset', { from: OWNER }); assert.equal((await M.sharp((await say('.menu', o)).out[0].image).metadata()).width, 1280);
    await say('.daily', { from: ANNA }); await say('.daily', { from: BEN }); for (const c of ['.balance', '.profile', '.leaderboard']) assert.ok(B((await say(c)).out[0].image), c); assert.ok(B((await say('.ship', { mention: [BEN] })).out[0].image));
    const K = require('../lib/cards'), real = K.money, err = console.error; console.error = () => {}; K.money = () => { throw new Error('x'); }; assert.match((await say('.balance')).text, /Wallet/); K.money = real; console.error = err;
    for (const n of ['x'.repeat(80), '<b>&"', '😀', 'محمد', '']) for (const f of [() => K.profile({ name: n, level: 999, rank: 'Legend', xp: 1e9, next: 2e9, coins: 1e12, count: 9 }), () => K.ranking({ title: 'T', unit: 'C', rows: [{ name: n, value: 1e12 }, { name: n, value: 0 }] }), () => K.money({ id: '1', name: n, wallet: 1e12, bank: 1e12 }), () => K.levelup({ name: n, level: 100, rank: 'x' }), () => K.welcome({ name: n, group: n, count: 3 }), () => K.couple({ a: { name: n }, b: { name: n }, title: 'Married since', sub: 'today' }), () => K.song({ title: n, artist: n, seconds: 5 }), () => K.weather({ city: n || 'x', code: 95, temp: -20, feels: -25, wind: 100, days: [], label: 'Thunderstorm' }), () => K.chart({ name: n, symbol: 'X', price: 0.0000012, change: 0, points: [1, 1, 1], span: '7 days' })]) assert.ok(B(await f()));
});
test('Dashboard: local only, token only, switches work', async () => {
    const D = require('../lib/dashboard'), http = require('http'), srv = D.start(0); await new Promise(r => srv.once('listening', r)); const port = srv.address().port; assert.equal(srv.address().address, '127.0.0.1');
    const q = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((res, rej) => { const x = http.request({ port, host: '127.0.0.1', path: p, method, headers: { host: `localhost:${port}`, ...headers } }, r => { const l = []; r.on('data', d => l.push(d)); r.on('end', () => res({ s: r.statusCode, t: Buffer.concat(l).toString() })); }); x.on('error', rej); x.end(body); });
    const t = /TOKEN='(\w+)'/.exec((await q('/')).t)[1], h = { 'x-token': t, 'content-type': 'application/json' }, set = b => q('/api/set', { method: 'POST', headers: h, body: JSON.stringify(b) });
    assert.equal((await q('/', { headers: { host: 'evil.com' } })).s, 403); assert.equal((await q('/api/state')).s, 401); assert.equal((await q('/api/state', { headers: { 'x-token': t, 'sec-fetch-site': 'cross-site' } })).s, 403);
    const st = JSON.parse((await q('/api/state', { headers: h })).t); assert.ok(st.commands.length > 300); assert.ok(!JSON.stringify(st).includes('secret'));
    assert.equal((await set({ do: 'command', id: 'alive', value: false })).s, 200); assert.equal((await say('.alive', { from: fresh() })).out.length, 0); await set({ do: 'command', id: 'alive', value: true }); assert.ok((await say('.alive', { from: fresh() })).out.length);
    await set({ do: 'group', id: G, key: 'antilink', value: true }); assert.ok((await say('https://chat.whatsapp.com/abc')).out[0].delete); await set({ do: 'group', id: G, key: 'antilink', value: false });
    for (const b of [{ do: 'constructor' }, { do: 'group', id: '__proto__', key: 'on' }, { do: 'group', id: G, key: 'constructor', value: true }, { do: 'command', id: 'menu', value: false }, { do: 'prefix', value: 'a' }, { do: 'user', id: OWNER, value: false }, null]) assert.equal((await set(b)).s, 400, JSON.stringify(b));
    srv.closeAllConnections(); srv.close();
});
test('Own city photo comes first', async () => {
    const fs = require('fs'), f = require('path').join(__dirname, '..', 'cities', '999999999.jpg'); fs.writeFileSync(f, files.imageMessage);
    try { const p = await require('../lib/cityphoto').cityPhoto(999999999); assert.ok(p.data.length > 500); assert.equal(p.credit, ''); } finally { fs.rmSync(f); }
});
test('Names instead of numbers on cards', async () => {
    const N = require('../lib/names'), K = require('../lib/cards'), ev = {}, c2 = { ...conn, user: { ...conn.user, name: 'Botname' }, ev: { on: (k, f) => { ev[k] = f; } } }; N.attach(c2);
    assert.equal(await N.nameOf(c2, G, '14@lid'), 'Unknown'); assert.equal(await N.nameOf(c2, G, '4900@s.whatsapp.net'), 'Botname');
    ev['messages.upsert']({ messages: [{ key: { remoteJid: G, participant: '14:3@lid', participantAlt: '4914@s.whatsapp.net' }, pushName: 'Lena' }] }); assert.equal(await N.nameOf(c2, G, '14@lid'), 'Lena'); assert.equal(await N.nameOf(c2, G, '4914@s.whatsapp.net'), 'Lena');
    ev['contacts.update']([{ id: '4911@s.whatsapp.net', notify: 'Anna K', name: 'Phone book' }]); assert.equal(await N.nameOf(c2, G, ANNA), 'Anna K');
    N.learn(['15@lid'], '+49 170 1234567'); assert.equal(await N.nameOf(c2, G, '15@lid'), 'Unknown');
    const seen = [], real = K.ship; K.ship = o => { seen.push(o.a.name, o.b.name); return real(o); }; await say('.ship', { mention: ['14@lid', '16@lid'] }); K.ship = real; assert.deepEqual(seen, ['Lena', 'Unknown']);
});
test('Short menu: number, editing, buttons, device', async () => {
    const { games } = require('../plugins/games'); for (const x of games.values()) clearTimeout(x.timer); games.clear(); await say('.buttons off', { from: OWNER });
    const u = fresh(), o = { from: u }; await say('.menu', o); let r = await say('2', o); assert.match(r.text, /DOWNLOAD/); r = await say('4', o); assert.ok(r.out[0].edit); assert.match(r.text, /STICKER/);
    assert.equal((await say('2', { from: fresh() })).out.length, 0, 'other people trigger nothing'); assert.equal((await say('99', o)).out.length, 0);
    await say('.math', o); const g = games.get(G); assert.ok(g); assert.ok(!/DOWNLOAD|STICKER/.test((await say('2', o)).text), 'the game comes first'); clearTimeout(g.timer); games.clear();
    for (const q of ['popular', 'new', 'random']) assert.match((await say('.menu ' + q, o)).text, /❏/);
    assert.match((await say('.device', { from: u, id: '3A' + 'B'.repeat(18) })).text, /iPhone/); assert.match((await say('.device', { from: u, id: 'A'.repeat(32) })).text, /Android/);
    r = await say('.btntest', { from: OWNER }); const rel = r.out.filter(x => x.relay); assert.equal(rel.length, 5); assert.ok(rel.every(x => x.nodes[0].tag === 'biz')); assert.ok(rel[2].relay.interactiveMessage.header.imageMessage); assert.equal(rel[4].relay.listMessage.sections[0].rows.length, 21);
    assert.match((await say('.btnok E', o)).text, /button/); assert.equal(require('../lib/db').data.settings.btn?.E, undefined, 'typing does not count'); for (const k of 'CE') for (const id of ['3A' + 'C'.repeat(17) + k, 'D'.repeat(31) + k]) { r = await say('.btnok ' + k, { ...o, tap: true, id }); assert.ok(r.out[0].edit); } assert.match(r.text, /E\* List: iPhone, Android/);
    assert.match((await say('.buttons on', { from: OWNER })).text, /on/); r = await say('.menu', { from: OWNER, fromMe: true }); assert.ok(!/General|number/.test(r.out[0].relay.interactiveMessage.body.text)); r = await say('.menu', o); assert.equal(r.out.length, 1); assert.equal((await say('2', o)).out.length, 0, 'without visible numbers 2 triggers nothing'); assert.deepEqual(r.out[0].relay.interactiveMessage.nativeFlowMessage.buttons.map(b => JSON.parse(b.buttonParamsJson).id), ['.menu list', '.menu popular', '.menu random']);
    r = await say('.menu list', { ...o, tap: true }); assert.equal(r.out[0].relay.listMessage.sections[0].rows[1].rowId, '.menu download'); await say('.menu download', { ...o, tap: true }); r = await say('.menu sticker', { ...o, tap: true }); assert.ok(r.out[0].edit);
    await say('.menu list', { ...o, tap: true }); r = await say('.menu search', { ...o, tap: true }); assert.ok(!r.out[0].edit && /SEARCH/.test(r.out[0].text), 'after a new list the page is sent again at the bottom'); assert.ok(r.out.some(x => x.delete));
    await say('.buttons off', { from: OWNER }); assert.ok((await say('.menu', o)).out[0].image);
});
test('Quiz, song quiz and owner', async () => {
    const { games } = require('../plugins/games'), Q = require('../plugins/quiz'), songs = require('../lib/songs'); for (const x of games.values()) clearTimeout(x.timer); games.clear();
    assert.ok(Q.QUESTIONS.length >= 170); for (const x of Q.QUESTIONS) { assert.ok(Q.NAMES[x.k], x.q); assert.equal(new Set(x.a).size, 4, x.q); } assert.equal(new Set(Q.QUESTIONS.map(x => x.q + x.a[0])).size, Q.QUESTIONS.length);
    const a = fresh(), b = fresh(), ids = r => r.out.find(x => x.relay).relay.interactiveMessage.nativeFlowMessage.buttons.map(x => JSON.parse(x.buttonParamsJson).id), txt = r => r.out.filter(x => x.relay).at(-1).relay.interactiveMessage.body.text;
    await say('.buttons on', { from: OWNER }); let r = await say('.quiz food', { from: a }), i = ids(r), sol = 'ABCD'.indexOf(games.get(G).solution[0]); assert.equal(i.length, 4); assert.match(txt(r), /Food/);
    assert.equal((await say('qalt:A', { from: a, tap: true })).out.length, 0, 'an old button does not count');
    r = await say(i[(sol + 1) % 4], { from: b, tap: true }); assert.ok(r.out.every(x => x.react)); assert.equal((await say(i[sol], { from: b, tap: true })).out.length, 0, 'only one try');
    const c0 = db.user(a).coins; r = await say(i[sol], { from: a, tap: true }); assert.match(txt(r), /got it/); assert.ok(r.out.some(x => x.delete)); assert.ok(db.user(a).coins > c0); assert.deepEqual(ids(r), ['.quiz food']); assert.ok(!games.has(G));
    const seen = new Set(); for (let n = 0; n < 9; n++) { r = await say('.quiz food', { from: OWNER }); seen.add(txt(r).split('\n')[2]); await say('.stopgame', { from: OWNER }); } assert.equal(seen.size, 9, 'no repeats');
    assert.match((await say('.quiz nonsense', { from: a })).text, /quiz geo/);
    const real = [songs.round, songs.clip]; songs.round = async q => (q === 'doesnotexist' ? null : { song: { id: 2, title: 'Two', artist: 'X', seconds: 100 }, label: q, options: [1, 2, 3, 4].map(id => ({ id, text: 'Song ' + id })) }); songs.clip = async () => Buffer.from('x');
    r = await say('.songquiz Eminem | rap', { from: a }); assert.ok(r.out.some(x => x.ptt)); assert.match(txt(r), /Eminem/); r = await say('b', { from: a }); assert.match(txt(r), /B: Song 2/); assert.ok(r.out.at(-2).relay?.interactiveMessage.header.imageMessage || r.out.some(x => x.relay?.interactiveMessage.header.imageMessage));
    assert.match((await say('.songquiz doesnotexist', { from: a })).text, /not found/); [songs.round, songs.clip] = real; await say('.buttons off', { from: OWNER });
    const o = db.user(OWNER); o.coins -= 5000; o.xp += 1e9; o.level = 3; assert.equal(o.level, 161); assert.ok(o.xp < 100 * 161 ** 2); assert.ok(!(db.data.users[OWNER].coins >= 1e15), 'nothing endless is saved');
    assert.match((await say('.slot all', { from: OWNER })).text, /∞/); assert.match((await say('.pay all', { from: OWNER, mention: [a] })).text, /1,000,000/); assert.match((await say('.pay 5000000', { from: OWNER, mention: [a] })).text, /at most/); assert.ok(Number.isSafeInteger(db.user(a).coins));
    assert.match((await say('.rob', { from: a, mention: [OWNER] })).text, /cannot rob/); r = await say('.fight', { from: OWNER }); assert.ok(!/LEVEL/.test(r.text)); r = await say('.leaderboard', { from: OWNER }); assert.match(r.out[0].caption || r.text, /∞ Coins/); JSON.parse(JSON.stringify(db.data));
});
test('Recognise a Pokémon by its shadow', async () => {
    const { games } = require('../plugins/games'), P = require('../lib/pokemon'), real = P.round, a = fresh(), b = fresh(); for (const x of games.values()) clearTimeout(x.timer); games.clear();
    const pic = await M.sharp({ create: { width: 50, height: 50, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer(), mon = { id: 6, name: 'Charizard' };
    P.round = async () => ({ mon, pic, options: [mon, { id: 1, name: 'Bulbasaur' }, { id: 2, name: 'Ivysaur' }, { id: 3, name: 'Venusaur' }] }); await say('.buttons on', { from: OWNER });
    const rel = r => r.out.filter(x => x.relay).at(-1).relay.interactiveMessage; let r = await say('.guesspokemon 1', { from: a }); assert.ok(rel(r).header.imageMessage); assert.equal(rel(r).nativeFlowMessage.buttons.length, 4); assert.ok(!/✅/.test(rel(r).body.text));
    assert.equal((await say('no idea', { from: b })).out.length, 0); r = await say('charizard', { from: b }); assert.match(rel(r).body.text, /got it[\s\S]*Charizard/); assert.ok(rel(r).header.imageMessage); assert.ok(!games.has(G));
    assert.match((await say('.guesspokemon 12', { from: a })).text, /generation/); P.round = real; await say('.buttons off', { from: OWNER });
});
test('YouTube 403: new try, a clear message after three', async () => {
    const err = console.error; console.error = () => {};
    try { ytFail = 3; ytRuns = 0; assert.ok((await say('.play x', { from: fresh() })).out.some(o => o.audio)); assert.equal(ytRuns, 3); ytFail = 9; ytRuns = 0; assert.match((await say('.play x', { from: fresh() })).text, /blocking right now/); assert.equal(ytRuns, 3); } finally { ytFail = 0; console.error = err; }
});
test('Game time starts again after every move', async t => {
    const { games } = require('../plugins/games'), a = fresh(), b = fresh(); for (const x of games.values()) clearTimeout(x.timer); games.clear();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    await say('.ttt', { from: a, mention: [b] }); t.mock.timers.tick(290e3); await say('5', { from: a }); t.mock.timers.tick(290e3); assert.ok(games.get(G), 'still running');
    await say('1', { from: b }); await say('1', { from: a }); t.mock.timers.tick(299e3); assert.ok(games.get(G)); t.mock.timers.tick(2e3); assert.ok(!games.get(G), 'over after 5 minutes without a move');
    await say('.ttt', { from: a }); await say('.stopgame', { from: a }); t.mock.timers.tick(400e3); assert.ok(!games.get(G)); t.mock.timers.reset();
});
