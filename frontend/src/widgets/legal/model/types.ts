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
  sections: LegalSection[];
}
