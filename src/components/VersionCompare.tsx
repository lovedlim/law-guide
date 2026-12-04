"use client";

import { useState } from "react";
import { formatDate } from "@/lib/client";
import { useLaw } from "@/lib/useLaw";
import { Loaded, Collapsible, SourceLink, VersionLine, DataView } from "@/components/ui";

type Version = { 시행일자?: string; 공포일자?: string; 제개정구분?: string };
type Change = { 구분?: string; 조문?: string; 구?: string; 신?: string; [k: string]: unknown };

type CompareResult = {
  결과?: string;
  비교?: string;
  대상?: Version;
  직전_시행본?: Version | null;
  시작_시점?: { 날짜?: string; 시행본?: Version | null };
  끝_시점?: { 날짜?: string; 시행본?: Version | null };
  사이에_시행된_개정_수?: number;
  대비?: string | { 방식?: string; 요약?: Record<string, number>; 변경조문?: Change[]; [k: string]: unknown };
  대비_없음_사유?: string;
  출처?: string;
};

// 한 번의 개정(직전 판과 비교) 또는 두 시점 비교. no가 있으면 그 조만.
export function VersionCompare({ lawKey, no }: { lawKey: Record<string, unknown>; no?: string }) {
  const [from, setFrom] = useState("");
  const [asked, setAsked] = useState<string>("");
  const args: Record<string, unknown> = { ...lawKey };
  if (no) args.no = no;
  if (asked) args.from_date = asked;
  const state = useLaw<CompareResult>("compare_law_versions", args);

  return (
    <>
      <p className="sub-lede">
        {asked
          ? `${formatDate(asked)}과 오늘 사이에 ${no ? "이 조문이" : "이 법이"} 어떻게 바뀌었는지 보여 드려요.`
          : `가장 최근 개정에서 ${no ? "이 조문이" : "무엇이"} 바뀌었는지 보여 드려요(신구조문대비).`}
      </p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(from.replace(/-/g, ""));
        }}
      >
        <label htmlFor="cmp-from">비교 시작일 (선택)</label>
        <input id="cmp-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <button type="submit" className="btn-ghost btn-outline">
          {from ? "그날과 비교" : "최근 개정 보기"}
        </button>
      </form>
      <div style={{ marginTop: 14 }}>
        <Loaded state={state}>
          {(r) => {
            const diff = typeof r.대비 === "object" ? r.대비 : null;
            const changes = diff?.변경조문 ?? [];
            return (
              <>
                <dl className="facts">
                  {r.대상 && (
                    <div className="fact">
                      <dt>대상 시행본</dt>
                      <dd>
                        <VersionLine v={r.대상} />
                      </dd>
                    </div>
                  )}
                  {r.직전_시행본 && (
                    <div className="fact">
                      <dt>직전 시행본</dt>
                      <dd>
                        <VersionLine v={r.직전_시행본} />
                      </dd>
                    </div>
                  )}
                  {r.시작_시점 && (
                    <div className="fact">
                      <dt>비교 구간</dt>
                      <dd>
                        {formatDate(r.시작_시점.날짜)} → {formatDate(r.끝_시점?.날짜)}
                        {r.사이에_시행된_개정_수 !== undefined && ` · 그사이 개정 ${r.사이에_시행된_개정_수}번`}
                      </dd>
                    </div>
                  )}
                  {diff?.요약 && (
                    <div className="fact">
                      <dt>바뀐 조문</dt>
                      <dd>
                        {Object.entries(diff.요약)
                          .map(([k, v]) => `${k} ${v}`)
                          .join(" · ")}
                      </dd>
                    </div>
                  )}
                </dl>
                {!diff && (
                  <p className="notice">
                    {humanReason(r)} <SourceLink href={r.출처}>국가법령정보센터 연혁</SourceLink>
                  </p>
                )}
                {changes.map((c, i) => (
                  <section key={i} className="change">
                    <div className="head">
                      <strong>{c.조문}</strong>
                      <span className={`badge ${c.구분 === "삭제" ? "bad" : c.구분 === "신설" ? "ok" : "warn"}`}>{c.구분}</span>
                    </div>
                    <div className="diff-grid">
                      {c.구 !== undefined && (
                        <div>
                          <h4>개정 전</h4>
                          <Collapsible text={String(c.구 || "(없음)")} lines={10} />
                        </div>
                      )}
                      {c.신 !== undefined && (
                        <div>
                          <h4>개정 후</h4>
                          <Collapsible text={String(c.신 || "(없음)")} lines={10} />
                        </div>
                      )}
                      {c.구 === undefined && c.신 === undefined && <DataView data={c} />}
                    </div>
                  </section>
                ))}
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}

function humanReason(r: CompareResult) {
  if (r.대비_없음_사유) {
    if (/첫 시행본/.test(r.대비_없음_사유))
      return "법제처 MCP에 이 법의 이전 판 이력이 아직 없어서 비교할 수 없어요.";
    return r.대비_없음_사유.replace(/다$/, "어요.").replace(/없다/, "없어요");
  }
  if (r.결과 === "시작일에 시행 전") return "고른 날짜에는 MCP가 가진 이력의 판이 아직 시행되지 않았어요. 더 최근 날짜로 비교해 보세요.";
  return r.결과 ?? "비교할 내용이 없어요.";
}
