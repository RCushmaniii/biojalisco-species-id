"use client";

import {
  createContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";

export type Language = "en" | "es";

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (en: string, es: string) => string;
}

export const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (en) => en,
});

const STORAGE_KEY = "biojalisco-lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  // The server always renders English, so the first client render must too.
  // The member's own choice is applied right after mount.
  const [lang, setLangState] = useState<Language>("en");
  const [mounted, setMounted] = useState(false);

  // On mount: the saved choice if there is one, otherwise the browser's
  // language. Until 2026-12-18 nothing was saved, so every reload and every
  // full page load (the sign-in redirect is one) went back to English, for an
  // audience whose first language is mostly Spanish.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked (private mode, strict settings). Fall through.
    }
    if (saved === "en" || saved === "es") {
      setLangState(saved);
    } else if (navigator.language?.toLowerCase().startsWith("es")) {
      setLangState("es");
    }
    setMounted(true);
  }, []);

  // Keep <html lang> in step, so screen readers pronounce the page in the
  // language it is actually in.
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.lang = lang === "es" ? "es-MX" : "en";
  }, [lang, mounted]);

  // Only an explicit choice is saved. A language guessed from the browser is
  // guessed again next time, so changing the browser's language still works.
  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not saved; the choice still holds for this page.
    }
  }, []);

  const t = useCallback(
    (en: string, es: string) => (lang === "es" ? es : en),
    [lang],
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
