-- 6-stage automation pipeline
ALTER TABLE companies ADD COLUMN IF NOT EXISTS research_profile TEXT DEFAULT '{}';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS research_summary TEXT;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS headcount_range TEXT;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS services_offered TEXT DEFAULT '[]';
ALTER TABLE companies ADD COLUMN IF NOT EXISTS researched_at TEXT;

ALTER TABLE leads ADD COLUMN IF NOT EXISTS pipeline_stage TEXT NOT NULL DEFAULT 'discovery';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS segments TEXT NOT NULL DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS service_categories TEXT DEFAULT '[]';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS primary_contact_id INTEGER;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS meeting_booked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS positive_reply BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS linkedin_url TEXT;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS seniority TEXT;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS department TEXT;

ALTER TABLE emails ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'email';
ALTER TABLE emails ADD COLUMN IF NOT EXISTS linkedin_connection_note TEXT;
ALTER TABLE emails ADD COLUMN IF NOT EXISTS linkedin_followup TEXT;
ALTER TABLE emails ADD COLUMN IF NOT EXISTS linkedin_marked_sent_at TEXT;

CREATE TABLE IF NOT EXISTS stage_history (
  id SERIAL PRIMARY KEY,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  stage TEXT NOT NULL,
  action TEXT NOT NULL DEFAULT 'entered',
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT now()::text
);
CREATE INDEX IF NOT EXISTS idx_stage_history_lead ON stage_history(lead_id);

CREATE TABLE IF NOT EXISTS llm_usage_daily (
  id SERIAL PRIMARY KEY,
  day TEXT NOT NULL,
  call_count INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_llm_usage_day ON llm_usage_daily(day);

CREATE INDEX IF NOT EXISTS idx_leads_pipeline_stage ON leads(pipeline_stage);
