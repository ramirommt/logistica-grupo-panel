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
    db.prepare('CREATE TABLE IF NOT EXISTS sedes (id TEXT PRIMARY KEY, name TEXT NOT NULL, admin TEXT NOT NULL DEFAULT \'\', phone TEXT NOT NULL DEFAULT \'\', sort_order INTEGER NOT NULL DEFAULT 0)'),
    db.prepare('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, code TEXT NOT NULL DEFAULT \'\', sede_id TEXT NOT NULL, type TEXT NOT NULL DEFAULT \'semanal\', date TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'programado\', guide_no TEXT NOT NULL DEFAULT \'\', guide_sent INTEGER NOT NULL DEFAULT 0, guide_sent_at TEXT NOT NULL DEFAULT \'\', notes TEXT NOT NULL DEFAULT \'\', history_json TEXT NOT NULL DEFAULT \'{}\', pdf_name TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL DEFAULT (datetime(\'now\')))'),
    db.prepare('CREATE TABLE IF NOT EXISTS guide_pdfs (order_id TEXT PRIMARY KEY, filename TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT \'application/pdf\', data_base64 TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime(\'now\')))'),
    db.prepare('CREATE TABLE IF NOT EXISTS changes (id TEXT PRIMARY KEY, sede_id TEXT NOT NULL, responsable TEXT NOT NULL, doc_type TEXT NOT NULL, doc_no TEXT NOT NULL, reason TEXT NOT NULL, detail TEXT NOT NULL DEFAULT \'\', status TEXT NOT NULL DEFAULT \'pendiente\', created_at TEXT NOT NULL, decision_note TEXT NOT NULL DEFAULT \'\', decided_at TEXT NOT NULL DEFAULT \'\')'),
    db.prepare('CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, text TEXT NOT NULL, sede_id TEXT NOT NULL DEFAULT \'\', priority TEXT NOT NULL DEFAULT \'media\', done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)')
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
      'INSERT OR IGNORE INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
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

  const res = await fetch(`https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_ID}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` },
    body: form
  });
  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error(data?.error?.message || `Error subiendo PDF a Meta (${res.status})`);
  }
  return data.id;
}

async function sendWhatsAppDocument(env, toPhone, mediaId, filename, caption, order, sede) {
  const version = env.WHATSAPP_API_VERSION || 'v21.0';
  const tplName = (env.WHATSAPP_TEMPLATE_NAME || '').trim();

  const payload = tplName
    ? {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'template',
        template: {
          name: tplName,
          language: { code: env.WHATSAPP_TEMPLATE_LANG || 'es' },
          components: [
            {
              type: 'header',
              parameters: [{ type: 'document', document: { id: mediaId, filename } }]
            },
            {
              type: 'body',
              parameters: [
                { type: 'text', text: sede.admin || 'equipo' },
                { type: 'text', text: sede.name || '' },
                { type: 'text', text: order.guide_no || order.code || 'Guía' }
              ]
            }
          ]
        }
      }
    : {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'document',
        document: {
          id: mediaId,
          filename,
          caption
        }
      };

  const res = await fetch(`https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Error enviando WhatsApp (${res.status})`);
  }
  return data;
}

