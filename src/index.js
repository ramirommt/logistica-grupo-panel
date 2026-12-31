const DEFAULT_SEDES = [
  ['s1', 'Rutta Arequipa', 'Yoni Zamudio', '+51944010967', 1],
  ['s2', 'Martina Pucallpa', 'Kianeth Inuma', '+51982119974', 2],
  ['s3', 'Rutta Piura', 'Eduardo Mauricio', '+51926922863', 3],
  ['s4', 'Rutta Tarapoto', 'María Culqui', '+51919289277', 4],
  ['s5', 'Rutta Tumbes', 'Francisco Clavijo', '+51994019502', 5],
  ['s6', 'Rutta Iquitos', 'Karol Pezo', '+51922340122', 6],
  ['s7', 'Martina Talara', 'Jahaira Machare', '+51908820662', 7],
  ['s8', 'Rutta Pucallpa', 'Williams Mosquera', '+51970474095', 8],
  ['s9', 'Martina Iquitos', 'Kelvin Hernández', '+51905455374', 9],
  ['s10', 'Martina Tarapoto', 'Karen Sandoval', '+51933428538', 10],
  ['s11', 'Martina Trujillo', 'José Angulo', '+51913045314', 11],
  ['s12', 'Rutta Trujillo', 'Verónica Mendoza', '+51970474075', 12],
  ['s13', 'Martina Cajamarca', 'Leila Oblitas', '+51919281027', 13],
  ['s14', 'Rutta Chiclayo', 'Diana Niño', '+51924289055', 14],
  ['s15', 'Martina Chiclayo', 'Cindy Vidaurre', '+51992600818', 15],
  ['s16', 'Martina Piura', 'Alexander Reyes', '+51966334983', 16],
  ['s17', 'Martina Anta', 'Giovanni', '+51908889047', 17],
  ['s_test', 'PRUEBA - Mi WhatsApp', 'Ramiro', '+51983430027', 99]
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    }
  });
}

function uid(prefix) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

