"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/client";
import { readParams, useLaw, writeParams, useRecent } from "@/lib/useLaw";
import { Loaded, RecentChips } from "@/components/ui";
import { LawDetail, isLawTab, type LawTab } from "@/components/LawDetail";

type LawHit = { MST?: string; 법령명: string; 시행일자?: string; 법령구분?: string; 소관부처?: string; 제개정?: string };
type LawSearch = { 총건수?: string; 결과?: LawHit[]; 주의?: string };

export default function LawsPage() {
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"name" | "text">("name");
  const [history, setHistory] = useState(false);
  const [asked, setAsked] = useState<{ q: string; mode: "name" | "text"; history: boolean } | null>(null);
  const [recent, addRecent, clearRecent] = useRecent("laws");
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
        const h = p.get("history") === "1";
        setHistory(h);
        setMode(p.get("mode") === "text" ? "text" : "name");
        setAsked({ q: query, mode: p.get("mode") === "text" ? "text" : "name", history: h });
      }
      if (name) {
        setLaw(name);
        if (isLawTab(t)) setTab(t);
      }
    });
  }, []);

  function params(extra: Record<string, string | undefined> = {}) {
    return { q: asked?.q, mode: asked?.mode === "text" ? "text" : undefined, history: asked?.history ? "1" : undefined, ...extra };
  }

  function run(next: { q: string; mode: "name" | "text"; history: boolean }) {
    if (!next.q.trim()) return;
    const clean = { ...next, q: next.q.trim() };
    setAsked(clean);
    addRecent(clean.q);
    writeParams({ q: clean.q, mode: clean.mode === "text" ? "text" : undefined, history: clean.history ? "1" : undefined });
  }

  function openLaw(name: string, t: LawTab = "info") {
    setLaw(name);
    setTab(t);
    writeParams(params({ law: name, tab: t === "info" ? undefined : t }));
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
          run({ q, mode, history });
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
        {(["name", "text"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            className="chip"
            onClick={() => {
              setMode(m);
              if (asked) run({ ...asked, mode: m });
            }}
          >
            {m === "name" ? "법령 이름" : "본문에 나오는 말"}
          </button>
        ))}
        <label className="check" style={{ marginLeft: 8 }}>
          <input
            type="checkbox"
            checked={history}
            onChange={(e) => {
              setHistory(e.target.checked);
              if (asked) run({ ...asked, history: e.target.checked });
            }}
          />{" "}
          폐지·옛 판(연혁)도 포함
        </label>
      </div>
      <RecentChips
        items={recent}
        onClear={clearRecent}
        onPick={(v) => {
          setQ(v);
          run({ q: v, mode, history });
        }}
      />

      {asked && (
        <section style={{ marginTop: 32 }} aria-live="polite">
          <PagedLaws key={JSON.stringify(asked)} asked={asked} selected={law} onOpen={(name) => openLaw(name)} />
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
              writeParams(params({ law, tab: t === "info" ? undefined : t }));
            }}
          />
        </div>
      )}
    </main>
  );
}

const LAW_PER_PAGE = 30;

function PagedLaws({
  asked,
  selected,
  onOpen,
}: {
  asked: { q: string; mode: "name" | "text"; history: boolean };
  selected: string | null;
  onOpen: (name: string) => void;
}) {
  const [pages, setPages] = useState(1);
  const tool = asked.mode === "text" ? "search_law_text" : "search_law_name";
  const base = { query: asked.q, display: LAW_PER_PAGE, include_history: asked.history };
  const first = useLaw<LawSearch>(tool, { ...base, page: 1 });
  return (
    <Loaded state={first}>
      {(r) => {
        const hits = r.결과 ?? [];
        const total = Number(r.총건수 ?? hits.length);
        return (
          <>
            <div className="list-head">
              <h2>
                「{asked.q}」 {asked.mode === "text" ? "본문 검색" : "법령명 검색"} {total.toLocaleString("ko-KR")}건
              </h2>
              {asked.mode === "text" && <span>가나다순이라 관련도와는 무관해요</span>}
            </div>
            {hits.length === 0 ? (
              <p className="notice">찾은 법령이 없어요. 통칭(예: 민식이법)은 정식 이름으로 찾아야 해요.</p>
            ) : (
              <div className="law-grid">
                <LawRows hits={hits} selected={selected} onOpen={onOpen} />
                {Array.from({ length: pages - 1 }, (_, i) => (
                  <LawPage key={i + 2} tool={tool} args={{ ...base, page: i + 2 }} selected={selected} onOpen={onOpen} />
                ))}
              </div>
            )}
            {pages * LAW_PER_PAGE < total && (
              <div className="more-row">
                <button type="button" className="btn-ghost" onClick={() => setPages((n) => n + 1)}>
                  더 보기 ({(total - pages * LAW_PER_PAGE).toLocaleString("ko-KR")}건 남음)
                </button>
              </div>
            )}
          </>
        );
      }}
    </Loaded>
  );
}

function LawPage({ tool, args, selected, onOpen }: { tool: string; args: Record<string, unknown>; selected: string | null; onOpen: (n: string) => void }) {
  const state = useLaw<LawSearch>(tool, args);
  return <Loaded state={state} height={90}>{(r) => <LawRows hits={r.결과 ?? []} selected={selected} onOpen={onOpen} />}</Loaded>;
}

function LawRows({ hits, selected, onOpen }: { hits: LawHit[]; selected: string | null; onOpen: (n: string) => void }) {
  return (
    <>
      {hits.map((h) => (
        <button key={h.법령명 + h.시행일자} type="button" className="hit" aria-pressed={selected === h.법령명} onClick={() => onOpen(h.법령명)}>
          <span className="law">
            {h.법령구분} {h.소관부처 ? `· ${h.소관부처}` : ""}
          </span>
          <span className="title">{h.법령명}</span>
          <span className="excerpt">시행 {formatDate(h.시행일자)}</span>
        </button>
      ))}
    </>
  );
}
