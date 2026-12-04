"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "상황으로 찾기" },
  { href: "/laws", label: "법령" },
  { href: "/cases", label: "판례" },
  { href: "/ordinances", label: "조례" },
  { href: "/verify", label: "AI 답변 검증" },
  { href: "/terms", label: "용어 풀이" },
];

export function SiteHeader() {
  const pathname = usePathname();

  // "/" 키로 어느 화면에서든 검색창에 바로 들어간다.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const box = document.querySelector<HTMLElement>("main .search input, main textarea");
      if (!box) return;
      e.preventDefault();
      box.focus();
      box.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <header className="site-header">
      <div className="inner">
        <Link href="/" className="brand">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--accent)" }}>
            <path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0zM8 21h8" />
          </svg>
          <span>법령 길잡이</span>
        </Link>
        <nav className="nav" aria-label="주요 메뉴">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={pathname === l.href ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <span className="source-tag">데이터: 법제처 국가법령정보센터 MCP</span>
      </div>
    </header>
  );
}
