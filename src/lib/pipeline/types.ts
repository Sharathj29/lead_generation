export const PIPELINE_STAGES = [
  "discovery",
  "research",
  "decision_makers",
  "qualification",
  "outreach",
  "approval",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export const STAGE_LABELS: Record<PipelineStage, string> = {
  discovery: "1. Lead Discovery",
  research: "2. Company Research",
  decision_makers: "3. Decision Makers",
  qualification: "4. AI Qualification",
  outreach: "5. AI Outreach",
  approval: "6. Approval & Follow-up",
};

export const SEGMENTS = [
  "qa_automation",
  "sdlc_devops",
  "software_dev",
] as const;

export type Segment = (typeof SEGMENTS)[number];

export const SEGMENT_LABELS: Record<Segment, string> = {
  qa_automation: "Test automation / QA",
  sdlc_devops: "SDLC / DevOps / process",
  software_dev: "Software development",
};

export const SEGMENT_KEYWORDS: Record<Segment, string[]> = {
  qa_automation: [
    "Selenium",
    "Playwright",
    "Cypress",
    "SDET",
    "test automation",
    "QA engineer",
    "quality assurance",
  ],
  sdlc_devops: [
    "DevOps",
    "SDLC",
    "CI/CD",
    "release engineer",
    "platform engineer",
    "QA process",
    "quality engineering lead",
  ],
  software_dev: [
    "React developer",
    "software engineer",
    "full stack developer",
    "Node.js developer",
    "backend engineer",
    "frontend engineer",
  ],
};

export function detectSegments(text: string): Segment[] {
  const lower = text.toLowerCase();
  const hits: Segment[] = [];
  for (const segment of SEGMENTS) {
    if (SEGMENT_KEYWORDS[segment].some((k) => lower.includes(k.toLowerCase()))) {
      hits.push(segment);
    }
  }
  return hits.length ? hits : ["software_dev"];
}

export function nextStage(stage: PipelineStage): PipelineStage | null {
  const i = PIPELINE_STAGES.indexOf(stage);
  if (i < 0 || i >= PIPELINE_STAGES.length - 1) return null;
  return PIPELINE_STAGES[i + 1];
}
