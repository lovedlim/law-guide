"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatDate, type Article } from "@/lib/client";
import { useLaw } from "@/lib/useLaw";
import { Loaded, Tabs, Collapsible, SourceLink, DataView, VersionLine, DateQuick } from "@/components/ui";
import { PrecedentList } from "@/components/Precedents";
import { VersionCompare } from "@/components/VersionCompare";

export type ArticleRef = {
  lawName: string;
  no: number;
  branch?: string;
  lawId?: string;
  mst?: string;
  efYd?: string;
};

type TabKey = "text" | "tier" | "cases" | "history" | "asof";

type PenaltyResult = {
  벌칙조문?: { 조문: string; 연결?: string; 원문: string }[];
  부과기준_별표?: {
    별표?: { 별표: string; 제목: string; 법령: string; PDF?: string; HWP?: string; 해당_행?: { 소제목?: string; 내용: string }[] }[];
  };
};

type Upcoming = { 결과?: string; 시행예정?: { 시행일자: string; 제개정구분?: string }[] };

export function ArticleView({ target, actions }: { target: ArticleRef; actions?: ReactNode }) {
  const [tab, setTab] = useState<TabKey>("text");

  const articleArgs: Record<string, unknown> = { no: target.no };
  if (target.branch) articleArgs.branch = target.branch;
  if (target.mst && target.efYd) {
    articleArgs.mst = target.mst;
    articleArgs.ef_yd = target.efYd;
  } else if (target.lawId) articleArgs.law_id = target.lawId;
  else articleArgs.law_name = target.lawName;

  const article = useLaw<Article>("get_article", articleArgs);
  const lawKey: Record<string, unknown> = target.lawId ? { law_id: target.lawId } : { law_name: target.lawName };
  const upcoming = useLaw<Upcoming>("get_upcoming_changes", lawKey);

  const noText = target.branch ? `${target.no}의${target.branch}` : String(target.no);
  const isStatute = !/(시행령|시행규칙|규칙|규정|령)$/.test(target.lawName.trim());

  return (
    <Loaded state={article} height={320}>
      {(a) => {
        const upcomingList = upcoming?.status === "ok" ? upcoming.data.시행예정 ?? [] : [];
        return (
          <article className="panel" aria-label="조문">
            <div className="meta">
              <Link className="law" href={`/laws?law=${encodeURIComponent(a.법령명)}`}>
                {a.법령명}
              </Link>
              {a.시행일자 && <span className="date">시행 {formatDate(a.시행일자)}</span>}
              {upcomingList.length > 0 && (
                <span className="badge warn">
                  {formatDate(upcomingList[0].시행일자)}부터 바뀌는 개정 있음
                </span>
              )}
              {actions && <span className="meta-actions">{actions}</span>}
            </div>
            <h2 className="article-title">
              {a.조문}
              {a.제목 ? ` (${a.제목})` : ""}
            </h2>
            <Tabs<TabKey>
              label="조문 정보"
              value={tab}
              onChange={setTab}
              tabs={[
                { key: "text", label: "원문·벌칙" },
                { key: "tier", label: "시행령·시행규칙", hidden: !isStatute },
                { key: "cases", label: "관련 판례" },
                { key: "history", label: "개정 비교" },
                { key: "asof", label: "과거 시점" },
              ]}
            />
            <div className="tab-body">
              {tab === "text" && <ArticleText a={a} target={target} noText={noText} />}
              {tab === "tier" && <ThreeTier lawKey={lawKey} no={noText} />}
              {tab === "cases" && <PrecedentList refLaw={`${a.법령명} ${a.조문}`} />}
              {tab === "history" && <VersionCompare lawKey={lawKey} no={noText} />}
              {tab === "asof" && <AsOf lawKey={lawKey} no={noText} />}
            </div>
            <p className="disclaimer">
              법령 원문을 그대로 보여 드리는 서비스이며 법률 자문이 아닙니다. 막 개정된 내용은 늦게 반영될 수 있으니 중요한 내용은 원문 링크로 확인하세요.
            </p>
          </article>
        );
      }}
    </Loaded>
  );
}

