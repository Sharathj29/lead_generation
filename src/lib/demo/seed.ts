import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  campaignStatsDaily,
  companies,
  contacts,
  emails,
  emailEvents,
  inboundLeads,
  leads,
  postings,
  settings,
  stageHistory,
  suppressions,
} from "@/lib/db/schema";
import {
  DEFAULT_KEYWORDS,
  DEFAULT_LOCATIONS,
  DEFAULT_SERVICE_PROFILE,
} from "@/lib/config/env";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

type Sample = {
  company: {
    name: string;
    domain: string;
    website: string;
    isAgency?: boolean;
    headcountRange: string;
    services: string[];
    summary: string;
  };
  lead: {
    status: string;
    score: number | null;
    source: string;
    postingCount: number;
    stage: string;
    segments: string[];
    meetingBooked?: boolean;
    positiveReply?: boolean;
  };
  postings: Array<{
    title: string;
    description: string;
    url: string | null;
    location: string;
    source: string;
    keywordMatched: string;
    postedAt: string;
  }>;
  contacts: Array<{
    name: string;
    title: string;
    email: string;
    confidence: number;
    linkedinUrl?: string | null;
    isPrimary?: boolean;
  }>;
  emails: Array<{
    sequence: number;
    status: string;
    subject: string;
    body: string;
    scheduledFor?: string | null;
    sentAt?: string | null;
    approvedAt?: string | null;
    linkedinConnectionNote?: string | null;
    linkedinFollowup?: string | null;
  }>;
  reasons: string[];
  history: string[];
};

