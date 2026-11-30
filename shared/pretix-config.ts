export const PRETIX_EVENT_SLUGS = {
  be: "2027",
  nl: "2026",
} as const;

export type PretixOrg = keyof typeof PRETIX_EVENT_SLUGS;
