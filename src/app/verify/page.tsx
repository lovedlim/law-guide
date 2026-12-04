"use client";

import { Fragment, useState } from "react";
import { law, type Citation, type VerifyResult } from "@/lib/client";
import { ErrorNotice } from "@/components/ui";

const MAX = 15000;

// 답변 원문에서 각 인용이 어디 있는지 찾는다. 겹치지 않게 앞에서부터.
function locate(text: string, items: Citation[]) {
  const spans: { start: number; end: number; i: number }[] = [];
  let from = 0;
  items.forEach((c, i) => {
    const candidates = [c.인용, c.인용.replace(/\s+/g, ""), c.인용.match(/제\d+조(의\d+)?/)?.[0]].filter(Boolean) as string[];
    for (const needle of candidates) {
      let at = text.indexOf(needle, from);
      if (at < 0) at = text.indexOf(needle);
      if (at >= 0 && !spans.some((s) => at < s.end && at + needle.length > s.start)) {
        spans.push({ start: at, end: at + needle.length, i });
        from = at + needle.length;
        return;
      }
    }
  });
  return spans.sort((a, b) => a.start - b.start);
}

const SAMPLE =
  "부당해고를 당하면 근로기준법 제28조에 따라 해고일부터 90일 이내에 노동위원회에 구제신청을 할 수 있습니다. 또한 근로기준법 제26조에 따라 사용자는 30일 전에 해고를 예고해야 합니다.";

type Verdict = { tone: "ok" | "warn" | "bad"; label: string; why?: string };

function judge(c: Citation): Verdict {
  if (!c.실존) return { tone: "bad", label: "없는 조문", why: c.사유 ? toHuman(c.사유) : "이 법령에 해당 조문이 없어요." };
  if (c.삭제) return { tone: "bad", label: "삭제된 조문", why: "지금은 효력이 없는 조문이에요." };
  if (c.주의) {
    const nums = c.주의.match(/\[([^\]]+)\]/)?.[1]?.replace(/'/g, "");
    return {
      tone: "warn",
      label: /숫자/.test(c.주의) ? "숫자 불일치" : "확인 필요",
      why: nums ? `답변에 쓴 숫자 ${nums}이(가) 원문에 없어요. 아래 원문과 비교해 보세요.` : toHuman(c.주의),
    };
  }
  return { tone: "ok", label: "원문과 일치" };
}

function toHuman(s: string) {
  return s.replace(/\s+에 해당/, "에 해당").replace(/없다/, "없어요").replace(/ — .*/, "");
}

function bodyOf(c: Citation) {
  if (!c.원문) return "";
  const lines = c.원문.split("\n");
  if (c.조문제목 && lines[0].trim() === c.조문제목.trim()) lines.shift();
  return lines.join("\n").replace(/^제\d+조(의\d+)?\([^)]*\)\s*\n?/, "").trim();
}

