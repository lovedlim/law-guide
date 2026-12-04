"use client";

import { useState } from "react";
import { formatDate } from "@/lib/client";
import { useLaw } from "@/lib/useLaw";
import { Loaded, Tabs, Collapsible, SourceLink, VersionLine, DataView, Pre, ShareButton } from "@/components/ui";
import { ArticleView, type ArticleRef } from "@/components/ArticleView";
import { VersionCompare } from "@/components/VersionCompare";

export type LawTab = "info" | "toc" | "find" | "tree" | "forms" | "history" | "deleg";

const TABS: { key: LawTab; label: string }[] = [
  { key: "info", label: "기본정보" },
  { key: "toc", label: "목차" },
  { key: "find", label: "법 안에서 찾기" },
  { key: "tree", label: "체계도" },
  { key: "forms", label: "별표·서식" },
  { key: "history", label: "개정 비교" },
  { key: "deleg", label: "조례 위임" },
];

export function isLawTab(v: string | null | undefined): v is LawTab {
  return !!v && TABS.some((t) => t.key === v);
}

export function LawDetail({
  name,
  tab,
  onTab,
}: {
  name: string;
  tab: LawTab;
  onTab: (t: LawTab) => void;
}) {
  const lawKey = { law_name: name };
  return (
    <section className="panel" aria-label={`${name} 상세`}>
      <div className="panel-head">
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>법령</p>
          <h2 className="article-title" style={{ marginBottom: 14 }}>{name}</h2>
        </div>
        <ShareButton />
      </div>
      <Tabs<LawTab> label="법령 정보" value={tab} onChange={onTab} tabs={TABS} />
      <div className="tab-body">
        {tab === "info" && <LawInfo lawKey={lawKey} />}
        {tab === "toc" && <Toc lawKey={lawKey} lawName={name} />}
        {tab === "find" && <FindInLaw lawKey={lawKey} lawName={name} />}
        {tab === "tree" && <Hierarchy lawKey={lawKey} />}
        {tab === "forms" && <Forms lawKey={lawKey} />}
        {tab === "history" && <VersionCompare lawKey={lawKey} />}
        {tab === "deleg" && <Delegated lawKey={lawKey} />}
      </div>
    </section>
  );
}

// ---------- 기본정보 ----------
type LawInfoResult = {
  법령명: string;
  약칭?: string;
  법종구분?: string;
  소관부처?: string;
  전화번호?: string;
  담당부서?: { 부서명: string; 연락처?: string; 업무?: string }[];
  현행_시행본?: { 시행일자?: string; 공포일자?: string; 제개정구분?: string };
  시행예정?: { 시행일자?: string; 공포일자?: string; 제개정구분?: string }[];
  제개정이유?: { 공포일자?: string; 제개정구분?: string; 내용?: string };
  출처?: string;
};

type UpcomingResult = { 결과?: string; 시행예정?: unknown[]; [k: string]: unknown };

