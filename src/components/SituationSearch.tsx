"use client";

import { useEffect, useState } from "react";
import { ArticleView, type ArticleRef } from "@/components/ArticleView";
import { ErrorNotice, RecentChips, ShareButton } from "@/components/ui";
import { useRecent } from "@/lib/useLaw";
import { law, parseDirectCitation, type SituationHit, type SituationResult } from "@/lib/client";

const EXAMPLES: { q: string; terms?: string }[] = [
  { q: "회사가 갑자기 내일부터 나오지 말래요", terms: "부당해고" },
  { q: "집주인이 전세 보증금을 안 돌려줘요", terms: "임대차 보증금 반환" },
  { q: "회사가 임금명세서를 안 줘요", terms: "임금명세서" },
  { q: "근로기준법 제23조" },
];

// 첫 결과가 엉뚱할 때 더해 볼 만한 법률용어
const TERM_SUGGESTIONS = ["부당해고", "임금체불", "보증금 반환", "손해배상", "명예훼손", "개인정보", "소멸시효", "층간소음"];

const PAGE = 8;

type Results =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; query: string; terms: string; hits: SituationHit[] };

export function SituationSearch() {
  const [query, setQuery] = useState("");
  const [terms, setTerms] = useState("");
  const [results, setResults] = useState<Results>({ status: "idle" });
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelectedState] = useState<ArticleRef | null>(null);
  const [recent, addRecent, clearRecent] = useRecent("situation");

  // 고른 조문을 주소(&art=법령명|조|가지)에 담아, 링크를 받은 사람도 같은 조문을 보게 한다.
  function setSelected(ref: ArticleRef | null) {
    setSelectedState(ref);
    const url = new URL(window.location.href);
    if (ref) url.searchParams.set("art", [ref.lawName, ref.no, ref.branch ?? ""].join("|").replace(/\|$/, ""));
    else url.searchParams.delete("art");
    window.history.replaceState(null, "", url);
  }

  // 공유 가능한 주소: /?q=...
  // 공유 주소(/?q=...&t=...)로 들어오면 그 검색을 바로 실행한다.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q")?.slice(0, 500);
    const t = params.get("t")?.slice(0, 60) ?? "";
    const art = params.get("art")?.split("|");
    if (!q) return;
    const prefer: ArticleRef | undefined =
      art && art[0] && Number(art[1]) > 0 ? { lawName: art[0], no: Number(art[1]), branch: art[2] || undefined } : undefined;
    queueMicrotask(() => {
      setQuery(q);
      setTerms(t);
      void run(q, t, prefer);
    });
    // 첫 진입 때 한 번만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(q: string, t = "", prefer?: ArticleRef) {
    const text = q.trim();
    const termText = t.trim();
    if (!text) return;
    addRecent(text);
    const url = new URL(window.location.href);
    url.searchParams.set("q", text);
    if (termText) url.searchParams.set("t", termText);
    else url.searchParams.delete("t");
    window.history.replaceState(null, "", url);

    const direct = parseDirectCitation(text);
    if (direct) {
      setResults({ status: "idle" });
      setSelected({ lawName: direct.lawName, no: direct.no, branch: direct.branch });
      return;
    }

    setResults({ status: "loading" });
    setSelected(null);
    setShown(PAGE);
    try {
      const args: Record<string, unknown> = { query: text };
      if (termText) args.terms = termText;
      const data = await law<SituationResult>("search_situation", args);
      const hits = rerank(data.결과 ?? []);
      setResults({ status: "ok", query: text, terms: termText, hits });
      if (prefer) {
        // 공유 링크로 들어온 경우: 같은 조문이 결과에 있으면 그 결과의 식별자(시행본)를 쓴다.
        const match = hits.find((h) => h.법령명 === prefer.lawName && Number(h.조문번호) === prefer.no && (h.가지번호 || undefined) === prefer.branch);
        setSelected(match ? toRef(match) : prefer);
      } else if (hits[0]) setSelected(toRef(hits[0]));
    } catch (e) {
      setResults({ status: "error", message: (e as Error).message });
    }
  }

  return (
    <main className="page">
      <section style={{ maxWidth: 760 }}>
        <p className="eyebrow">법령명을 몰라도 괜찮아요</p>
        <h1 className="display">
          겪고 있는 일을 적으면
          <br />
          관련 조문을 원문으로 찾아 드려요
        </h1>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            run(query);
          }}
        >
          <label htmlFor="q" className="sr-only">
            상황 또는 조문 입력
          </label>
          <input
            id="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 회사가 갑자기 그만두래요 · 근로기준법 제23조"
            autoComplete="off"
            maxLength={500}
          />
          <button className="btn" type="submit" disabled={results.status === "loading" || !query.trim()}>
            {results.status === "loading" ? "찾는 중…" : "조문 찾기"}
          </button>
        </form>
        <RecentChips
          items={recent}
          onClear={clearRecent}
          onPick={(v) => {
            setQuery(v);
            setTerms("");
            run(v);
          }}
        />
        <div className="chips">
          <span className="label">예시</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.q}
              type="button"
              className="chip"
              onClick={() => {
                setQuery(ex.q);
                setTerms(ex.terms ?? "");
                run(ex.q, ex.terms);
              }}
            >
              {ex.q}
            </button>
          ))}
        </div>
      </section>

      {(results.status !== "idle" || selected) && (
        <div className="split">
          {results.status !== "idle" && (
            <section className="left" aria-label="검색 결과" aria-live="polite">
              {results.status === "loading" && (
                <div className="hits">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="skeleton" />
                  ))}
                </div>
              )}
              {results.status === "error" && <ErrorNotice message={results.message} onRetry={() => run(query, terms)} />}
              {results.status === "ok" && (
                <>
                  <div className="list-head">
                    <h2>관련 조문 {results.hits.length}건</h2>
                    <span>관련도 순 · 단어만 겹친 조문도 섞여요</span>
                  </div>
                  <form
                    className="refine"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(query, terms);
                    }}
                  >
                    <label htmlFor="terms">결과가 엉뚱하면 법률용어로 좁혀 보세요</label>
                    <div className="refine-row">
                      <input
                        id="terms"
                        value={terms}
                        onChange={(e) => setTerms(e.target.value)}
                        placeholder="예: 부당해고"
                        maxLength={60}
                        autoComplete="off"
                      />
                      <button type="submit" className="btn-ghost btn-outline">
                        다시 찾기
                      </button>
                    </div>
                    <div className="refine-chips">
                      {TERM_SUGGESTIONS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className="chip"
                          aria-pressed={results.terms === t}
                          onClick={() => {
                            setTerms(t);
                            run(query, t);
                          }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </form>
                  {results.hits.length === 0 ? (
                    <p className="notice">맞는 조문을 찾지 못했어요. 상황을 조금 더 구체적으로 적어 보세요.</p>
                  ) : (
                    <div className="hits">
                      {results.hits.slice(0, shown).map((h) => {
                        const ref = toRef(h);
                        const active =
                          !!selected &&
                          selected.lawName === ref.lawName &&
                          selected.no === ref.no &&
                          (selected.branch ?? "") === (ref.branch ?? "");
                        return (
                          <button
                            key={`${h.법령명}-${h.조문}`}
                            type="button"
                            className="hit"
                            aria-pressed={active}
                            onClick={() => {
                              setSelected(ref);
                              if (window.matchMedia("(max-width: 900px)").matches) {
                                setTimeout(() => document.getElementById("article")?.scrollIntoView({ behavior: "smooth" }), 50);
                              }
                            }}
                          >
                            <span className="law">{h.법령명}</span>
                            <span className="title">
                              {h.조문} {h.조문제목}
                            </span>
                            {h.발췌 && <span className="excerpt">{stripHead(h.발췌)}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {results.hits.length > shown && (
                    <button type="button" className="btn-ghost more" onClick={() => setShown((s) => s + PAGE)}>
                      더 보기 ({results.hits.length - shown}건 남음)
                    </button>
                  )}
                </>
              )}
            </section>
          )}
          <div className="right" id="article">
            {selected ? (
              <ArticleView key={JSON.stringify(selected)} target={selected} actions={<ShareButton />} />
            ) : results.status === "loading" ? (
              <div className="panel">
                <div className="skeleton" style={{ height: 220 }} />
              </div>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}

// 같은 법령이 여러 번 걸리면 그 법이 쟁점일 가능성이 높다 → 위로.
// 직제·당직·복무·인사 규정처럼 기관 내부 규정은 일반인 질문과 거리가 멀다 → 아래로.
function rerank(hits: SituationHit[]): SituationHit[] {
  const seen = new Set<string>();
  const unique = hits.filter((h) => {
    const k = `${h.법령명}|${h.조문}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const base = (name: string) => name.replace(/\s*(시행령|시행규칙)$/, "");
  const freq = new Map<string, number>();
  for (const h of unique) freq.set(base(h.법령명), (freq.get(base(h.법령명)) ?? 0) + 1);
  const internal = /직제|당직|비상근무|복무규정|복무규칙|인사규칙|사무분장/;
  return unique
    .map((h, i) => {
      let score = i - 3 * ((freq.get(base(h.법령명)) ?? 1) - 1);
      if (internal.test(h.법령명)) score += 25;
      if (/시행령|시행규칙/.test(h.법령명)) score += 3;
      return { h, score, i };
    })
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map((x) => x.h);
}

function toRef(h: SituationHit): ArticleRef {
  return {
    lawName: h.법령명,
    no: Number(h.조문번호),
    branch: h.가지번호 || undefined,
    lawId: h.law_id,
    mst: h.mst,
    efYd: h.ef_yd,
  };
}

function stripHead(s: string) {
  return s.replace(/^제\d+조(의\d+)?\([^)]*\)\s*/, "");
}
