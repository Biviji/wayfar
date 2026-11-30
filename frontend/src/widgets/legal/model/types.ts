import type { ReactNode } from "react";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

export interface LegalDoc {
  title: string;
  /** e.g. "30 November 2026" */
  updated: string;
  short: ReactNode[];
  /** shown above the short version (the live demo says how it differs) */
  notice?: ReactNode;
  sections: LegalSection[];
}