function limaStamp() {
  const d = new Date(Date.now() - 5 * 3600 * 1000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

function limaDateISO() {
  const d = new Date(Date.now() - 5 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

function normalizeWaPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9 && digits.startsWith('9')) return '51' + digits;
  return digits;
}

async function ensureSeeded(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS sedes (id TEXT PRIMARY KEY, name TEXT NOT NULL, admin TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', sort_order INTEGER NOT NULL DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, code TEXT NOT NULL DEFAULT '', sede_id TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'semanal', date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'programado', guide_no TEXT NOT NULL DEFAULT '', guide_sent INTEGER NOT NULL DEFAULT 0, guide_sent_at TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', history_json TEXT NOT NULL DEFAULT '{}', pdf_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS guide_pdfs (order_id TEXT PRIMARY KEY, filename TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT 'application/pdf', data_base64 TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS changes (id TEXT PRIMARY KEY, sede_id TEXT NOT NULL, responsable TEXT NOT NULL, doc_type TEXT NOT NULL, doc_no TEXT NOT NULL, reason TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pendiente', created_at TEXT NOT NULL, decision_note TEXT NOT NULL DEFAULT '', decided_at TEXT NOT NULL DEFAULT '')`),
    db.prepare(`CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, text TEXT NOT NULL, sede_id TEXT NOT NULL DEFAULT '', priority TEXT NOT NULL DEFAULT 'media', done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`)
  ]);

  const countRow = await db.prepare('SELECT COUNT(*) AS cnt FROM sedes').first();
  if (countRow && countRow.cnt > 0) return;

  const stmts = DEFAULT_SEDES.map(([id, name, admin, phone, sortOrder]) =>
    db.prepare('INSERT OR IGNORE INTO sedes (id, name, admin, phone, sort_order) VALUES (?, ?, ?, ?, ?)')
      .bind(id, name, admin, phone, sortOrder)
  );
  const today = limaDateISO();
  const stamp = limaStamp();
  stmts.push(
    db.prepare(
      `INSERT OR IGNORE INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      'ord_test', 'PED-PRUEBA', 's_test', 'adicional', today, 'salio', 'T001-PRUEBA', 0, '',
      'Pedido de prueba para validar envío de PDF por WhatsApp',
      JSON.stringify({ programado: stamp, salio: stamp })
    )
  );
  await db.batch(stmts);
}

function mapOrder(row) {
  let history = {};
  try { history = JSON.parse(row.history_json || '{}'); } catch {}
  return {
    id: row.id,
    code: row.code,
    sedeId: row.sede_id,
    type: row.type,
    date: row.date,
    status: row.status,
    guideNo: row.guide_no,
    guideSent: !!row.guide_sent,
    guideSentAt: row.guide_sent_at,
    notes: row.notes,
    pdfName: row.pdf_name || '',
    history
  };
}

function mapChange(row) {
  return {
    id: row.id,
    sedeId: row.sede_id,
    responsable: row.responsable,
    docType: row.doc_type,
    docNo: row.doc_no,
    reason: row.reason,
    detail: row.detail,
    status: row.status,
    createdAt: row.created_at,
    decisionNote: row.decision_note,
    decidedAt: row.decided_at
  };
}

function mapTask(row) {
  return {
    id: row.id,
    text: row.text,
    sedeId: row.sede_id,
    priority: row.priority,
    done: !!row.done,
    createdAt: row.created_at
  };
}

function base64ToUint8Array(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function getWhatsAppProvider(env) {
  if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID) return 'meta';
  return '';
}

async function uploadPdfToMeta(env, pdfRow) {
  const version = env.WHATSAPP_API_VERSION || 'v21.0';
  const bytes = base64ToUint8Array(pdfRow.data_base64);
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('file', new Blob([bytes], { type: 'application/pdf' }), pdfRow.filename || 'guia.pdf');

  const res = await fetch(`https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_ID}/media`, { method: 'POST', headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
    body: form
  });
  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error(data?.error?.message || `Error subiendo PDF a Meta (${res.status})`); } return data.id; }  async function sendWhatsAppDocument(env, toPhone, mediaId, filename, caption, order, sede) { const version = env.WHATSAPP_API_VERSION \vert{}\vert{} 'v21.0'; const tplName = (env.WHATSAPP_TEMPLATE_NAME \vert{}\vert{} '').trim();  const payload = tplName ? { messaging_product: 'whatsapp', to: toPhone, type: 'template', template: { name: tplName, language: { code: env.WHATSAPP_TEMPLATE_LANG \vert{}\vert{} 'es' }, components: [ { type: 'header', parameters: [{ type: 'document', document: { id: mediaId, filename } }] }, { type: 'body', parameters: [ { type: 'text', text: sede.admin \vert{}\vert{} 'equipo' }, { type: 'text', text: sede.name \vert{}\vert{} '' }, { type: 'text', text: order.guide_no \vert{}\vert{} order.code \vert{}\vert{} 'Guía' } ] } ] } } : { messaging_product: 'whatsapp', to: toPhone, type: 'document', document: { id: mediaId, filename, caption } };  const res = await fetch(`https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_ID}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Error enviando WhatsApp (${res.status})`); } return data; }  async function dispatchPdfWhatsApp(env, toPhone, pdfRow, caption, order, sede) { const mediaId = await uploadPdfToMeta(env, pdfRow); const res = await sendWhatsAppDocument( env, toPhone, mediaId, pdfRow.filename \vert{}\vert{} 'guia.pdf', caption, order, sede ); return res?.messages?.[0]?.id \vert{}\vert{} ''; }  export default { async fetch(request, env) { const url = new URL(request.url); if (request.method === 'OPTIONS') return json({ ok: true });  if (!url.pathname.startsWith('/api/')) { if (env.ASSETS?.fetch) return env.ASSETS.fetch(request); return new Response('ASSETS no disponible', { status: 503 }); }  try { const db = env.DB; if (!db) return json({ error: 'Falta vincular la base D1 (binding DB) en wrangler.toml' }, 500);  await ensureSeeded(db);  // BOOTSTRAP if (url.pathname === '/api/bootstrap' && request.method === 'GET') { const [sedesRes, ordersRes, changesRes, tasksRes] = await Promise.all([ db.prepare('SELECT id, name, admin, phone FROM sedes ORDER BY sort_order, name').all(), db.prepare('SELECT * FROM orders ORDER BY date DESC, created_at DESC').all(), db.prepare('SELECT * FROM changes ORDER BY created_at DESC').all(), db.prepare('SELECT * FROM tasks ORDER BY done ASC, created_at DESC').all() ]); const provider = getWhatsAppProvider(env); return json({ sedes: sedesRes.results \vert{}\vert{} [], orders: (ordersRes.results \vert{}\vert{} []).map(mapOrder), changes: (changesRes.results \vert{}\vert{} []).map(mapChange), tasks: (tasksRes.results \vert{}\vert{} []).map(mapTask), whatsappConfigured: !!provider, whatsappProvider: provider }); }  // KIPU CHROME EXTENSION SYNC if (url.pathname === '/api/kipu-sync' && request.method === 'POST') { const body = await request.json(); const correlativo = String(body.correlativo \vert{}\vert{} '').trim(); const tienda = String(body.tienda \vert{}\vert{} '').trim(); if (!correlativo && !tienda) return json({ error: 'Falta correlativo o tienda' }, 400);  const norm = s => String(s \vert{}\vert{} '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); const allSedes = (await db.prepare('SELECT * FROM sedes').all()).results \vert{}\vert{} []; const tNorm = norm(tienda); const matchedSede = allSedes.find(s => norm(s.name) === tNorm) \vert{}\vert{} allSedes.find(s => norm(s.name) && (tNorm.includes(norm(s.name)) \vert{}\vert{} norm(s.name).includes(tNorm))) \vert{}\vert{} null; const sedeId = matchedSede ? matchedSede.id : 's_test';  let isoDate = limaDateISO(); const dm = String(body.fecha \vert{}\vert{} '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (dm) isoDate = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;

        const stamp = limaStamp();
        let existing = correlativo
          ? await db.prepare('SELECT * FROM orders WHERE guide_no = ?').bind(correlativo).first()
          : null;

        let orderId;
        if (existing) {
          orderId = existing.id;
        } else {
          orderId = uid('ord');
          const notes = [body.cantidad ? `Cant: ${body.cantidad}` : '', body.peso ? `Peso: ${body.peso} kg` : ''].filter(Boolean).join(' · ');
          await db.prepare(
            `INSERT INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json)
             VALUES (?, ?, ?, 'semanal', ?, 'salio', ?, 0, '', ?, ?)`
          ).bind(orderId, correlativo || `KIPU-${Date.now().toString().slice(-4)}`, sedeId, isoDate, correlativo, notes, JSON.stringify({ programado: stamp, salio: stamp })).run(); }  if (body.pdfBase64) { const filename = String(body.pdfFilename \vert{}\vert{} `${correlativo || 'guia'}.pdf`).trim();
          const b64 = String(body.pdfBase64).replace(/^data:application\/pdf;base64,/, '');
          if (b64 && b64.length <= 2_800_000) {
            await db.batch([
              db.prepare(
                `INSERT INTO guide_pdfs (order_id, filename, content_type, data_base64, updated_at)
                 VALUES (?, ?, 'application/pdf', ?, datetime('now'))
                 ON CONFLICT(order_id) DO UPDATE SET filename = excluded.filename, data_base64 = excluded.data_base64, updated_at = datetime('now')`
              ).bind(orderId, filename, b64),
              db.prepare('UPDATE orders SET pdf_name = ? WHERE id = ?').bind(filename, orderId)
            ]);
          }
        }

        return json({ ok: true, orderId, sedeName: matchedSede?.name || tienda });
      }

      // SEDES
      const sedeMatch = url.pathname.match(/^\/api\/sedes\/([^/]+)$/);
      if (sedeMatch && request.method === 'PATCH') {
        const id = decodeURIComponent(sedeMatch[1]);
        const body = await request.json();
        await db.prepare('UPDATE sedes SET name = ?, admin = ?, phone = ? WHERE id = ?')
          .bind(String(body.name || '').trim(), String(body.admin || '').trim(), String(body.phone || '').trim(), id)
          .run();
        return json({ ok: true });
      }

      // ORDERS: WEEKLY BATCH
      if (url.pathname === '/api/orders/weekly' && request.method === 'POST') {
        const today = limaDateISO();
        const stamp = limaStamp();
        const sedes = (await db.prepare("SELECT id FROM sedes WHERE id != 's_test' ORDER BY sort_order").all()).results || [];
        const existing = new Set(
          ((await db.prepare("SELECT sede_id FROM orders WHERE type = 'semanal' AND date = ?").bind(today).all()).results || [])
            .map(r => r.sede_id)
        );
        const stmts = [];
        let created = 0;
        sedes.forEach((s, idx) => {
          if (!existing.has(s.id)) {
            created++;
            const id = uid('ord');
            const code = `SEM-${today.slice(5).replace('-', '')}-${String(idx + 1).padStart(2, '0')}`;
            stmts.push(
              db.prepare(
                `INSERT INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_
