"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { law, type TermResult } from "@/lib/client";
import { readParams, useRecent, writeParams } from "@/lib/useLaw";
import { ErrorNotice, RecentChips, ShareButton } from "@/components/ui";

const EXAMPLES = ["전세금", "월세", "차임", "해고", "위자료"];

export default function TermsPage() {
  const [term, setTerm] = useState("");
  const [state, setState] = useState<
    { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "ok"; data: TermResult }
  >({ status: "idle" });
  const [recent, addRecent, clearRecent] = useRecent("terms");

  useEffect(() => {
    const q = readParams().get("q")?.slice(0, 40);
    if (q) queueMicrotask(() => void run(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(t: string) {
    const word = t.trim();
    if (!word) return;
    setTerm(word);
    addRecent(word);
    writeParams({ q: word });
    setState({ status: "loading" });
    try {
      const data = await law<TermResult>("explain_legal_term", { term: word });
      setState({ status: "ok", data });
    } catch (e) {
      setState({ status: "error", message: (e as Error).message });
    }
  }

  return (
    <main className="page">
      <p className="eyebrow">일상어 ↔ 법령용어</p>
      <h1 className="display">법에서는 이 말을 뭐라고 부를까요?</h1>
      <p className="lede">
        단어 하나를 넣으면 법제처 일상용어·법령용어 사전에서 대응하는 법령용어와 법령상 정의를 찾아 드려요.
      </p>
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault();
          run(term);
        }}
      >
        <label htmlFor="term" className="sr-only">
          풀이할 말
        </label>
        <input
          id="term"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="예: 전세금, 월세, 차임"
          maxLength={40}
          autoComplete="off"
        />
        <button className="btn" type="submit" disabled={state.status === "loading" || !term.trim()}>
          {state.status === "loading" ? "찾는 중…" : "풀이 보기"}
        </button>
      </form>
      <RecentChips items={recent} onClear={clearRecent} onPick={run} />
      <div className="chips">
        <span className="label">예시</span>
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="chip" onClick={() => run(ex)}>
            {ex}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 36, maxWidth: 860 }} aria-live="polite">
        {state.status === "loading" && <div className="skeleton" style={{ height: 200 }} />}
        {state.status === "error" && <ErrorNotice message={state.message} onRetry={() => run(term)} />}
        {state.status === "ok" && <TermCard data={state.data} onPick={run} />}
      </div>
    </main>
  );
}

function TermCard({ data, onPick }: { data: TermResult; onPick: (t: string) => void }) {
  const related = data.대응_법령용어 ?? [];
  const defs = data.뜻풀이 ?? [];
  const usage = data.본문검색_결과;
  return (
    <article className="panel">
      <div className="meta">
        <span className="law">{data.구분 ?? "용어"}</span>
        <span className="meta-actions">
          <ShareButton />
        </span>
      </div>
      <h2 className="article-title">{data.입력}</h2>

      {related.length > 0 && (
        <div className="term-group">
          <h3>대응하는 법령용어</h3>
          <div className="term-tags">
            {related.map((r) => (
              <button key={r.용어} type="button" className="term-tag" onClick={() => onPick(r.용어)}>
                {r.용어}
                {r.관계 && <em>{r.관계}</em>}
              </button>
            ))}
          </div>
        </div>
      )}

      {defs.length > 0 && (
        <div className="term-group">
          <h3>뜻풀이</h3>
          {defs.map((d, i) => (
            <div key={`${d.용어}-${i}`} style={{ marginBottom: 12 }}>
              <strong>{d.용어}</strong>
              {d.영문_대역 && <span style={{ color: "var(--muted)", fontSize: 13 }}> · 영문 {d.영문_대역}</span>}
              {(d.법령상_정의 ?? []).slice(0, 3).map((def, j) => (
                <div className="def" key={j} style={{ marginTop: 8 }}>
                  {def.정의}
                  {def.출처 && (
                    <span className="src">
                      출처: {def.출처}
                      {def.범위 ? ` · ${def.범위}` : ""}
                    </span>
                  )}
                </div>
              ))}
              {!d.법령상_정의?.length && d.비고 && (
                <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted)" }}>법령정의사전에는 뜻풀이가 없어요. 실제 뜻은 쓰인 법령 조문으로 확인하세요.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {usage?.법률 && usage.법률.length > 0 && (
        <div className="term-group">
          <h3>
            이 말이 나오는 법률 {usage.법률_수 ? `(${usage.법률_수}개 중 일부)` : ""}
          </h3>
          <div className="term-tags">
            {usage.법률.map((name) => (
              <Link
                key={name}
                className="term-tag"
                style={{ textDecoration: "none", color: "inherit" }}
                href={`/?q=${encodeURIComponent(`${name}에서 ${data.입력}`)}`}
              >
                {name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {related.length === 0 && defs.length === 0 && !usage?.법률?.length && (
        <p className="notice">사전에서 이 말을 찾지 못했어요. 다른 표현으로 넣어 보세요.</p>
      )}

      <p className="disclaimer">
        사전의 연결은 실제 법령의 쓰임과 다를 수 있어요. 법령상 정의는 출처에 적힌 법령 안에서만 그 뜻이에요.
      </p>
    </article>
  );
}