export default function VerifyPage() {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState("");
  const [state, setState] = useState<
    { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "ok"; items: Citation[] }
  >({ status: "idle" });

  async function run() {
    if (!text.trim()) return;
    setState({ status: "loading" });
    setChecked(text);
    try {
      const r = await law<VerifyResult>("verify_citations", { text });
      setState({ status: "ok", items: r.검증 ?? [] });
    } catch (e) {
      setState({ status: "error", message: (e as Error).message });
    }
  }

  const items = state.status === "ok" ? state.items : [];
  const verdicts = items.map(judge);
  const okCount = verdicts.filter((v) => v.tone === "ok").length;
  const badCount = verdicts.filter((v) => v.tone === "bad").length;

  function jump(i: number) {
    const el = document.getElementById(`cite-${i}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 1600);
  }

  const spans = state.status === "ok" ? locate(checked, items) : [];

  return (
    <main className="page">
      <p className="eyebrow">ChatGPT·Claude 답변 팩트체크</p>
      <h1 className="display">AI가 말한 그 조항, 진짜 있을까요?</h1>
      <p className="lede">
        답변을 붙여 넣으면 인용한 조문이 실제로 있는지, 기간·금액 같은 숫자가 원문과 맞는지 법령 원문과 하나씩 대조해요.
      </p>

      <div className="split wide-left" style={{ marginTop: 0 }}>
        <form
          className="left verify-form"
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <label htmlFor="ans">검증할 답변</label>
          <textarea
            id="ans"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                run();
              }
            }}
            placeholder="AI 답변을 여기에 붙여 넣으세요. ‘근로기준법 제28조’처럼 법령명과 조 번호가 있어야 찾아요."
            maxLength={MAX}
            aria-describedby="ans-count"
          />
          <p id="ans-count" className="count">
            {text.length.toLocaleString("ko-KR")} / {MAX.toLocaleString("ko-KR")}자
          </p>
          <div className="row">
            <button className="btn" type="submit" disabled={state.status === "loading" || !text.trim()}>
              {state.status === "loading" ? "대조하는 중…" : "원문과 대조하기"}
            </button>
            {text ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setText("");
                  setState({ status: "idle" });
                  document.getElementById("ans")?.focus();
                }}
              >
                지우기
              </button>
            ) : (
              <button type="button" className="btn-ghost" onClick={() => setText(SAMPLE)}>
                예시 넣기
              </button>
            )}
            <span className="kbd-hint">
              <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Enter</kbd>
            </span>
          </div>
          <p className="hint">조 단위로 대조해요. 항·호까지 맞는지는 원문으로 한 번 더 확인하세요.</p>
        </form>

        <section className="right" aria-label="검증 결과" aria-live="polite">
          {state.status === "idle" && <div className="placeholder">결과가 여기에 나와요.</div>}
          {state.status === "loading" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="skeleton" />
              <div className="skeleton" style={{ height: 180 }} />
            </div>
          )}
          {state.status === "error" && <ErrorNotice message={state.message} onRetry={run} />}
          {state.status === "ok" && items.length === 0 && (
            <p className="notice">
              답변에서 법 조항 인용을 찾지 못했어요. ‘형법 제250조’처럼 법령명과 조 번호가 함께 있어야 알아봐요.
            </p>
          )}
          {state.status === "ok" && items.length > 0 && (
            <>
              <div className="stats">
                <div className="stat">
                  <span>찾은 인용</span>
                  <strong>{items.length}건</strong>
                </div>
                <div className="stat ok">
                  <span>원문과 일치</span>
                  <strong>{okCount}건</strong>
                </div>
                <div className="stat warn">
                  <span>확인 필요</span>
                  <strong>{items.length - okCount - badCount}건</strong>
                </div>
                <div className="stat bad">
                  <span>없거나 삭제</span>
                  <strong>{badCount}건</strong>
                </div>
              </div>
              {spans.length > 0 && (
                <>
                  <h2 className="sub-h">답변에서 짚은 곳</h2>
                  <div className="answer-view">
                    {spans.map((s, k) => {
                      const prev = k === 0 ? 0 : spans[k - 1].end;
                      return (
                        <Fragment key={k}>
                          {checked.slice(prev, s.start)}
                          <mark
                            className={verdicts[s.i].tone}
                            role="button"
                            tabIndex={0}
                            title={`${verdicts[s.i].label} — 눌러서 원문 보기`}
                            onClick={() => jump(s.i)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                jump(s.i);
                              }
                            }}
                          >
                            {checked.slice(s.start, s.end)}
                          </mark>
                        </Fragment>
                      );
                    })}
                    {checked.slice(spans[spans.length - 1].end)}
                  </div>
                  <div className="legend-row" aria-hidden="true">
                    <span className="ok">원문과 일치</span>
                    <span className="warn">확인 필요</span>
                    <span className="bad">없거나 삭제된 조문</span>
                    <span className="plain">표시를 누르면 해당 원문으로 가요</span>
                  </div>
                </>
              )}
              {items.map((c, i) => {
                const v = verdicts[i];
                const body = bodyOf(c);
                return (
                  <article key={`${c.인용}-${i}`} id={`cite-${i}`} className={`cite ${v.tone === "ok" ? "" : v.tone}`}>
                    <div className="head">
                      <h2>
                        {c.법령명_확인 ? c.인용.replace(/^.*?(제\d+조(의\d+)?)$/, `${c.법령명_확인} $1`) : c.인용}{" "}
                        {c.조문제목 && <small>{c.조문제목}</small>}
                      </h2>
                      <span className={`badge ${v.tone}`}>
                        {v.tone === "ok" ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                            <path d="M12 8v5M12 17h.01M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                          </svg>
                        )}
                        {v.label}
                      </span>
                    </div>
                    {v.why && <p className="why">{v.why}</p>}
                    {body && <blockquote>{body}</blockquote>}
                    {c.출처 && (
                      <a className="src" href={c.출처} target="_blank" rel="noreferrer">
                        국가법령정보센터 원문 →
                      </a>
                    )}
                  </article>
                );
              })}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
