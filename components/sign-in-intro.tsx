"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/use-language";
import { LanguageToggle } from "./language-toggle";

/**
 * What a visitor needs to know before the sign-in form: the app is
 * invite-only, where to ask for access, and that they can browse without an
 * account. The page used to be a logo and a form, in English, with no way out.
 */
export function SignInIntro() {
  const { t } = useLanguage();

  return (
    <div className="sign-in-intro">
      <LanguageToggle />
      <p className="subtitle">
        {t("Species Identifier", "Identificador de Especies")}
      </p>
      <p className="sign-in-note">
        {t(
          "Sign-in is for invited members of the research team. There is no public sign-up.",
          "El inicio de sesión es para miembros invitados del equipo de investigación. No hay registro público.",
        )}{" "}
        <Link href="/faq">
          {t("How to request access", "Cómo solicitar acceso")}
        </Link>
      </p>
    </div>
  );
}

export function SignInFooterLinks() {
  const { t } = useLanguage();

  return (
    <p className="sign-in-links">
      <Link href="/">{t("Home", "Inicio")}</Link>
      <span aria-hidden="true"> · </span>
      <Link href="/observations">
        {t("Browse the gallery", "Ver la galería")}
      </Link>
    </p>
  );
}
