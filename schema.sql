CREATE TABLE IF NOT EXISTS sedes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  admin TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL DEFAULT '',
  sede_id TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'semanal',
  date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'programado',
  guide_no TEXT NOT NULL DEFAULT '',
  guide_sent INTEGER NOT NULL DEFAULT 0,
  guide_sent_at TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  history_json TEXT NOT NULL DEFAULT '{}',
  pdf_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guide_pdfs (
  order_id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/pdf',
  data_base64 TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS changes (
  id TEXT PRIMARY KEY,
  sede_id TEXT NOT NULL,
  responsable TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  doc_no TEXT NOT NULL,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pendiente',
  created_at TEXT NOT NULL,
  decision_note TEXT NOT NULL DEFAULT '',
  decided_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  sede_id TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'media',
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
