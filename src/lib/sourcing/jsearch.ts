import { hasRapidApiKey } from "@/lib/config/env";
import type { RawPosting, SourceResult } from "@/lib/sourcing/types";
import { domainFromUrl } from "@/lib/utils";
import { safeHttpUrl } from "@/lib/security/crypto";

function demoJSearch(keywords: string[], locations: string[]): RawPosting[] {
  const now = Date.now();
  return [
    {
      externalId: `demo-js-1-${keywords[0] || "qa"}`,
      title: `SDET — ${keywords[0] || "Test Automation"}`,
      description: `Demo JSearch result for ${keywords.slice(0, 2).join(", ")}. Building automation for a SaaS product team.`,
      url: "https://jobs.example/demo-sdet-opening",
      location: locations[0] || "India",
      companyName: "Atlas Analytics",
      companyWebsite: "https://atlas-analytics.example",
      postedAt: new Date(now - 2 * 86400000).toISOString(),
      source: "jsearch",
      keywordMatched: keywords[0] || "SDET",
    },
    {
      externalId: `demo-js-2-${keywords[1] || "playwright"}`,
      title: "QA Automation Engineer (Playwright)",
      description: "Own Playwright suites and partner with developers on CI quality gates.",
      url: "https://jobs.example/demo-playwright-qa",
      location: locations[1] || "Remote",
      companyName: "Harbor CRM",
      companyWebsite: "https://harborcrm.example",
      postedAt: new Date(now - 4 * 86400000).toISOString(),
      source: "jsearch",
      keywordMatched: keywords.find((k) => /playwright|qa|automation/i.test(k)) || "Playwright",
    },
  ];
}

export async function searchJSearch(opts: {
  keywords: string[];
  locations: string[];
  recencyDays: number;
  live: boolean;
}): Promise<SourceResult> {
  if (!opts.live || !hasRapidApiKey()) {
    return {
      source: "jsearch",
      usedLive: false,
      postings: demoJSearch(opts.keywords, opts.locations),
    };
  }

  const postings: RawPosting[] = [];
  const errors: string[] = [];
  const queries = opts.keywords.slice(0, 5);

  for (const keyword of queries) {
    for (const location of opts.locations.slice(0, 3)) {
      try {
        const params = new URLSearchParams({
          query: `${keyword} in ${location}`,
          date_posted: opts.recencyDays <= 3 ? "today" : opts.recencyDays <= 7 ? "week" : "month",
          num_pages: "1",
        });
        const res = await fetch(`https://jsearch.p.rapidapi.com/search?${params}`, {
          headers: {
            "X-RapidAPI-Key": process.env.RAPIDAPI_KEY!,
            "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
          },
        });
        if (!res.ok) {
          errors.push(`JSearch ${res.status} for ${keyword}/${location}`);
          continue;
        }
        const json = await res.json();
        const data = Array.isArray(json.data) ? json.data : [];
        for (const job of data) {
          const website =
            job.employer_website ||
            (job.employer_company_type ? null : null) ||
            null;
          const applyUrl = safeHttpUrl(job.job_apply_link || job.job_google_link || null);
          postings.push({
            externalId: String(job.job_id || `${job.job_title}-${job.employer_name}`),
            title: job.job_title || "Untitled role",
            description: job.job_description || "",
            url: applyUrl,
            location: [job.job_city, job.job_state, job.job_country].filter(Boolean).join(", "),
            companyName: job.employer_name || "Unknown company",
            companyWebsite: safeHttpUrl(website),
            postedAt: job.job_posted_at_datetime_utc || null,
            source: "jsearch",
            keywordMatched: keyword,
          });
          if (!website && applyUrl) {
            const d = domainFromUrl(applyUrl);
            if (d && !/linkedin|indeed|glassdoor|naukri|google/i.test(d)) {
              postings[postings.length - 1].companyWebsite = `https://${d}`;
            }
          }
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "JSearch error");
      }
    }
  }

  return {
    source: "jsearch",
    usedLive: true,
    postings,
    error: errors.length ? errors.join("; ") : undefined,
  };
}
