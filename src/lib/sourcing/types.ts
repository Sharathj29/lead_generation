export type RawPosting = {
  externalId: string;
  title: string;
  description?: string;
  url?: string | null;
  location?: string | null;
  companyName: string;
  companyWebsite?: string | null;
  postedAt?: string | null;
  source: "jsearch" | "freelancer" | "inbound";
  keywordMatched?: string | null;
};

export type SourceResult = {
  source: string;
  usedLive: boolean;
  postings: RawPosting[];
  error?: string;
};
