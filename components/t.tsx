"use client";

import { useLanguage } from "@/hooks/use-language";

/**
 * One piece of text in the visitor's language, for use inside a server
 * component. Server components cannot read the language choice, which lives
 * in the browser, so until 2026-12-18 the dashboard, the review queue heading
 * and the gallery heading were English only.
 *
 *   <T en="Your dashboard" es="Tu panel" />
 */
export function T({ en, es }: { en: string; es: string }) {
  const { t } = useLanguage();
  return <>{t(en, es)}</>;
}
