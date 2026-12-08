export type ApiKeyStatus = {
  name: string;
  envVar: string;
  configured: boolean;
  description: string;
  docsUrl: string;
};

export function isDemoModeForced() {
  return process.env.DEMO_MODE === "true" || process.env.DEMO_MODE === "1";
}

export function hasRapidApiKey() {
  return Boolean(process.env.RAPIDAPI_KEY);
}

export function hasHunterKey() {
  return Boolean(process.env.HUNTER_API_KEY);
}

export function hasApolloKey() {
  return Boolean(process.env.APOLLO_API_KEY);
}

export function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function hasOpenAIKey() {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function hasSmtpConfig() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_FROM
  );
}

export function hasImapConfig() {
  return Boolean(
    process.env.IMAP_HOST && process.env.IMAP_USER && process.env.IMAP_PASS
  );
}

export function getApiKeyStatuses(): ApiKeyStatus[] {
  return [
    {
      name: "PostgreSQL",
      envVar: "DATABASE_URL",
      configured: Boolean(process.env.DATABASE_URL),
      description: "Primary database connection string",
      docsUrl: "https://www.postgresql.org/docs/",
    },
    {
      name: "Admin session",
      envVar: "SESSION_SECRET / ADMIN_EMAIL",
      configured: Boolean(process.env.SESSION_SECRET && process.env.ADMIN_EMAIL),
      description: "Dashboard login (self-hosted; no Cursor auth required)",
      docsUrl: "https://github.com/vvo/iron-session",
    },
    {
      name: "Cron secret",
      envVar: "CRON_SECRET",
      configured: Boolean(process.env.CRON_SECRET),
      description: "Required for scheduler endpoints (fail closed if missing)",
      docsUrl: "See DEPLOY.md",
    },
    {
      name: "JSearch (RapidAPI)",
      envVar: "RAPIDAPI_KEY",
      configured: hasRapidApiKey(),
      description: "Google Jobs data via LinkedIn, Indeed, Glassdoor, Naukri",
      docsUrl: "https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch",
    },
    {
      name: "Hunter.io",
      envVar: "HUNTER_API_KEY",
      configured: hasHunterKey(),
      description: "Domain contact enrichment",
      docsUrl: "https://hunter.io/api",
    },
    {
      name: "Apollo.io",
      envVar: "APOLLO_API_KEY",
      configured: hasApolloKey(),
      description: "Optional people-search for decision makers (off if unset)",
      docsUrl: "https://apolloio.github.io/apollo-api-docs/",
    },
    {
      name: "LLM daily cap",
      envVar: "LLM_DAILY_CAP",
      configured: Boolean(process.env.LLM_DAILY_CAP),
      description: "Max live LLM calls per day across the pipeline (default 200)",
      docsUrl: "See .env.example",
    },
    {
      name: "Google Gemini",
      envVar: "GEMINI_API_KEY",
      configured: hasGeminiKey(),
      description: "Default LLM for scoring and email drafts (free tier)",
      docsUrl: "https://aistudio.google.com/apikey",
    },
    {
      name: "OpenAI",
      envVar: "OPENAI_API_KEY",
      configured: hasOpenAIKey(),
      description: "Optional alternate LLM provider",
      docsUrl: "https://platform.openai.com/api-keys",
    },
    {
      name: "SMTP",
      envVar: "SMTP_HOST / SMTP_USER / SMTP_PASS / SMTP_FROM",
      configured: hasSmtpConfig(),
      description: "Outbound email via Google Workspace or other mailbox",
      docsUrl: "https://support.google.com/a/answer/176600",
    },
    {
      name: "IMAP",
      envVar: "IMAP_HOST / IMAP_USER / IMAP_PASS",
      configured: hasImapConfig(),
      description: "Reply detection via mailbox polling",
      docsUrl: "https://support.google.com/mail/answer/7126229",
    },
  ];
}

export function shouldUseLiveIntegrations(demoModeSetting: boolean) {
  if (isDemoModeForced() || demoModeSetting) return false;
  return true;
}

export const DEFAULT_KEYWORDS = [
  "Selenium",
  "test automation",
  "QA engineer",
  "Playwright",
  "SDET",
  "DevOps",
  "CI/CD",
  "SDLC",
  "React developer",
  "software engineer",
  "full stack developer",
];

export const DEFAULT_LOCATIONS = ["India", "United States", "United Kingdom", "Remote"];

export const DEFAULT_SERVICE_PROFILE = {
  companyName: "Nimbus QA Labs",
  services: [
    "Test automation frameworks (Selenium, Playwright, Cypress)",
    "QA process design and SDLC consulting",
    "Dedicated SDET/QA engineering teams",
    "Custom software development (React, Node, cloud)",
  ],
  caseStudies: [
    "Cut regression cycle from 2 weeks to 36 hours for a fintech product team using Playwright + CI.",
    "Built an SDET pod that automated 80% of critical path tests for a SaaS marketplace.",
  ],
  tone: "Professional, concise, consultative — no hard sell",
  signature:
    "Regards,\nAnanya Sharma\nEngagement Lead, Nimbus QA Labs\nananya@nimbusqalabs.example\n+91 98765 43210",
  valueProp:
    "We help product teams ship faster with reliable automated testing and flexible engineering capacity.",
};
