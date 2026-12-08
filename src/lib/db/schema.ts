import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const leadStatuses = [
  "new",
  "qualified",
  "drafted",
  "approved",
  "sent",
  "replied",
  "interested",
  "not_interested",
  "unsubscribed",
] as const;

export type LeadStatus = (typeof leadStatuses)[number];

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  keywords: text("keywords").notNull().default("[]"),
  locations: text("locations").notNull().default("[]"),
  recencyDays: integer("recency_days").notNull().default(14),
  serviceProfile: text("service_profile").notNull().default("{}"),
  dailySendCap: integer("daily_send_cap").notNull().default(25),
  followUpDays: text("follow_up_days").notNull().default("[3,7]"),
  demoMode: boolean("demo_mode").notNull().default(true),
  llmProvider: text("llm_provider").notNull().default("gemini"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`now()`),
});

export const companies = pgTable(
  "companies",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    domain: text("domain"),
    website: text("website"),
    isSample: boolean("is_sample").notNull().default(false),
    isAgency: boolean("is_agency").notNull().default(false),
    researchProfile: text("research_profile").default("{}"),
    researchSummary: text("research_summary"),
    headcountRange: text("headcount_range"),
    servicesOffered: text("services_offered").default("[]"),
    researchedAt: text("researched_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex("idx_companies_domain").on(t.domain)]
);

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id),
    status: text("status").notNull().default("new"),
    score: integer("score"),
    scoreReasons: text("score_reasons").default("[]"),
    source: text("source").notNull(),
    isSample: boolean("is_sample").notNull().default(false),
    postingCount: integer("posting_count").notNull().default(1),
    pipelineStage: text("pipeline_stage").notNull().default("discovery"),
    segments: text("segments").notNull().default("[]"),
    serviceCategories: text("service_categories").default("[]"),
    primaryContactId: integer("primary_contact_id"),
    meetingBooked: boolean("meeting_booked").notNull().default(false),
    positiveReply: boolean("positive_reply").notNull().default(false),
    lastActivityAt: text("last_activity_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [
    index("idx_leads_status").on(t.status),
    index("idx_leads_pipeline_stage").on(t.pipelineStage),
  ]
);

export const postings = pgTable(
  "postings",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id),
    title: text("title").notNull(),
    description: text("description"),
    url: text("url"),
    location: text("location"),
    source: text("source").notNull(),
    externalId: text("external_id"),
    postedAt: text("posted_at"),
    keywordMatched: text("keyword_matched"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex("idx_postings_external").on(t.source, t.externalId)]
);

export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  companyId: integer("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name"),
  title: text("title"),
  email: text("email"),
  phone: text("phone"),
  confidence: real("confidence"),
  linkedinUrl: text("linkedin_url"),
  isPrimary: boolean("is_primary").notNull().default(false),
  seniority: text("seniority"),
  department: text("department"),
  source: text("source").notNull().default("hunter"),
  isSample: boolean("is_sample").notNull().default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`now()`),
});

export const emails = pgTable(
  "emails",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id),
    contactId: integer("contact_id").references(() => contacts.id),
    sequence: integer("sequence").notNull().default(1),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("draft"),
    channel: text("channel").notNull().default("email"),
    linkedinConnectionNote: text("linkedin_connection_note"),
    linkedinFollowup: text("linkedin_followup"),
    linkedinMarkedSentAt: text("linkedin_marked_sent_at"),
    scheduledFor: text("scheduled_for"),
    sentAt: text("sent_at"),
    approvedAt: text("approved_at"),
    messageId: text("message_id"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_emails_status").on(t.status)]
);

export const emailEvents = pgTable("email_events", {
  id: serial("id").primaryKey(),
  emailId: integer("email_id")
    .notNull()
    .references(() => emails.id),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  type: text("type").notNull(),
  meta: text("meta"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`now()`),
});

export const suppressions = pgTable(
  "suppressions",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    reason: text("reason").notNull().default("unsubscribe"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [uniqueIndex("idx_suppressions_email").on(t.email)]
);

export const inboundLeads = pgTable("inbound_leads", {
  id: serial("id").primaryKey(),
  leadId: integer("lead_id").references(() => leads.id),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company").notNull(),
  website: text("website"),
  message: text("message"),
  need: text("need"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`now()`),
});

export const campaignStatsDaily = pgTable("campaign_stats_daily", {
  id: serial("id").primaryKey(),
  day: text("day").notNull(),
  sent: integer("sent").notNull().default(0),
  replies: integer("replies").notNull().default(0),
});

export const inboundRateLimit = pgTable(
  "inbound_rate_limit",
  {
    id: serial("id").primaryKey(),
    bucketKey: text("bucket_key").notNull(),
    windowStart: text("window_start").notNull(),
    hitCount: integer("hit_count").notNull().default(0),
  },
  (t) => [uniqueIndex("idx_inbound_rate_bucket").on(t.bucketKey, t.windowStart)]
);

export const stageHistory = pgTable(
  "stage_history",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id),
    stage: text("stage").notNull(),
    action: text("action").notNull().default("entered"),
    detail: text("detail"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (t) => [index("idx_stage_history_lead").on(t.leadId)]
);

export const llmUsageDaily = pgTable(
  "llm_usage_daily",
  {
    id: serial("id").primaryKey(),
    day: text("day").notNull(),
    callCount: integer("call_count").notNull().default(0),
  },
  (t) => [uniqueIndex("idx_llm_usage_day").on(t.day)]
);

export type Company = typeof companies.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type Posting = typeof postings.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Email = typeof emails.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type StageHistory = typeof stageHistory.$inferSelect;
