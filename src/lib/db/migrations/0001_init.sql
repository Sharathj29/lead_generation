CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  keywords TEXT NOT NULL DEFAULT '[]',
  locations TEXT NOT NULL DEFAULT '[]',
  recency_days INTEGER NOT NULL DEFAULT 14,
  service_profile TEXT NOT NULL DEFAULT '{}',
  daily_send_cap INTEGER NOT NULL DEFAULT 25,
  follow_up_days TEXT NOT NULL DEFAULT '[3,7]',
  demo_mode BOOLEAN NOT NULL DEFAULT TRUE,
  llm_provider TEXT NOT NULL DEFAULT 'gemini',
  updated_at TEXT NOT NULL DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT,
  website TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  is_agency BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL DEFAULT now()::text
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_domain ON companies(domain);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id),
  status TEXT NOT NULL DEFAULT 'new',
  score INTEGER,
  score_reasons TEXT DEFAULT '[]',
  source TEXT NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  posting_count INTEGER NOT NULL DEFAULT 1,
  last_activity_at TEXT,
  created_at TEXT NOT NULL DEFAULT now()::text,
  updated_at TEXT NOT NULL DEFAULT now()::text
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);

CREATE TABLE IF NOT EXISTS postings (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  company_id INTEGER NOT NULL REFERENCES companies(id),
  title TEXT NOT NULL,
  description TEXT,
  url TEXT,
  location TEXT,
  source TEXT NOT NULL,
  external_id TEXT,
  posted_at TEXT,
  keyword_matched TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL DEFAULT now()::text
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_postings_external ON postings(source, external_id);

CREATE TABLE IF NOT EXISTS contacts (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  company_id INTEGER NOT NULL REFERENCES companies(id),
  name TEXT,
  title TEXT,
  email TEXT,
  phone TEXT,
  confidence REAL,
  source TEXT NOT NULL DEFAULT 'hunter',
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS emails (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  contact_id INTEGER REFERENCES contacts(id),
  sequence INTEGER NOT NULL DEFAULT 1,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  scheduled_for TEXT,
  sent_at TEXT,
  approved_at TEXT,
  message_id TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL DEFAULT now()::text,
  updated_at TEXT NOT NULL DEFAULT now()::text
);
CREATE INDEX IF NOT EXISTS idx_emails_status ON emails(status);

CREATE TABLE IF NOT EXISTS email_events (
  id SERIAL PRIMARY KEY,
  email_id INTEGER NOT NULL REFERENCES emails(id),
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  type TEXT NOT NULL,
  meta TEXT,
  created_at TEXT NOT NULL DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS suppressions (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'unsubscribe',
  created_at TEXT NOT NULL DEFAULT now()::text
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_suppressions_email ON suppressions(email);

CREATE TABLE IF NOT EXISTS inbound_leads (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER REFERENCES leads(id),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL,
  website TEXT,
  message TEXT,
  need TEXT,
  created_at TEXT NOT NULL DEFAULT now()::text
);

CREATE TABLE IF NOT EXISTS campaign_stats_daily (
  id SERIAL PRIMARY KEY,
  day TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0,
  replies INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS inbound_rate_limit (
  id SERIAL PRIMARY KEY,
  bucket_key TEXT NOT NULL,
  window_start TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_inbound_rate_bucket ON inbound_rate_limit(bucket_key, window_start);
