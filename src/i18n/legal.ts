export const AI_LABEL_IDS = [
  "assisted-by-ai",
  "made-with-ai",
  "no-ai-used",
] as const;

export type AILabelType = (typeof AI_LABEL_IDS)[number];

export const LICENSE_IDS = ["cc-by-nc-sa-4.0", "copyright"] as const;

export type LicenseType = (typeof LICENSE_IDS)[number];

interface LegalLink {
  readonly label: string;
  readonly href: string;
}

const AI_LABEL_META: Readonly<Record<AILabelType, LegalLink>> = {
  "assisted-by-ai": {
    label: "Assisted by AI",
    href: "https://ai-label.org/",
  },
  "made-with-ai": {
    label: "Made with AI",
    href: "https://ai-label.org/",
  },
  "no-ai-used": {
    label: "No AI used",
    href: "https://ai-label.org/",
  },
};

/** Intentionally English-only across all locales per editorial convention. */
export const LEGAL_LABELS = {
  copyrightSite: "License",
  ccLicense: {
    label: "CC BY-NC-SA 4.0",
    href: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  },
  allRightsReserved: "All Rights Reserved",
  aiLabel: AI_LABEL_META,
} as const;