function LawInfo({ lawKey }: { lawKey: Record<string, unknown> }) {
  const info = useLaw<LawInfoResult>("get_law_info", lawKey);
  const upcoming = useLaw<UpcomingResult>("get_upcoming_changes", lawKey);
  return (
    <Loaded state={info}>
      {(r) => (
        <>
          <dl className="facts">
            {r.약칭 && (
              <div className="fact">
                <dt>약칭</dt>
                <dd>{r.약칭}</dd>
              </div>
            )}
            <div className="fact">
              <dt>종류</dt>
              <dd>{r.법종구분}</dd>
            </div>
            <div className="fact">
              <dt>소관부처</dt>
              <dd>
                {r.소관부처} {r.전화번호 && <span className="muted">· {r.전화번호}</span>}
              </dd>
            </div>
            <div className="fact">
              <dt>현행</dt>
              <dd>
                <VersionLine v={r.현행_시행본} />
              </dd>
            </div>
          </dl>

          {r.담당부서 && r.담당부서.length > 0 && (
            <section className="sub-sec">
              <h3>업무별 담당 부서</h3>
              <div className="dept-grid">
                {r.담당부서.map((d, i) => (
                  <div key={i} className="def">
                    <strong>{d.부서명}</strong>
                    {d.연락처 && <span className="src">{d.연락처}</span>}
                    {d.업무 && <span className="src">{d.업무}</span>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="sub-sec">
            <h3>곧 바뀌는 내용</h3>
            <Loaded state={upcoming} height={80}>
              {(u) =>
                u.시행예정 && u.시행예정.length > 0 ? (
                  <DataView data={{ 시행예정: u.시행예정, ...pick(u, ["대상", "변경조문", "바뀌는_조문", "변경"]) }} />
                ) : (
                  <p className="muted" style={{ margin: 0 }}>
                    공포됐지만 아직 시행되지 않은 개정은 없어요.
                  </p>
                )
              }
            </Loaded>
          </section>

          {r.제개정이유?.내용 && (
            <section className="sub-sec">
              <h3>
                제·개정 이유 <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>
                  ({formatDate(r.제개정이유.공포일자)} {r.제개정이유.제개정구분})
                </span>
              </h3>
              <Collapsible text={r.제개정이유.내용} lines={10} />
            </section>
          )}
          <SourceLink href={r.출처} />
        </>
      )}
    </Loaded>
  );
}

function pick(o: Record<string, unknown>, keys: string[]) {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

// ---------- 목차 ----------
type ArticleListResult = { 조문수?: number; offset?: number; 조문목록?: { 조문: string; 제목: string }[] };

function parseArticleNo(s: string): { no: number; branch?: string } | null {
  const m = s.match(/제(\d+)조(?:의(\d+))?/);
  return m ? { no: Number(m[1]), branch: m[2] } : null;
}

function Toc({ lawKey, lawName }: { lawKey: Record<string, unknown>; lawName: string }) {
  const [offset, setOffset] = useState(0);
  const structure = useLaw<{ 구조?: string[] }>("get_structure", lawKey);
  const list = useLaw<ArticleListResult>("get_article_list", { ...lawKey, offset, limit: 100 });
  const [sel, setSel] = useState<ArticleRef | null>(null);

  return (
    <div className="split tight">
      <div className="left">
        <Loaded state={structure} height={60}>
          {(s) =>
            s.구조 && s.구조.length > 0 ? (
              <details className="structure">
                <summary>편·장·절 구조 ({s.구조.length})</summary>
                <ul className="plain-list">
                  {s.구조.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </details>
            ) : null
          }
        </Loaded>
        <Loaded state={list}>
          {(r) => {
            const total = r.조문수 ?? 0;
            return (
              <>
                <p className="muted" style={{ fontSize: 13, margin: "10px 0" }}>
                  조문 {total.toLocaleString("ko-KR")}개 중 {offset + 1}–{Math.min(offset + 100, total)}
                </p>
                <ArticleButtons items={r.조문목록 ?? []} lawName={lawName} sel={sel} onSel={setSel} />
                <div className="actions">
                  <button type="button" className="btn-ghost" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 100))}>
                    이전 100개
                  </button>
                  <button type="button" className="btn-ghost" disabled={offset + 100 >= total} onClick={() => setOffset((o) => o + 100)}>
                    다음 100개
                  </button>
                </div>
              </>
            );
          }}
        </Loaded>
      </div>
      <div className="right">
        {sel ? <ArticleView key={JSON.stringify(sel)} target={sel} /> : <div className="placeholder">조문을 고르면 원문이 여기에 나와요.</div>}
      </div>
    </div>
  );
}

function ArticleButtons({
  items,
  lawName,
  sel,
  onSel,
}: {
  items: { 조문: string; 제목: string }[];
  lawName: string;
  sel: ArticleRef | null;
  onSel: (r: ArticleRef) => void;
}) {
  return (
    <div className="toc-list">
      {items.map((it) => {
        const p = parseArticleNo(it.조문);
        const active = !!p && sel?.no === p.no && (sel.branch ?? "") === (p.branch ?? "");
        return (
          <button
            key={it.조문}
            type="button"
            className="toc-item"
            aria-pressed={active}
            disabled={!p}
            onClick={() => {
              if (!p) return;
              onSel({ lawName, no: p.no, branch: p.branch });
              if (window.matchMedia("(max-width: 900px)").matches)
                setTimeout(() => document.querySelector(".split.tight .right")?.scrollIntoView({ behavior: "smooth" }), 50);
            }}
          >
            <span className="toc-no">{it.조문}</span>
            <span>{it.제목}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- 법 안에서 찾기 ----------
function FindInLaw({ lawKey, lawName }: { lawKey: Record<string, unknown>; lawName: string }) {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [titleOnly, setTitleOnly] = useState(false);
  const state = useLaw<{ count?: number; 결과?: { 조문: string; 제목: string }[] }>(
    "search_articles_in_law",
    asked ? { ...lawKey, query: asked, title_only: titleOnly, limit: 50 } : null,
  );
  const [sel, setSel] = useState<ArticleRef | null>(null);
  return (
    <>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(q.trim());
        }}
      >
        <label htmlFor="in-law">이 법에서 찾을 말</label>
        <input id="in-law" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 해고" required maxLength={40} />
        <label className="check">
          <input type="checkbox" checked={titleOnly} onChange={(e) => setTitleOnly(e.target.checked)} /> 조문 제목만
        </label>
        <button type="submit" className="btn-ghost btn-outline">
          찾기
        </button>
      </form>
      <p className="muted" style={{ fontSize: 13 }}>띄어쓰기까지 그대로 찾아요. 여러 단어면 한 단어씩 찾아 보세요.</p>
      <div className="split tight">
        <div className="left">
          <Loaded state={state}>
            {(r) =>
              (r.결과 ?? []).length === 0 ? (
                <p className="notice">「{asked}」가 들어간 조문을 찾지 못했어요.</p>
              ) : (
                <ArticleButtons items={r.결과 ?? []} lawName={lawName} sel={sel} onSel={setSel} />
              )
            }
          </Loaded>
        </div>
        <div className="right">{sel && <ArticleView key={JSON.stringify(sel)} target={sel} />}</div>
      </div>
    </>
  );
}

// ---------- 체계도 ----------
type Node = {
  법령: string;
  종류?: string;
  시행일자?: string;
  행정규칙?: string[];
  자치법규?: { 조례?: number; 제목별?: string[]; 제목_종류?: number; 목록?: unknown[]; [k: string]: unknown };
  하위법령?: Node[];
};

function Hierarchy({ lawKey }: { lawKey: Record<string, unknown> }) {
  const [region, setRegion] = useState("");
  const [asked, setAsked] = useState("");
  const args = asked ? { ...lawKey, region: asked } : lawKey;
  const state = useLaw<{ 체계?: Node; 자치법규_고유_건수?: number; [k: string]: unknown }>("get_law_hierarchy", args);
  return (
    <>
      <p className="sub-lede">법률을 뿌리로 시행령·시행규칙, 그리고 단계마다 연결된 고시·훈령과 조례를 보여 줘요.</p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(region.trim());
        }}
      >
        <label htmlFor="tree-region">지자체로 좁히기 (선택)</label>
        <input id="tree-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예: 광진구, 수원시" maxLength={30} />
        <button type="submit" className="btn-ghost btn-outline">
          보기
        </button>
      </form>
      <div style={{ marginTop: 14 }}>
        <Loaded state={state} height={240}>
          {(r) => (r.체계 ? <TreeNode node={r.체계} level={0} /> : <DataView data={r} />)}
        </Loaded>
      </div>
    </>
  );
}

function TreeNode({ node, level }: { node: Node; level: number }) {
  const ord = node.자치법규;
  return (
    <div className="tree-node" style={{ marginLeft: level ? 18 : 0 }}>
      <div className="tree-card">
        <div>
          <span className="badge ok" style={{ marginRight: 8 }}>{node.종류}</span>
          <strong>{node.법령}</strong>
          {node.시행일자 && <span className="muted" style={{ fontSize: 13 }}> · 시행 {formatDate(node.시행일자)}</span>}
        </div>
        {node.행정규칙 && node.행정규칙.length > 0 && (
          <div className="tree-sub">
            <span className="muted">행정규칙</span>
            <div className="tag-list">
              {node.행정규칙.map((x) => (
                <span key={x} className="tag">
                  {x}
                </span>
              ))}
            </div>
          </div>
        )}
        {ord && (ord.조례 || ord.목록) && (
          <div className="tree-sub">
            <span className="muted">
              자치법규 {ord.조례 ? `${ord.조례.toLocaleString("ko-KR")}건` : ""}
              {ord.제목_종류 ? ` · 제목 ${ord.제목_종류}종` : ""}
            </span>
            {ord.제목별 && (
              <div className="tag-list">
                {ord.제목별.map((x) => (
                  <span key={x} className="tag">
                    {x}
                  </span>
                ))}
              </div>
            )}
            {ord.목록 && <DataView data={ord.목록} />}
          </div>
        )}
      </div>
      {(node.하위법령 ?? []).map((c) => (
        <TreeNode key={c.법령} node={c} level={level + 1} />
      ))}
    </div>
  );
}

// ---------- 별표·서식 ----------
type FormList = { 법령명?: string; count?: number; 별표목록?: { 별표: string; 제목: string }[]; 서식목록?: { 서식?: string; 별표?: string; 제목: string }[]; 출처?: string };
type FormBody = { 별표?: { 별표: string; 제목: string; 구분?: string; 원문PDF?: string; 별표주소?: string; 본문?: string; 전체줄수?: number; 실린줄수?: number }[] };

function Forms({ lawKey }: { lawKey: Record<string, unknown> }) {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const list = useLaw<FormList>("get_attached_form", asked ? { ...lawKey, query: asked } : lawKey);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <p className="sub-lede">
        과태료 부과기준, 설치기준 같은 숫자는 대개 시행령·시행규칙의 별표에 있어요. 법률에 별표가 없으면 「○○법 시행령」을 찾아보세요.
      </p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(q.trim());
        }}
      >
        <label htmlFor="form-q">제목으로 거르기</label>
        <input id="form-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 과태료" maxLength={30} />
        <button type="submit" className="btn-ghost btn-outline">
          거르기
        </button>
      </form>
      <div style={{ marginTop: 14 }}>
        <Loaded state={list}>
          {(r) => {
            const items = [...(r.별표목록 ?? []), ...(r.서식목록 ?? [])].map((x) => ({
              label: (x as { 별표?: string; 서식?: string }).별표 ?? (x as { 서식?: string }).서식 ?? "",
              제목: x.제목,
            }));
            if (items.length === 0) return <p className="notice">별표·서식이 없어요.</p>;
            return (
              <div className="hits">
                {items.map((it) => (
                  <div key={it.label + it.제목}>
                    <button type="button" className="hit" aria-expanded={open === it.label} onClick={() => setOpen(open === it.label ? null : it.label)}>
                      <span className="law">{it.label}</span>
                      <span className="title" style={{ fontSize: 15 }}>{it.제목}</span>
                    </button>
                    {open === it.label && <FormDetail lawKey={lawKey} label={it.label} title={it.제목} />}
                  </div>
                ))}
              </div>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}

function FormDetail({ lawKey, label, title }: { lawKey: Record<string, unknown>; label: string; title: string }) {
  const no = label.replace(/^(별표|서식|별지)\s*(제)?/, "").replace(/호.*$/, "").trim();
  const isForm = /서식|별지/.test(label);
  const state = useLaw<FormBody>("get_attached_form", isForm ? { ...lawKey, query: title } : { ...lawKey, no });
  return (
    <div style={{ marginTop: 8 }}>
      <Loaded state={state} height={200}>
        {(r) => {
          const b = r.별표?.[0];
          if (!b) return <DataView data={r} />;
          return (
            <div className="panel inner">
              <div className="actions" style={{ marginTop: 0, marginBottom: 10 }}>
                {b.원문PDF && (
                  <a className="btn-ghost btn-outline" href={b.원문PDF} target="_blank" rel="noreferrer">
                    원본 PDF
                  </a>
                )}
                {b.별표주소 && (
                  <a className="btn-ghost" href={b.별표주소} target="_blank" rel="noreferrer">
                    국가법령정보센터에서 보기
                  </a>
                )}
              </div>
              {b.본문 ? (
                <>
                  <div className="table-box">
                    <Pre text={b.본문} mono />
                  </div>
                  {b.전체줄수 && b.실린줄수 && b.실린줄수 < b.전체줄수 && (
                    <p className="muted" style={{ fontSize: 13 }}>
                      {b.전체줄수}줄 중 {b.실린줄수}줄만 실렸어요. 전체는 원본 PDF로 보세요.
                    </p>
                  )}
                </>
              ) : (
                <p className="muted">본문이 표·서식 이미지라 글로 옮기지 못했어요. 원본 PDF로 보세요.</p>
              )}
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

// ---------- 조례 위임 ----------
type DelegResult = {
  결과?: string;
  조례_위임_조_수?: number;
  조례_고유_건수?: number;
  조례_위임_조?: { 조: string; 조례_수?: number; 위임_문구?: string[]; 조례?: unknown[]; [k: string]: unknown }[];
  [k: string]: unknown;
};

function Delegated({ lawKey }: { lawKey: Record<string, unknown> }) {
  const [region, setRegion] = useState("");
  const [asked, setAsked] = useState("");
  const state = useLaw<DelegResult>("get_delegated_ordinances", asked ? { ...lawKey, region: asked } : lawKey);
  return (
    <>
      <p className="sub-lede">이 법이 「…조례로 정한다」고 지자체에 맡긴 조문과, 그 위임을 받아 만든 조례 수예요.</p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          setAsked(region.trim());
        }}
      >
        <label htmlFor="deleg-region">지자체로 좁히기 (선택)</label>
        <input id="deleg-region" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예: 광진구" maxLength={30} />
        <button type="submit" className="btn-ghost btn-outline">
          보기
        </button>
      </form>
      <div style={{ marginTop: 14 }}>
        <Loaded state={state} height={240}>
          {(r) => {
            const rows = r.조례_위임_조 ?? [];
            if (rows.length === 0) return <p className="notice">{r.결과 ?? "조례에 위임한 조문이 없어요."}</p>;
            return (
              <>
                <p className="muted" style={{ fontSize: 13 }}>
                  조례에 위임한 조 {r.조례_위임_조_수 ?? rows.length}개
                  {r.조례_고유_건수 !== undefined && ` · 연결된 조례 ${r.조례_고유_건수.toLocaleString("ko-KR")}건`}
                </p>
                <div className="hits">
                  {rows.map((row) => {
                    const { 조, 조례_수, 위임_문구, ...rest } = row;
                    return (
                      <div key={조} className="def">
                        <strong>{조}</strong>
                        {조례_수 !== undefined && <span className="muted"> · 조례 {조례_수}건</span>}
                        {(위임_문구 ?? []).map((t, i) => (
                          <blockquote key={i} className="quote">
                            {t}
                          </blockquote>
                        ))}
                        {Object.keys(rest).length > 0 && <DataView data={rest} />}
                      </div>
                    );
                  })}
                </div>
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