function ArticleText({ a, target, noText }: { a: Article; target: ArticleRef; noText: string }) {
  const [copied, setCopied] = useState(false);
  const pArgs: Record<string, unknown> = { duty: noText };
  if (target.lawId) pArgs.law_id = target.lawId;
  else pArgs.law_name = target.lawName;
  // 벌칙은 법률에만 있다. 시행령·시행규칙이면 오류가 오고 조용히 건너뛴다.
  const penalty = useLaw<PenaltyResult>("get_penalties", pArgs);
  const p = penalty?.status === "ok" ? penalty.data : null;
  const penalties = (p?.벌칙조문 ?? []).filter((x) => x.원문);
  const forms = (p?.부과기준_별표?.별표 ?? []).filter((f) => f.해당_행?.length);

  return (
    <>
      {a.법령명_주의 && <p className="notice">{a.법령명_주의}</p>}
      <div className="law-text">{renderBody(a)}</div>
      <div className="actions">
        {a.출처 && (
          <a className="btn-ghost btn-outline" href={a.출처} target="_blank" rel="noreferrer">
            국가법령정보센터 원문
          </a>
        )}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            navigator.clipboard
              .writeText(articleToPlainText(a) + (a.출처 ? `\n출처: ${a.출처}` : ""))
              .then(() => setCopied(true))
              .catch(() => {});
          }}
        >
          {copied ? "복사했어요" : "조문 복사"}
        </button>
      </div>

      {penalties.length > 0 && (
        <section className="penalty">
          <h3>이 조문을 어기면</h3>
          <p className="sub">
            {a.법령명}의 벌칙·과태료 조문에서 {a.조문}를 위반 대상으로 지목한 부분이에요. 실제 처분은 사안에 따라 달라요.
          </p>
          {penalties.map((x) => (
            <div className="box" key={x.조문}>
              {x.원문.replace(/<[^>]*(개정|신설)[^>]*>/g, "").trim()}
            </div>
          ))}
          {forms.map((f) => (
            <div key={f.별표 + f.법령} style={{ marginTop: 16 }}>
              <h3>
                부과 금액: {f.법령} [{f.별표}] {f.제목}
              </h3>
              <p className="sub">별표에서 {a.조문}가 나오는 줄만 잘라 왔어요. 감경·가중 기준은 별표 전체를 보세요.</p>
              {f.해당_행!.map((r, i) => (
                <div key={i} style={{ marginTop: 8 }}>
                  {r.소제목 && <div className="muted" style={{ fontSize: 13 }}>{r.소제목}</div>}
                  <Collapsible text={r.내용} lines={16} mono />
                </div>
              ))}
              <div className="actions" style={{ marginTop: 10 }}>
                {f.PDF && (
                  <a className="btn-ghost" href={f.PDF} target="_blank" rel="noreferrer">
                    별표 PDF
                  </a>
                )}
                <Link className="btn-ghost" href={`/laws?law=${encodeURIComponent(f.법령)}&tab=forms`}>
                  별표·서식 전체 보기
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

type TierResult = {
  결과?: string;
  법률_조문?: { 조문: string; 내용: string; 출처?: string };
  시행령_조문?: { 법령: string; 조: string; 내용: string }[];
  시행규칙_조문?: { 법령: string; 조: string; 내용: string }[];
};

function ThreeTier({ lawKey, no }: { lawKey: Record<string, unknown>; no: string }) {
  const state = useLaw<TierResult>("get_three_tier_comparison", { ...lawKey, no });
  return (
    <Loaded state={state}>
      {(t) => {
        const dec = t.시행령_조문 ?? [];
        const rule = t.시행규칙_조문 ?? [];
        return (
          <>
            <p className="sub-lede">이 법률 조문의 위임에 따라 시행령·시행규칙이 정한 내용을 나란히 보여 드려요.</p>
            {dec.length + rule.length === 0 && (
              <p className="notice">이 조문을 구체화한 시행령·시행규칙 조문이 없어요.</p>
            )}
            <div className="tier-grid">
              <TierColumn title="법률" items={t.법률_조문 ? [{ 법령: "", 조: t.법률_조문.조문, 내용: t.법률_조문.내용 }] : []} />
              {dec.length > 0 && <TierColumn title="시행령" items={dec} />}
              {rule.length > 0 && <TierColumn title="시행규칙" items={rule} />}
            </div>
          </>
        );
      }}
    </Loaded>
  );
}

function TierColumn({ title, items }: { title: string; items: { 법령: string; 조: string; 내용: string }[] }) {
  return (
    <section className="tier-col">
      <h3>{title}</h3>
      {items.map((it, i) => (
        <div key={i} className="def">
          <strong style={{ display: "block", marginBottom: 4 }}>
            {it.법령 ? `${it.법령} ` : ""}
            {it.조}
          </strong>
          <Collapsible text={stripHeadLine(it.내용, it.조)} lines={10} />
        </div>
      ))}
    </section>
  );
}

type AsOfResult = {
  결과?: string;
  법령명?: string;
  기준일?: string;
  최초_시행본?: { 시행일자?: string };
  적용버전?: { 시행일자?: string; 공포일자?: string; 제개정구분?: string; 다음_시행일자?: string | null };
  현행_시행본?: { 시행일자?: string };
  조문_원문?: { 조문: string; 제목?: string; 본문: string; 항?: Article["항"] };
  부칙_적용례_경과조치?: { 발췌?: unknown[] };
  출처?: string;
  [k: string]: unknown;
};

function AsOf({ lawKey, no }: { lawKey: Record<string, unknown>; no: string }) {
  const [date, setDate] = useState("");
  const state = useLaw<AsOfResult>("get_law_as_of_date", date ? { ...lawKey, no, date } : null);
  return (
    <>
      <p className="sub-lede">사건·계약 당시에 시행 중이던 조문을 찾아요(행위시법). 날짜를 고르면 바로 보여 드려요.</p>
      <DateQuick
        id="asof-date"
        label="언제 기준으로 볼까요?"
        value={date}
        onChange={setDate}
        presets={[
          { label: "오늘" },
          { label: "6개월 전", months: 6 },
          { label: "1년 전", years: 1 },
          { label: "3년 전", years: 3 },
          { label: "5년 전", years: 5 },
        ]}
      />
      <div style={{ marginTop: 14 }}>
        {!date && <div className="placeholder">위에서 날짜를 고르세요.</div>}
        <Loaded state={state}>
          {(r) =>
            r.결과 === "시행 전" ? (
              <div className="notice">
                {formatDate(r.기준일)}에 시행 중이던 판은 아직 법제처 MCP에 없어요. 조회할 수 있는 가장 이른 판은{" "}
                <strong>{formatDate(r.최초_시행본?.시행일자)}</strong> 시행본이에요.
                <div className="actions recover">
                  {r.최초_시행본?.시행일자 && (
                    <button type="button" className="btn-ghost btn-outline" onClick={() => setDate(r.최초_시행본!.시행일자!)}>
                      {formatDate(r.최초_시행본.시행일자)} 기준으로 보기
                    </button>
                  )}
                  {r.출처 && (
                    <a className="btn-ghost" href={r.출처} target="_blank" rel="noreferrer">
                      국가법령정보센터 연혁에서 찾기
                    </a>
                  )}
                </div>
              </div>
            ) : r.조문_원문 ? (
              <>
                <dl className="facts">
                  <div className="fact">
                    <dt>{formatDate(r.기준일)}에 적용된 판</dt>
                    <dd>
                      <VersionLine v={r.적용버전} />
                      {r.적용버전?.시행일자 === r.현행_시행본?.시행일자 && <span className="badge ok" style={{ marginLeft: 8 }}>지금과 같은 판</span>}
                    </dd>
                  </div>
                </dl>
                <div className="law-text" style={{ marginTop: 14 }}>
                  {renderBody({ 법령명: r.법령명 ?? "", ...r.조문_원문, 제목: r.조문_원문.제목 ?? "" })}
                </div>
                {(r.부칙_적용례_경과조치?.발췌?.length ?? 0) > 0 && (
                  <section className="sub-sec">
                    <h3>부칙의 적용례·경과조치</h3>
                    <DataView data={r.부칙_적용례_경과조치!.발췌} />
                  </section>
                )}
                <SourceLink href={r.출처}>그 판 원문</SourceLink>
              </>
            ) : (
              <DataView data={r} />
            )
          }
        </Loaded>
      </div>
    </>
  );
}

function renderBody(a: Article) {
  const out: React.ReactNode[] = [];
  const hangs = a.항 ?? [];
  const headOnly = a.본문.replace(/^제\d+조(의\d+)?\([^)]*\)\s*/, "").trim();
  if (headOnly) out.push(<p key="body">{headOnly}</p>);
  hangs.forEach((h, i) => {
    if (h.내용) {
      out.push(
        <p key={`h${i}`} className={/삭제/.test(h.내용) && h.내용.length < 30 ? "deleted" : undefined}>
          {h.내용}
        </p>,
      );
    }
    (h.호 ?? []).forEach((ho, j) => {
      out.push(
        <p key={`h${i}-${j}`} className="ho">
          {ho.내용}
        </p>,
      );
      (ho.목 ?? []).forEach((mok, k) => {
        out.push(
          <p key={`h${i}-${j}-${k}`} className="mok">
            {mok.내용}
          </p>,
        );
      });
    });
  });
  if (out.length === 0) out.push(<p key="empty">{a.본문}</p>);
  return out;
}

function articleToPlainText(a: Article) {
  const lines = [`${a.법령명} ${a.조문}${a.제목 ? `(${a.제목})` : ""}`];
  const headOnly = a.본문.replace(/^제\d+조(의\d+)?\([^)]*\)\s*/, "").trim();
  if (headOnly) lines.push(headOnly);
  for (const h of a.항 ?? []) {
    if (h.내용) lines.push(h.내용);
    for (const ho of h.호 ?? []) {
      lines.push("  " + ho.내용);
      for (const m of ho.목 ?? []) lines.push("    " + m.내용);
    }
  }
  return lines.join("\n");
}

// 내용 첫 줄이 조 제목 줄과 같으면 뺀다 (예: "제48조(임금대장 및 임금명세서)")
function stripHeadLine(text: string, head: string) {
  const lines = text.split("\n");
  const first = lines[0].trim();
  if (first && (first === head.trim() || head.includes(first) || /^제\d+조(의\d+)?\([^)]*\)$/.test(first))) lines.shift();
  return lines.join("\n").trim();
}