async function dispatchPdfWhatsApp(env, toPhone, pdfRow, caption, order, sede) {
  const mediaId = await uploadPdfToMeta(env, pdfRow);
  const res = await sendWhatsAppDocument(
    env,
    toPhone,
    mediaId,
    pdfRow.filename || 'guia.pdf',
    caption,
    order,
    sede
  );
  return res?.messages?.[0]?.id || '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return json({ ok: true });

    if (!url.pathname.startsWith('/api/')) {
      if (env.ASSETS?.fetch) return env.ASSETS.fetch(request);
      return new Response('ASSETS no disponible', { status: 503 });
    }

    try {
      const db = env.DB;
      if (!db) return json({ error: 'Falta vincular la base D1 (binding DB) en wrangler.toml' }, 500);

      await ensureSeeded(db);

      if (url.pathname === '/api/bootstrap' && request.method === 'GET') {
        const [sedesRes, ordersRes, changesRes, tasksRes] = await Promise.all([
          db.prepare('SELECT id, name, admin, phone FROM sedes ORDER BY sort_order, name').all(),
          db.prepare('SELECT * FROM orders ORDER BY date DESC, created_at DESC').all(),
          db.prepare('SELECT * FROM changes ORDER BY created_at DESC').all(),
          db.prepare('SELECT * FROM tasks ORDER BY done ASC, created_at DESC').all()
        ]);
        const provider = getWhatsAppProvider(env);
        return json({
          sedes: sedesRes.results || [],
          orders: (ordersRes.results || []).map(mapOrder),
          changes: (changesRes.results || []).map(mapChange),
          tasks: (tasksRes.results || []).map(mapTask),
          whatsappConfigured: !!provider,
          whatsappProvider: provider
        });
      }

      if (url.pathname === '/api/kipu-sync' && request.method === 'POST') {
        const body = await request.json();
        const correlativo = String(body.correlativo || '').trim();
        const tienda = String(body.tienda || '').trim();
        if (!correlativo && !tienda) return json({ error: 'Falta correlativo o tienda' }, 400);

        const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const allSedes = (await db.prepare('SELECT * FROM sedes').all()).results || [];
        const tNorm = norm(tienda);
        const matchedSede = allSedes.find(s => norm(s.name) === tNorm) ||
          allSedes.find(s => norm(s.name) && (tNorm.includes(norm(s.name)) || norm(s.name).includes(tNorm))) ||
          null;
        const sedeId = matchedSede ? matchedSede.id : 's_test';

        let isoDate = limaDateISO();
        const dm = String(body.fecha || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (dm) isoDate = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;

        const stamp = limaStamp();
        const existing = correlativo
          ? await db.prepare('SELECT * FROM orders WHERE guide_no = ?').bind(correlativo).first()
          : null;

        let orderId;
        if (existing) {
          orderId = existing.id;
        } else {
          orderId = uid('ord');
          const notes = [body.cantidad ? `Cant: ${body.cantidad}` : '', body.peso ? `Peso: ${body.peso} kg` : ''].filter(Boolean).join(' · ');
          await db.prepare(
            'INSERT INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json) VALUES (?, ?, ?, \'semanal\', ?, \'salio\', ?, 0, \'\', ?, ?)'
          ).bind(orderId, correlativo || `KIPU-${Date.now().toString().slice(-4)}`, sedeId, isoDate, correlativo, notes, JSON.stringify({ programado: stamp, salio: stamp })).run();
        }

        if (body.pdfBase64) {
          const filename = String(body.pdfFilename || `${correlativo || 'guia'}.pdf`).trim();
          const b64 = String(body.pdfBase64).replace(/^data:application\/pdf;base64,/, '');
          if (b64 && b64.length <= 2_800_000) {
            await db.batch([
              db.prepare(
                'INSERT INTO guide_pdfs (order_id, filename, content_type, data_base64, updated_at) VALUES (?, ?, \'application/pdf\', ?, datetime(\'now\')) ON CONFLICT(order_id) DO UPDATE SET filename = excluded.filename, data_base64 = excluded.data_base64, updated_at = datetime(\'now\')'
              ).bind(orderId, filename, b64),
              db.prepare('UPDATE orders SET pdf_name = ? WHERE id = ?').bind(filename, orderId)
            ]);
          }
        }

        return json({ ok: true, orderId, sedeName: matchedSede?.name || tienda });
      }

      const sedeMatch = url.pathname.match(/^\/api\/sedes\/([^/]+)$/);
      if (sedeMatch && request.method === 'PATCH') {
        const id = decodeURIComponent(sedeMatch[1]);
        const body = await request.json();
        await db.prepare('UPDATE sedes SET name = ?, admin = ?, phone = ? WHERE id = ?')
          .bind(String(body.name || '').trim(), String(body.admin || '').trim(), String(body.phone || '').trim(), id)
          .run();
        return json({ ok: true });
      }

      if (url.pathname === '/api/orders/weekly' && request.method === 'POST') {
        const today = limaDateISO();
        const stamp = limaStamp();
        const sedes = (await db.prepare('SELECT id FROM sedes WHERE id != \'s_test\' ORDER BY sort_order').all()).results || [];
        const existing = new Set(
          ((await db.prepare('SELECT sede_id FROM orders WHERE type = \'semanal\' AND date = ?').bind(today).all()).results || [])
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
                'INSERT INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json) VALUES (?, ?, ?, \'semanal\', ?, \'programado\', \'\', 0, \'\', \'\', ?)'
              ).bind(id, code, s.id, today, JSON.stringify({ programado: stamp }))
            );
          }
        });
        if (stmts.length) await db.batch(stmts);
        return json({ ok: true, created });
      }

      if (url.pathname === '/api/orders' && request.method === 'POST') {
        const body = await request.json();
        const id = uid('ord');
        const status = body.status || 'programado';
        const stamp = limaStamp();
        const history = { [status]: stamp };
        const guideSent = body.guideSent ? 1 : 0;
        await db.prepare(
          'INSERT INTO orders (id, code, sede_id, type, date, status, guide_no, guide_sent, guide_sent_at, notes, history_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
          id,
          String(body.code || `PED-${Date.now().toString().slice(-4)}`).trim(),
          body.sedeId,
          body.type || 'adicional',
          body.date || limaDateISO(),
          status,
          String(body.guideNo || '').trim(),
          guideSent,
          guideSent ? stamp : '',
          String(body.notes || '').trim(),
          JSON.stringify(history)
        ).run();
        return json({ ok: true, id }, 201);
      }

      const pdfMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/pdf$/);
      if (pdfMatch && request.method === 'POST') {
        const orderId = decodeURIComponent(pdfMatch[1]);
        const body = await request.json();
        const filename = String(body.filename || 'guia.pdf').trim();
        const b64 = String(body.dataBase64 || '').replace(/^data:application\/pdf;base64,/, '');
        if (!b64) return json({ error: 'PDF vacío' }, 400);
        if (b64.length > 2_800_000) return json({ error: 'El PDF supera 2 MB' }, 413);

        await db.batch([
          db.prepare(
            'INSERT INTO guide_pdfs (order_id, filename, content_type, data_base64, updated_at) VALUES (?, ?, \'application/pdf\', ?, datetime(\'now\')) ON CONFLICT(order_id) DO UPDATE SET filename = excluded.filename, data_base64 = excluded.data_base64, updated_at = datetime(\'now\')'
          ).bind(orderId, filename, b64),
          db.prepare('UPDATE orders SET pdf_name = ? WHERE id = ?').bind(filename, orderId)
        ]);
        return json({ ok: true, filename });
      }

      const sendWspMatch = url.pathname.match(/^\/api\/orders\/([^/]+)\/send-wsp$/);
      if (sendWspMatch && request.method === 'POST') {
        const orderId = decodeURIComponent(sendWspMatch[1]);
        const provider = getWhatsAppProvider(env);
        if (!provider) {
          return json({ error: 'Falta configurar WHATSAPP_TOKEN y WHATSAPP_PHONE_ID en Cloudflare.' }, 400);
        }

        const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
        if (!order) return json({ error: 'Pedido no encontrado' }, 404);

        const sede = await db.prepare('SELECT * FROM sedes WHERE id = ?').bind(order.sede_id).first();
        const toPhone = normalizeWaPhone(sede?.phone);
        if (!toPhone) return json({ error: 'La sede no tiene número de WhatsApp guardado' }, 400);

        const pdfRow = await db.prepare('SELECT * FROM guide_pdfs WHERE order_id = ?').bind(orderId).first();
        if (!pdfRow) return json({ error: 'Primero adjunta el PDF de la guía a este pedido' }, 400);

        const caption = [
          `Hola ${sede?.admin || 'equipo'},`,
          `Guía de remisión para *${sede?.name || ''}*:`,
          `• Pedido: ${order.code || 'Semanal'} (${order.type})`,
          `• Guía: ${order.guide_no || pdfRow.filename}`,
          `• Fecha: ${order.date}`,
          'Por favor confirmar recepción apenas llegue. ¡Gracias!'
        ].join('\n');

        const messageId = await dispatchPdfWhatsApp(env, toPhone, pdfRow, caption, order, sede || {});
        const stamp = limaStamp();
        await db.prepare('UPDATE orders SET guide_sent = 1, guide_sent_at = ? WHERE id = ?')
          .bind(stamp, orderId)
          .run();

        return json({ ok: true, provider, messageId, sentAt: stamp });
      }

      const orderMatch = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
      if (orderMatch) {
        const id = decodeURIComponent(orderMatch[1]);
        if (request.method === 'PATCH') {
          const existing = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
          if (!existing) return json({ error: 'No encontrado' }, 404);
          const body = await request.json();
          const stamp = limaStamp();
          let history = {};
          try { history = JSON.parse(existing.history_json || '{}'); } catch {}

          const nextStatus = body.status ?? existing.status;
          if (body.status && body.status !== existing.status) history[nextStatus] = stamp;

          const nextGuideSent = body.guideSent !== undefined ? (body.guideSent ? 1 : 0) : existing.guide_sent;
          let nextGuideSentAt = existing.guide_sent_at;
          if (body.guideSent !== undefined) {
            nextGuideSentAt = body.guideSent ? (existing.guide_sent_at || stamp) : '';
          }

          await db.prepare(
            'UPDATE orders SET sede_id = ?, type = ?, code = ?, date = ?, status = ?, guide_no = ?, guide_sent = ?, guide_sent_at = ?, notes = ?, history_json = ? WHERE id = ?'
          ).bind(
            body.sedeId ?? existing.sede_id,
            body.type ?? existing.type,
            body.code !== undefined ? String(body.code).trim() : existing.code,
            body.date ?? existing.date,
            nextStatus,
            body.guideNo !== undefined ? String(body.guideNo).trim() : existing.guide_no,
            nextGuideSent,
            nextGuideSentAt,
            body.notes !== undefined ? String(body.notes).trim() : existing.notes,
            JSON.stringify(history),
            id
          ).run();
          return json({ ok: true });
        }
        if (request.method === 'DELETE') {
          await db.batch([
            db.prepare('DELETE FROM guide_pdfs WHERE order_id = ?').bind(id),
            db.prepare('DELETE FROM orders WHERE id = ?').bind(id)
          ]);
          return json({ ok: true });
        }
      }

      if (url.pathname === '/api/changes' && request.method === 'POST') {
        const body = await request.json();
        const id = uid('chg');
        await db.prepare(
          'INSERT INTO changes (id, sede_id, responsable, doc_type, doc_no, reason, detail, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, \'pendiente\', ?)'
        ).bind(
          id,
          body.sedeId,
          String(body.responsable || '').trim(),
          String(body.docType || 'Guía de remisión').trim(),
          String(body.docNo || '').trim(),
          String(body.reason || '').trim(),
          String(body.detail || '').trim(),
          limaStamp()
        ).run();
        return json({ ok: true, id }, 201);
      }

      const changeMatch = url.pathname.match(/^\/api\/changes\/([^/]+)$/);
      if (changeMatch) {
        const id = decodeURIComponent(changeMatch[1]);
        if (request.method === 'PATCH') {
          const body = await request.json();
          const status = body.status || 'pendiente';
          const decidedAt = status === 'pendiente' ? '' : limaStamp();
          const note = body.decisionNote !== undefined ? String(body.decisionNote).trim() : '';
          await db.prepare('UPDATE changes SET status = ?, decision_note = ?, decided_at = ? WHERE id = ?')
            .bind(status, note, decidedAt, id)
            .run();
          return json({ ok: true });
        }
        if (request.method === 'DELETE') {
          await db.prepare('DELETE FROM changes WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
      }

      if (url.pathname === '/api/tasks' && request.method === 'POST') {
        const body = await request.json();
        const id = uid('tsk');
        await db.prepare(
          'INSERT INTO tasks (id, text, sede_id, priority, done, created_at) VALUES (?, ?, ?, ?, 0, ?)'
        ).bind(id, String(body.text || '').trim(), body.sedeId || '', body.priority || 'media', limaStamp()).run();
        return json({ ok: true, id }, 201);
      }

      const taskMatch = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
      if (taskMatch) {
        const id = decodeURIComponent(taskMatch[1]);
        if (request.method === 'PATCH') {
          const body = await request.json();
          await db.prepare('UPDATE tasks SET done = ? WHERE id = ?').bind(body.done ? 1 : 0, id).run();
          return json({ ok: true });
        }
        if (request.method === 'DELETE') {
          await db.prepare('DELETE FROM tasks WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
      }

      return json({ error: 'Ruta no encontrada' }, 404);
    } catch (err) {
      return json({ error: err.message || 'Error interno' }, 500);
    }
  }
};