export async function ensureSeeded() {
  const existing = await db.select().from(settings);
  if (existing.length === 0) {
    await db.insert(settings).values({
      id: 1,
      keywords: JSON.stringify(DEFAULT_KEYWORDS),
      locations: JSON.stringify(DEFAULT_LOCATIONS),
      recencyDays: 14,
      serviceProfile: JSON.stringify(DEFAULT_SERVICE_PROFILE),
      dailySendCap: 25,
      followUpDays: JSON.stringify([3, 7]),
      demoMode: true,
      llmProvider: "gemini",
    });
  }

  const leadCount = (await db.select().from(leads)).length;
  if (leadCount > 0) return { seeded: false };

  const samples: Sample[] = [
    {
      company: {
        name: "PayOrbit Technologies",
        domain: "payorbit.example",
        website: "https://payorbit.example",
        headcountRange: "201-1000",
        services: ["fintech", "payments", "saas"],
        summary:
          "PayOrbit is a mid-size payments platform investing heavily in Playwright/API automation as merchant volume grows.",
      },
      lead: {
        status: "drafted",
        score: 88,
        source: "jsearch",
        postingCount: 2,
        stage: "approval",
        segments: ["qa_automation"],
      },
      postings: [
        {
          title: "Senior SDET — Playwright & API Automation",
          description: "Own Playwright E2E suites for payments platform.",
          url: "https://jobs.example/payorbit-sdet",
          location: "Bengaluru, India",
          source: "jsearch",
          keywordMatched: "SDET",
          postedAt: daysAgo(3),
        },
        {
          title: "QA Engineer (Test Automation)",
          description: "Automate regression for merchant onboarding.",
          url: "https://jobs.example/payorbit-qa",
          location: "Hyderabad, India",
          source: "jsearch",
          keywordMatched: "test automation",
          postedAt: daysAgo(5),
        },
      ],
      contacts: [
        {
          name: "Rohan Mehta",
          title: "VP Engineering",
          email: "rohan.mehta@payorbit.example",
          confidence: 92,
          linkedinUrl: "https://www.linkedin.com/in/rohan-mehta-payorbit",
          isPrimary: true,
        },
        {
          name: "Neha Kapoor",
          title: "CTO",
          email: "neha.kapoor@payorbit.example",
          confidence: 88,
          linkedinUrl: "https://www.linkedin.com/in/neha-kapoor",
        },
      ],
      emails: [
        {
          sequence: 1,
          status: "draft",
          subject: "Playwright automation capacity for PayOrbit's SDET opening",
          body: "Hi Rohan,\n\nSaw your Senior SDET / Playwright hiring signal...\n\nRegards,\nAnanya",
          linkedinConnectionNote:
            "Hi Rohan — noticed PayOrbit's Playwright SDET opening. We help fintech teams stand up reliable automation pods. Open to connect?",
          linkedinFollowup:
            "Thanks for connecting. Happy to share how we cut a payments client's regression from 2 weeks to 36 hours.",
        },
        {
          sequence: 2,
          status: "draft",
          subject: "Re: Playwright automation for PayOrbit",
          body: "Hi Rohan,\n\nQuick follow-up...\n\nRegards,\nAnanya",
          scheduledFor: daysAgo(-3),
        },
        {
          sequence: 3,
          status: "draft",
          subject: "Closing the loop — PayOrbit",
          body: "Hi Rohan,\n\nClosing the loop...\n\nRegards,\nAnanya",
          scheduledFor: daysAgo(-7),
        },
      ],
      reasons: [
        "Segment: qa_automation",
        "Two related openings",
        "VP Eng + CTO contacts",
        "Recent posting",
      ],
      history: ["discovery", "research", "decision_makers", "qualification", "outreach", "approval"],
    },
    {
      company: {
        name: "CloudNest Soft",
        domain: "cloudnest.example",
        website: "https://cloudnest.example",
        headcountRange: "51-200",
        services: ["saas", "cloud"],
        summary: "CloudNest is building a B2B customer portal and pairing React delivery with Cypress quality gates.",
      },
      lead: {
        status: "qualified",
        score: 74,
        source: "jsearch",
        postingCount: 1,
        stage: "outreach",
        segments: ["software_dev", "qa_automation"],
      },
      postings: [
        {
          title: "React Developer — Customer Portal",
          description: "Build React features; collaborate on Cypress tests.",
          url: "https://jobs.example/cloudnest-react",
          location: "Pune, India",
          source: "jsearch",
          keywordMatched: "React developer",
          postedAt: daysAgo(6),
        },
      ],
      contacts: [
        {
          name: "Amit Kulkarni",
          title: "Engineering Manager",
          email: "amit.kulkarni@cloudnest.example",
          confidence: 74,
          isPrimary: true,
        },
      ],
      emails: [],
      reasons: ["software_dev + qa_automation signals", "Cypress adjacency", "EM contact"],
      history: ["discovery", "research", "decision_makers", "qualification"],
    },
    {
      company: {
        name: "Shiply Logistics",
        domain: "shiply.example",
        website: "https://shiply.example",
        headcountRange: "201-1000",
        services: ["logistics", "cloud"],
        summary: "Shiply is modernizing release trains with DevOps and CI/CD platform investment.",
      },
      lead: {
        status: "new",
        score: 71,
        source: "jsearch",
        postingCount: 2,
        stage: "decision_makers",
        segments: ["sdlc_devops"],
      },
      postings: [
        {
          title: "DevOps Engineer — CI/CD Platform",
          description: "Own GitHub Actions pipelines and release SDLC quality gates.",
          url: "https://jobs.example/shiply-devops",
          location: "Remote",
          source: "jsearch",
          keywordMatched: "DevOps",
          postedAt: daysAgo(2),
        },
        {
          title: "Release Engineer (SDLC)",
          description: "Improve SDLC process and deployment cadence.",
          url: "https://jobs.example/shiply-sdlc",
          location: "United Kingdom",
          source: "jsearch",
          keywordMatched: "SDLC",
          postedAt: daysAgo(4),
        },
      ],
      contacts: [],
      emails: [],
      reasons: ["sdlc_devops segment", "Two process/platform openings"],
      history: ["discovery", "research"],
    },
    {
      company: {
        name: "GreenCart Retail",
        domain: "greencart.example",
        website: "https://greencart.example",
        headcountRange: "51-200",
        services: ["e-commerce"],
        summary: "GreenCart needs Selenium help for checkout reliability — classic freelance buying signal.",
      },
      lead: {
        status: "new",
        score: null,
        source: "freelancer",
        postingCount: 1,
        stage: "research",
        segments: ["qa_automation"],
      },
      postings: [
        {
          title: "Need Selenium experts for e-commerce checkout suite",
          description: "Rebuild flaky Selenium suite for checkout APIs.",
          url: "https://www.freelancer.com/projects/sample-selenium-greencart",
          location: "Remote",
          source: "freelancer",
          keywordMatched: "Selenium",
          postedAt: daysAgo(2),
        },
      ],
      contacts: [],
      emails: [],
      reasons: [],
      history: ["discovery"],
    },
    {
      company: {
        name: "NovaLedger",
        domain: "novaledger.example",
        website: "https://novaledger.example",
        headcountRange: "11-50",
        services: ["fintech", "saas"],
        summary: "Inbound Playwright migration request from the CTO — highest intent.",
      },
      lead: {
        status: "replied",
        score: 90,
        source: "inbound",
        postingCount: 1,
        stage: "approval",
        segments: ["qa_automation"],
        meetingBooked: true,
        positiveReply: true,
      },
      postings: [
        {
          title: "Inbound inquiry — Playwright migration",
          description: "Migrating from Selenium to Playwright; need a 2-engineer pod.",
          url: null,
          location: "Mumbai, India",
          source: "inbound",
          keywordMatched: "Playwright",
          postedAt: daysAgo(8),
        },
      ],
      contacts: [
        {
          name: "Sneha Kapoor",
          title: "CTO",
          email: "sneha@novaledger.example",
          confidence: 95,
          isPrimary: true,
          linkedinUrl: "https://www.linkedin.com/in/sneha-kapoor",
        },
      ],
      emails: [
        {
          sequence: 1,
          status: "sent",
          subject: "Playwright migration pod for NovaLedger",
          body: "Hi Sneha,\n\nThanks for reaching out...\n\nRegards,\nAnanya",
          sentAt: daysAgo(7),
          approvedAt: daysAgo(7),
          linkedinConnectionNote: "Hi Sneha — following up on your Playwright migration inquire.",
          linkedinFollowup: "Glad to connect. Sharing a 6-week migration outline.",
        },
      ],
      reasons: ["Inbound high intent", "CTO contact", "Playwright segment"],
      history: ["discovery", "research", "decision_makers", "qualification", "outreach", "approval"],
    },
    {
      company: {
        name: "BrightPath EdTech",
        domain: "brightpath.example",
        website: "https://brightpath.example",
        headcountRange: "51-200",
        services: ["saas", "analytics"],
        summary: "EdTech product team hiring Playwright + QA concurrently — strong overflow opportunity.",
      },
      lead: {
        status: "interested",
        score: 85,
        source: "jsearch",
        postingCount: 2,
        stage: "approval",
        segments: ["qa_automation"],
        positiveReply: true,
      },
      postings: [
        {
          title: "Playwright Automation Engineer",
          description: "Browser automation for learning platform.",
          url: "https://jobs.example/brightpath-playwright",
          location: "Chennai, India",
          source: "jsearch",
          keywordMatched: "Playwright",
          postedAt: daysAgo(10),
        },
        {
          title: "QA Engineer",
          description: "Manual + automation hybrid role.",
          url: "https://jobs.example/brightpath-qa",
          location: "Chennai, India",
          source: "jsearch",
          keywordMatched: "QA engineer",
          postedAt: daysAgo(9),
        },
      ],
      contacts: [
        {
          name: "Karthik Iyer",
          title: "VP Product",
          email: "karthik.iyer@brightpath.example",
          confidence: 79,
          isPrimary: true,
        },
      ],
      emails: [
        {
          sequence: 1,
          status: "sent",
          subject: "Automation help while BrightPath hires Playwright talent",
          body: "Hi Karthik,\n\nTwo QA/Playwright openings...\n\nRegards,\nAnanya",
          sentAt: daysAgo(6),
          approvedAt: daysAgo(6),
        },
      ],
      reasons: ["Multiple openings", "Playwright + QA", "Positive reply"],
      history: ["discovery", "research", "decision_makers", "qualification", "outreach", "approval"],
    },
    {
      company: {
        name: "Atlas Analytics",
        domain: "atlas-analytics.example",
        website: "https://atlas-analytics.example",
        headcountRange: "11-50",
        services: ["analytics", "saas"],
        summary: "Fresh discovery lead for SDET hiring — still early in the pipeline.",
      },
      lead: {
        status: "new",
        score: null,
        source: "jsearch",
        postingCount: 1,
        stage: "discovery",
        segments: ["qa_automation", "software_dev"],
      },
      postings: [
        {
          title: "SDET — Test Automation",
          description: "Building automation for a SaaS analytics product.",
          url: "https://jobs.example/demo-sdet-opening",
          location: "India",
          source: "jsearch",
          keywordMatched: "SDET",
          postedAt: daysAgo(1),
        },
      ],
      contacts: [],
      emails: [],
      reasons: [],
      history: ["discovery"],
    },
    {
      company: {
        name: "OrbitHire Staffing",
        domain: "orbithire.example",
        website: "https://orbithire.example",
        isAgency: true,
        headcountRange: "51-200",
        services: ["staffing"],
        summary: "Staffing agency posting SDET roles for clients — filtered from outreach.",
      },
      lead: {
        status: "new",
        score: 18,
        source: "jsearch",
        postingCount: 1,
        stage: "qualification",
        segments: ["qa_automation"],
      },
      postings: [
        {
          title: "SDET — Multiple Client Openings",
          description: "Staffing agency recruiting SDETs across India.",
          url: "https://jobs.example/orbithire-sdet",
          location: "India",
          source: "jsearch",
          keywordMatched: "SDET",
          postedAt: daysAgo(1),
        },
      ],
      contacts: [
        {
          name: "Recruiter Desk",
          title: "Technical Recruiter",
          email: "desk@orbithire.example",
          confidence: 40,
          isPrimary: true,
        },
      ],
      emails: [],
      reasons: ["PENALTY: staffing agency"],
      history: ["discovery", "research", "decision_makers", "qualification"],
    },
  ];

  for (const sample of samples) {
    const [company] = await db
      .insert(companies)
      .values({
        name: sample.company.name,
        domain: sample.company.domain,
        website: sample.company.website,
        isSample: true,
        isAgency: Boolean(sample.company.isAgency),
        headcountRange: sample.company.headcountRange,
        servicesOffered: JSON.stringify(sample.company.services),
        researchSummary: sample.company.summary,
        researchProfile: JSON.stringify({
          services: sample.company.services,
          headcountRange: sample.company.headcountRange,
          hiringActivity: {
            count: sample.postings.length,
            titles: sample.postings.map((p) => p.title),
          },
          demo: true,
        }),
        researchedAt: ["research", "decision_makers", "qualification", "outreach", "approval"].includes(
          sample.lead.stage
        )
          ? daysAgo(1)
          : null,
      })
      .returning();

    const [lead] = await db
      .insert(leads)
      .values({
        companyId: company.id,
        status: sample.lead.status,
        score: Number.isFinite(sample.lead.score) ? sample.lead.score : null,
        scoreReasons: JSON.stringify(sample.reasons),
        source: sample.lead.source,
        isSample: true,
        postingCount: sample.lead.postingCount,
        pipelineStage: sample.lead.stage,
        segments: JSON.stringify(sample.lead.segments),
        serviceCategories: JSON.stringify(sample.lead.segments),
        meetingBooked: Boolean(sample.lead.meetingBooked),
        positiveReply: Boolean(sample.lead.positiveReply),
        lastActivityAt: daysAgo(1),
      })
      .returning();

    for (const p of sample.postings) {
      await db.insert(postings).values({
        leadId: lead.id,
        companyId: company.id,
        title: p.title,
        description: p.description,
        url: p.url,
        location: p.location,
        source: p.source,
        externalId: `sample-${sample.company.domain}-${p.title.slice(0, 24)}`,
        postedAt: p.postedAt,
        keywordMatched: p.keywordMatched,
        isSample: true,
      });
    }

    let primaryId: number | null = null;
    for (const c of sample.contacts) {
      const [contact] = await db
        .insert(contacts)
        .values({
          leadId: lead.id,
          companyId: company.id,
          name: c.name,
          title: c.title,
          email: c.email,
          confidence: c.confidence,
          linkedinUrl: c.linkedinUrl || null,
          isPrimary: Boolean(c.isPrimary),
          source: sample.lead.source === "inbound" ? "inbound" : "demo",
          isSample: true,
          seniority: /cto|ceo|founder/i.test(c.title) ? "executive" : "vp",
          department: "engineering",
        })
        .returning();
      if (c.isPrimary) primaryId = contact.id;
    }
    if (primaryId) {
      await db.update(leads).set({ primaryContactId: primaryId }).where(eq(leads.id, lead.id));
    }

    for (const e of sample.emails) {
      const [emailRow] = await db
        .insert(emails)
        .values({
          leadId: lead.id,
          contactId: primaryId,
          sequence: e.sequence,
          subject: e.subject,
          body: e.body,
          status: e.status,
          channel: "email",
          linkedinConnectionNote: e.linkedinConnectionNote || null,
          linkedinFollowup: e.linkedinFollowup || null,
          scheduledFor: e.scheduledFor || null,
          sentAt: e.sentAt || null,
          approvedAt: e.approvedAt || null,
          messageId:
            e.status === "sent" ? `<sample-${lead.id}-${e.sequence}@signalreach.local>` : null,
          isSample: true,
        })
        .returning();
      if (e.status === "sent") {
        await db.insert(emailEvents).values({
          emailId: emailRow.id,
          leadId: lead.id,
          type: "sent",
          meta: JSON.stringify({ demo: true }),
        });
      }
    }

    if (sample.lead.source === "inbound") {
      await db.insert(inboundLeads).values({
        leadId: lead.id,
        name: sample.contacts[0]?.name || "Inbound",
        email: sample.contacts[0]?.email || "inbound@example.com",
        company: sample.company.name,
        website: sample.company.website,
        message: "Playwright migration pod request",
        need: "test automation",
      });
    }

    if (sample.lead.status === "replied" || sample.lead.status === "interested") {
      const sent = (await db.select().from(emails).where(eq(emails.leadId, lead.id))).find(
        (x) => x.status === "sent"
      );
      if (sent) {
        await db.insert(emailEvents).values({
          emailId: sent.id,
          leadId: lead.id,
          type: "reply",
          meta: JSON.stringify({
            demo: true,
            snippet:
              sample.lead.status === "interested"
                ? "Thanks — let's schedule a call next Tuesday."
                : "Interesting — can you share pricing for a 2-engineer pod?",
          }),
        });
      }
    }

    for (const [idx, stage] of sample.history.entries()) {
      await db.insert(stageHistory).values({
        leadId: lead.id,
        stage,
        action: idx === 0 ? "created" : "entered",
        detail: `demo seed`,
        createdAt: daysAgo(sample.history.length - idx),
      });
    }
  }

  await db.insert(suppressions).values({
    email: "optout@example.com",
    reason: "unsubscribe",
  });

  await db.insert(campaignStatsDaily).values([
    { day: daysAgo(1).slice(0, 10), sent: 4, replies: 2 },
    { day: daysAgo(2).slice(0, 10), sent: 3, replies: 0 },
    { day: daysAgo(3).slice(0, 10), sent: 5, replies: 1 },
  ]);

  return { seeded: true };
}
