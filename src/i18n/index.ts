/**
 * STUB BARREL — Replaced by Worker 3 (src/i18n/**).
 */

import type { Locale } from "../contracts/types";

export function t(locale: Locale, th: string, en: string): string {
  return locale === "th" ? th : en;
}
