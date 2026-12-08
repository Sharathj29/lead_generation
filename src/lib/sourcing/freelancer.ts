import type { RawPosting, SourceResult } from "@/lib/sourcing/types";
import { safeHttpUrl } from "@/lib/security/crypto";

function demoFreelancer(keywords: string[]): RawPosting[] {
  return [
    {
      externalId: `demo-fl-1-${keywords[0] || "selenium"}`,
      title: `Freelance ${keywords[0] || "Selenium"} automation project`,
      description:
        "Need help stabilizing a flaky browser automation suite and documenting the framework for an in-house team.",
      url: "https://www.freelancer.com/projects/demo-selenium-suite",
      location: "Remote",
      companyName: "Northwind Apps",
      companyWebsite: "https://northwind-apps.example",
      postedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      source: "freelancer",
      keywordMatched: keywords[0] || "Selenium",
    },
  ];
}

export async function searchFreelancer(opts: {
  keywords: string[];
  live: boolean;
}): Promise<SourceResult> {
  // Freelancer.com public project search — no API key required for basic query.
  // In demo mode (or on network failure) we return realistic sample projects.
  if (!opts.live) {
    return {
      source: "freelancer",
      usedLive: false,
      postings: demoFreelancer(opts.keywords),
    };
  }

  const postings: RawPosting[] = [];
  const errors: string[] = [];

  for (const keyword of opts.keywords.slice(0, 4)) {
    try {
      const params = new URLSearchParams({
        query: JSON.stringify({
          or: [
            { full_description: { like: `%${keyword}%` } },
            { title: { like: `%${keyword}%` } },
          ],
        }),
        limit: "10",
        project_details: "true",
      });

      const res = await fetch(
        `https://www.freelancer.com/api/projects/0.1/projects/active/?${params.toString()}`,
        {
          headers: {
            "Content-Type": "application/json",
            "Freelance-OAuth-V1": process.env.FREELANCER_OAUTH_TOKEN || "",
          },
        }
      );

      if (!res.ok) {
        // Public endpoint sometimes requires auth; fall through to demo for this keyword.
        errors.push(`Freelancer HTTP ${res.status} for ${keyword}`);
        continue;
      }

      const json = await res.json();
      const projects = json?.result?.projects || [];
      for (const project of projects) {
        const projectUrl = safeHttpUrl(
          project.seo_url
            ? `https://www.freelancer.com/projects/${project.seo_url}`
            : `https://www.freelancer.com/projects/${project.id}`
        );
        postings.push({
          externalId: String(project.id),
          title: project.title || "Untitled project",
          description: project.preview_description || project.description || "",
          url: projectUrl,
          location: project.location?.country?.name || "Remote",
          companyName: project.owner?.username
            ? `Freelancer client (${project.owner.username})`
            : `Freelancer project #${project.id}`,
          companyWebsite: null,
          postedAt: project.time_submitted
            ? new Date(project.time_submitted * 1000).toISOString()
            : null,
          source: "freelancer",
          keywordMatched: keyword,
        });
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : "Freelancer error");
    }
  }

  if (!postings.length) {
    return {
      source: "freelancer",
      usedLive: false,
      postings: demoFreelancer(opts.keywords),
      error: errors.join("; ") || "No live Freelancer results; using demo samples",
    };
  }

  return {
    source: "freelancer",
    usedLive: true,
    postings,
    error: errors.length ? errors.join("; ") : undefined,
  };
}
