// 問卷開放時，寄 Gmail 通知給所有用 Google 登入過的使用者（由 GitHub Actions 每 15 分鐘檢查一次）
import admin from 'firebase-admin';
import nodemailer from 'nodemailer';
import fs from 'node:fs';

const sa = JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
const APP = 'https://stray-radar.github.io/trail/#survey';

const cfg = (await db.doc('config/survey').get()).data();
if (!cfg || !cfg.active) { console.log('問卷沒有開放，不寄信'); process.exit(0); }
if (cfg.mail === false) { console.log('管理員關掉了 Gmail 通知'); process.exit(0); }
const sid = cfg.id || 'post1';
const link = uid => cfg.formUrl ? String(cfg.formUrl).replace(/UID(?=&|$)/, encodeURIComponent(uid)) : APP;

// 收件人：用 Google 登入過、有 Email 的帳號；排除管理員、已填答、已寄過的人
const admins = new Set((await db.collection('admins').get()).docs.map(d => d.id));
const done = new Set((await db.collection('surveyResponses').where('sid', '==', sid).get()).docs.map(d => d.data().uid));
const sent = new Set((await db.collection('surveyMail').where('sid', '==', sid).get()).docs.map(d => d.data().uid));
const to = [];
let page;
do {
  const r = await admin.auth().listUsers(1000, page);
  for (const u of r.users) {
    const email = u.email || (u.providerData.find(p => p.email) || {}).email;
    if (!email || u.disabled || admins.has(u.uid) || done.has(u.uid) || sent.has(u.uid)) continue;
    to.push({ uid: u.uid, email, name: u.displayName || '' });
  }
  page = r.pageToken;
} while (page);
console.log(`問卷 ${sid}：要寄 ${to.length} 封（已填 ${done.size}、已寄過 ${sent.size}）`);
if (!to.length) process.exit(0);

const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
if (!GMAIL_USER || !GMAIL_APP_PASSWORD) { console.log('::error::還沒設定 GMAIL_USER / GMAIL_APP_PASSWORD'); process.exit(1); }
const mail = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let ok = 0, fail = 0;
for (const u of to) {
  const URL = link(u.uid);
  try {
    await mail.sendMail({
      from: `浪浪雷達 <${GMAIL_USER}>`, to: u.email,
      subject: `📝 ${cfg.title || '浪浪雷達使用後問卷'}`,
      text: `${u.name ? u.name + ' 你好，' : '你好，'}\n\n${cfg.intro || ''}\n\n填寫問卷（約 2～3 分鐘）：${URL}\n\n謝謝你幫忙記錄校園狗狗！\n\n不想再收到通知，直接回這封信告訴我們就好。`,
      html: `<div style="font-family:sans-serif;font-size:16px;line-height:1.6;max-width:520px">
        <p>${u.name ? esc(u.name) + ' 你好，' : '你好，'}</p><p>${esc(cfg.intro)}</p>
        <p><a href="${URL}" style="display:inline-block;background:#ff5a36;color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700">填寫問卷（約 2～3 分鐘）</a></p>
        <p style="color:#666;font-size:14px">謝謝你幫忙記錄校園狗狗！🐾<br>不想再收到通知，直接回這封信告訴我們就好。</p></div>`
    });
    await db.doc(`surveyMail/${sid}_${u.uid}`).set({ sid, uid: u.uid, t: Date.now() });
    ok++;
  } catch (e) { fail++; console.log('寄送失敗', u.uid, e.message); }
  await new Promise(r => setTimeout(r, 1500));
}
await db.doc('config/surveyMail').set({ sid, last: Date.now(), ok: admin.firestore.FieldValue.increment(ok), fail }, { merge: true });
console.log(`完成：成功 ${ok}、失敗 ${fail}`);
