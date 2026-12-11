/* MailTriage business module: local customer email triage + reply drafts (BYOK).
   Flow: import email files (EML/CSV) or pasted text → BYOK triage (intent, urgency,
   priority) → reply draft in three tones → copy or export. v1 does not connect to a
   mailbox and does not send email; you send drafts from your own mailbox.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Triage and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'mailtriage',
  title: 'Triage',
  order: 70,
  async init(ctx) {
    const api = makeMailTriage(ctx.config, ctx);
    ctx.mailtriage = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeMailTriage(config, ctx) {
  const cfg = config || {};
  const triageLimit = makeLimit({ prefix: cfg.limitPrefix || 'mailtriage_triage_', max: cfg.triageMax || 20 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'mailtriage_ai_', max: 20 });

  const TONES = { formal: 'formal and concise', friendly: 'friendly and warm', urgent: 'urgent, direct and apologetic' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }
  function trim(s) { return String(s == null ? '' : s).trim(); }

  function mockTriage() { return { intent: 'support', urgency: 'medium', priority: 2, reply: 'Hi, thanks for reaching out. We are looking into this and will get back to you shortly.' }; }

  async function list() {
    const rows = await ctx.db.getAll('emails');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function addEmail(rec) {
    const from = trim(rec.from);
    const subject = trim(rec.subject);
    const body = trim(rec.body);
    if (!subject && !body) return { ok: false, error: 'Add a subject or body.' };
    const row = { from: from || '(unknown)', subject, body, intent: rec.intent || '', urgency: rec.urgency || '', priority: Number(rec.priority) || 0, reply: rec.reply || '', tone: rec.tone || 'friendly', status: rec.status || 'new', createdAt: nowIso(), updatedAt: nowIso() };
    const id = await ctx.db.add('emails', row);
    return { ok: true, id };
  }

  /* Parse pasted EML-ish text or plain text into an email. */
  function parseEmail(text) {
    const lines = String(text || '').split(/\r?\n/);
    let from = '', subject = '', body = [];
    let inBody = false;
    for (const line of lines) {
      const m = line.match(/^(From|To|Subject):\s*(.*)$/i);
      if (m) {
        if (m[1].toLowerCase() === 'from') from = m[2].trim();
        if (m[1].toLowerCase() === 'subject') subject = m[2].trim();
        continue;
      }
      if (!inBody) { if (line.trim() === '') { inBody = true; } continue; }
      body.push(line);
    }
    if (!from && !subject && !body.join('').trim()) return null;
    return { from, subject, body: body.join('\n').trim() || subject };
  }

  async function triage(id, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI triage limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    const rows = await list();
    const row = rows.find((r) => r.id === id);
    if (!row) return { ok: false, error: 'Email not found.' };
    const tone = opts.tone || row.tone || 'friendly';
    if (opts.mock) { aiLimit.recordUsage(); return { ok: true, data: mockTriage() }; }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const inputText = 'From: ' + row.from + '\nSubject: ' + row.subject + '\nBody: ' + (row.body || '') + '\nTone: ' + (TONES[tone] || TONES.friendly);
    const r = await ctx.gemini.extract(inputText, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    const intent = String(data.intent || 'other');
    const urgency = String(data.urgency || 'medium');
    const reply = String(data.reply || '');
    if (!reply) return { ok: false, error: 'Triage did not return a reply draft. Try again.' };
    aiLimit.recordUsage();
    return { ok: true, data: { intent, urgency, priority: Number(data.priority) || 2, reply } };
  }

  async function applyTriage(id, data, tone) {
    const rows = await list();
    const row = rows.find((r) => r.id === id);
    if (!row) return;
    await ctx.db.update('emails', id, { intent: data.intent, urgency: data.urgency, priority: data.priority, reply: data.reply, tone: tone || row.tone, status: 'triaged', updatedAt: nowIso() });
  }

  async function remove(id) { return ctx.db.remove('emails', id); }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportCsv() {
    const rows = await list();
    const cols = ['from', 'subject', 'intent', 'urgency', 'priority', 'reply', 'status', 'createdAt'];
    const q = (v) => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [cols.join(',')];
    for (const r of rows) lines.push(cols.map((c) => q(r[c])).join(','));
    download('mailtriage-triage.csv', lines.join('\r\n'), 'text/csv');
    return rows.length;
  }

  function badge(v) {
    const map = { high: 'b1', urgent: 'b1', medium: 'b2', low: 'b3', support: 'b2', billing: 'b1', shipping: 'b2', other: 'b3' };
    return '<span class="' + (map[v] || 'b3') + '">' + esc(v) + '</span>';
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Email triage</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($19)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Import</h3>' +
        '<label><span>Paste email text (From / Subject / body) or CSV: from,subject,body</span><textarea data-x="paste" rows="4" placeholder="From: acme@example.com&#10;Subject: Order delayed&#10;Body: My order has not arrived..."></textarea></label>' +
        '<div class="row"><button class="ghost" data-x="file">Choose file (.eml / .txt)</button>' +
        '<button class="ghost" data-x="import">Add pasted text</button></div>' +
        '<input data-x="fileInput" type="file" accept=".eml,.txt,text/plain" style="display:none" />' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow"><h3>Triage list</h3>' +
        '<div class="row"><button class="ghost" data-x="export">Export CSV</button></div>' +
        '<div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — triaged: ' + triageLimit.remaining() + '/' + triageLimit.max +
        ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const renderList = async () => {
      const rows = await list();
      const box = q('list');
      if (!rows.length) { box.innerHTML = '<p class="empty">No emails yet. Paste text or choose a file above.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>From</th><th>Subject</th><th>Intent</th><th>Urgency</th><th>Reply</th><th></th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.from) + '</td><td>' + esc(r.subject) + '</td>' +
          '<td>' + (r.intent ? badge(r.intent) : '—') + '</td><td>' + (r.urgency ? badge(r.urgency) : '—') + '</td>' +
          '<td>' + (r.reply ? '<button class="btn-inline" data-copy="' + r.id + '">Copy draft</button>' : '<button class="btn-inline" data-triage="' + r.id + '">Triage</button>') + '</td>' +
          '<td><button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>';
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this email?')) return;
        await remove(Number(b.dataset.del)); renderList();
      }));
      box.querySelectorAll('[data-triage]').forEach((b) => b.addEventListener('click', async () => {
        const id = Number(b.dataset.triage);
        q('status').textContent = 'Triaging…';
        const r = await triage(id, { mock: true });
        if (!r.ok) { q('status').textContent = r.error; return; }
        await applyTriage(id, r.data, 'friendly');
        q('status').textContent = 'Triaged: ' + r.data.intent + ' / ' + r.data.urgency + '. Reply draft ready.';
        renderLimits(); renderList();
      }));
      box.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
        const id = Number(b.dataset.copy);
        const row = (await list()).find((r) => r.id === id);
        if (row && row.reply) {
          try { await navigator.clipboard.writeText(row.reply); q('status').textContent = 'Reply copied to clipboard.'; }
          catch (e) { q('status').textContent = 'Copy failed — select the reply manually.'; }
        }
      }));
    };
    q('import').addEventListener('click', async () => {
      const text = q('paste').value;
      if (!text.trim()) { q('status').textContent = 'Paste some email text first.'; return; }
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let n = 0;
      if (lines.length && lines[0].includes(',')) {
        for (const line of lines) {
          const p = line.split(',').map((s) => s.trim());
          if (!p[1] && !p[2]) continue;
          const res = await addEmail({ from: p[0] || '', subject: p[1] || '', body: p[2] || '' });
          if (res.ok) n++;
        }
      } else {
        const e = parseEmail(text);
        if (e) { const res = await addEmail(e); if (res.ok) n++; }
      }
      q('paste').value = '';
      q('status').textContent = n ? ('Added ' + n + ' email' + (n === 1 ? '' : 's') + '.') : 'Nothing added — check the format.';
      renderList();
    });
    q('file').addEventListener('click', () => q('fileInput').click());
    q('fileInput').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const text = await file.text();
      const e = parseEmail(text);
      if (!e) { q('status').textContent = 'Could not parse ' + file.name + '.'; return; }
      const res = await addEmail(e);
      q('status').textContent = res.ok ? ('Imported ' + file.name + '.') : res.error;
      ev.target.value = '';
      renderList();
    });
    q('export').addEventListener('click', async () => {
      const n = await exportCsv();
      q('status').textContent = n ? ('Exported ' + n + ' emails.') : 'No emails to export.';
    });
    renderLimits(); renderList();
  }

  return { list, addEmail, triage, applyTriage, remove, exportCsv, render };
}
