"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/client";
import { readParams, useLaw, writeParams } from "@/lib/useLaw";
import { Loaded } from "@/components/ui";
import { LawDetail, isLawTab, type LawTab } from "@/components/LawDetail";

type LawHit = { MST?: string; 법령명: string; 시행일자?: string; 법령구분?: string; 소관부처?: string; 제개정?: string };
type LawSearch = { 총건수?: string; 결과?: LawHit[]; 주의?: string };

export default function LawsPage() {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"name" | "text">("name");
  const [asked, setAsked] = useState<{ q: string; mode: "name" | "text" } | null>(null);
  const [law, setLaw] = useState<string | null>(null);
  const [tab, setTab] = useState<LawTab>("info");

  useEffect(() => {
    const p = readParams();
    const name = p.get("law");
    const t = p.get("tab");
    const query = p.get("q");
    queueMicrotask(() => {
      if (query) {
        setQ(query);
        setAsked({ q: query, mode: p.get("mode") === "text" ? "text" : "name" });
      }
      if (name) {
        setLaw(name);
        if (isLawTab(t)) setTab(t);
      }
    });
  }, []);

  const search = useLaw<LawSearch>(
    asked?.mode === "text" ? "search_law_text" : "search_law_name",
    asked ? { query: asked.q, display: 30 } : null,
  );

  function openLaw(name: string, t: LawTab = "info") {
    setLaw(name);
    setTab(t);
    writeParams({ q: asked?.q, mode: asked?.mode === "text" ? "text" : undefined, law: name, tab: t === "info" ? undefined : t });
    setTimeout(() => document.getElementById("law-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <main className="page">
      <p className="eyebrow">법령 찾아보기</p>
      <h1 className="display">법 하나를 처음부터 끝까지</h1>
      <p className="lede">법 이름(일부나 약칭도 돼요)이나 본문 단어로 찾고, 목차·체계도·별표·담당 부서까지 한 화면에서 봐요.</p>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!q.trim()) return;
          setAsked({ q: q.trim(), mode });
          writeParams({ q: q.trim(), mode: mode === "text" ? "text" : undefined });
        }}
      >
        <label htmlFor="law-q" className="sr-only">
          법령 검색어
        </label>
        <input
          id="law-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={mode === "name" ? "예: 주차장, 근로기준법, 정보통신망법" : "예: 층간소음"}
          maxLength={60}
          autoComplete="off"
        />
        <button className="btn" type="submit" disabled={!q.trim()}>
          찾기
        </button>
      </form>
      <div className="chips" role="radiogroup" aria-label="검색 방식">
        <span className="label">검색 방식</span>
        <button type="button" role="radio" aria-checked={mode === "name"} className="chip" onClick={() => setMode("name")}>
          법령 이름
        </button>
        <button type="button" role="radio" aria-checked={mode === "text"} className="chip" onClick={() => setMode("text")}>
          본문에 나오는 말
        </button>
      </div>

      {asked && (
        <section style={{ marginTop: 32 }} aria-live="polite">
          <Loaded state={search}>
            {(r) => {
              const hits = r.결과 ?? [];
              return (
                <>
                  <div className="list-head">
                    <h2>
                      「{asked.q}」 {asked.mode === "text" ? "본문 검색" : "법령명 검색"} {Number(r.총건수 ?? hits.length).toLocaleString("ko-KR")}건
                    </h2>
                    {asked.mode === "text" && <span>가나다순이라 관련도와는 무관해요</span>}
                  </div>
                  {hits.length === 0 ? (
                    <p className="notice">찾은 법령이 없어요. 통칭(예: 민식이법)은 정식 이름으로 찾아야 해요.</p>
                  ) : (
                    <div className="law-grid">
                      {hits.map((h) => (
                        <button
                          key={h.법령명 + h.시행일자}
                          type="button"
                          className="hit"
                          aria-pressed={law === h.법령명}
                          onClick={() => openLaw(h.법령명)}
                        >
                          <span className="law">
                            {h.법령구분} {h.소관부처 ? `· ${h.소관부처}` : ""}
                          </span>
                          <span className="title">{h.법령명}</span>
                          <span className="excerpt">시행 {formatDate(h.시행일자)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            }}
          </Loaded>
        </section>
      )}

      {law && (
        <div id="law-detail" style={{ marginTop: 32, scrollMarginTop: 16 }}>
          <LawDetail
            key={law}
            name={law}
            tab={tab}
            onTab={(t) => {
              setTab(t);
              writeParams({ q: asked?.q, mode: asked?.mode === "text" ? "text" : undefined, law, tab: t === "info" ? undefined : t });
            }}
          />
        </div>
      )}
    </main>
  );
}
