"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/use-language";

interface RoleInfo {
  isReviewer: boolean;
  isAdmin: boolean;
  pendingCount: number;
}

const NO_ROLE: RoleInfo = {
  isReviewer: false,
  isAdmin: false,
  pendingCount: 0,
};

/**
 * Links that only some roles see: the review queue for reviewers and admins,
 * the workflow page for admins. The server decides; this only hides links the
 * visitor could not open anyway. Every page behind them checks the role again.
 */
function RoleLinks({
  pathname,
  onClose,
}: {
  pathname: string;
  onClose?: () => void;
}) {
  const { t } = useLanguage();
  const [role, setRole] = useState<RoleInfo>(NO_ROLE);

  useEffect(() => {
    fetch("/api/review?count=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.isReviewer) {
          setRole({
            isReviewer: true,
            isAdmin: data.isAdmin === true,
            pendingCount: typeof data.count === "number" ? data.count : 0,
          });
        }
      })
      .catch(() => {});
  }, []);

  if (!role.isReviewer) return null;

  const linkClass = onClose ? "nav-drawer-link" : "nav-link";

  return (
    <>
      <Link
        href="/review"
        className={`${linkClass} ${pathname === "/review" ? "active" : ""}`}
        onClick={onClose}
      >
        {t("Review", "Revisar")}
        {role.pendingCount > 0 && (
          <span className="review-badge">{role.pendingCount}</span>
        )}
      </Link>
      {role.isAdmin && (
        <Link
          href="/admin/workflow"
          className={`${linkClass} ${pathname.startsWith("/admin") ? "active" : ""}`}
          onClick={onClose}
        >
          {t("Workflow", "Flujo")}
        </Link>
      )}
    </>
  );
}

export function NavLinks() {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <>
      <Link
        href="/dashboard"
        className={`nav-link ${pathname === "/dashboard" ? "active" : ""}`}
      >
        {t("Dashboard", "Panel")}
      </Link>
      <Link
        href="/identify"
        className={`nav-link ${pathname === "/identify" ? "active" : ""}`}
      >
        {t("Identify", "Identificar")}
      </Link>
      <Link
        href="/observations"
        className={`nav-link ${pathname === "/observations" ? "active" : ""}`}
      >
        {t("Observations", "Observaciones")}
      </Link>
      <Link
        href="/faq"
        className={`nav-link ${pathname === "/faq" ? "active" : ""}`}
      >
        FAQ
      </Link>
      <RoleLinks pathname={pathname} />
    </>
  );
}

const PROTECTED_LINKS = [
  { href: "/dashboard", en: "Dashboard", es: "Panel" },
  { href: "/identify", en: "Identify", es: "Identificar" },
  { href: "/observations", en: "Observations", es: "Observaciones" },
  { href: "/faq", en: "FAQ", es: "FAQ" },
] as const;

export function NavLinksDrawer({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <div className="nav-drawer-links">
      {PROTECTED_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`nav-drawer-link ${pathname === link.href ? "active" : ""}`}
          onClick={onClose}
        >
          {t(link.en, link.es)}
        </Link>
      ))}
      <RoleLinks pathname={pathname} onClose={onClose} />
    </div>
  );
}
