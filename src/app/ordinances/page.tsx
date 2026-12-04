"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/client";
import { readParams, useLaw, writeParams, useRecent } from "@/lib/useLaw";
import { Loaded, Tabs, DataView, Collapsible, SourceLink, RecentChips, ShareButton } from "@/components/ui";

type OrdHit = {
  자치법규명: string;
  지자체?: string;
  종류?: string;
  시행일자?: string;
  공포일자?: string;
  제개정구분?: string;
  자치법규일련번호: string;
  분야?: string;
};
type OrdSearch = { 전체건수?: number; 자치법규?: OrdHit[] };

type Tab = "text" | "check" | "compare";

export default function OrdinancesPage() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [body, setBody] = useState(false);
  const [sort, setSort] = useState("");
  const [asked, setAsked] = useState<{ q: string; kind: string; body: boolean; sort: string } | null>(null);
  const [recent, addRecent, clearRecent] = useRecent("ordinances");
  const [sel, setSel] = useState<{ mst: string; name: string } | null>(null);
  const [tab, setTab] = useState<Tab>("text");

  useEffect(() => {
    const p = readParams();
    const query = p.get("q");
    const mst = p.get("mst");
    queueMicrotask(() => {
      if (query) {
        setQ(query);
        setSort(p.get("sort") ?? "");
        setAsked({ q: query, kind: p.get("kind") ?? "", body: p.get("body") === "1", sort: p.get("sort") ?? "" });
      }
      if (mst) setSel({ mst, name: p.get("name") ?? "" });
    });
  }, []);

  const args: Record<string, unknown> | null = asked ? { query: asked.q, body_search: asked.body } : null;
  if (args && asked?.kind) args.kind = asked.kind;
  if (args && asked?.sort) args.sort = asked.sort;

  function run(next: { q: string; kind: string; body: boolean; sort: string }) {
    if (!next.q.trim()) return;
    const clean = { ...next, q: next.q.trim() };
    setAsked(clean);
    addRecent(clean.q);
    writeParams({ q: clean.q, kind: clean.kind || undefined, body: clean.body ? "1" : undefined, sort: clean.sort || undefined });
  }

  function choose(h: OrdHit) {
    setSel({ mst: h.자치법규일련번호, name: h.자치법규명 });
    setTab("text");
    writeParams({
      q: asked?.q,
      kind: asked?.kind || undefined,
      body: asked?.body ? "1" : undefined,
      sort: asked?.sort || undefined,
      mst: h.자치법규일련번호,
      name: h.자치법규명,
    });
    setTimeout(() => document.getElementById("ord-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <main className="page">
      <p className="eyebrow">자치법규 (조례·규칙)</p>
      <h1 className="display">우리 동네 조례, 상위법과 맞을까요?</h1>
      <p className="lede">
        시·군·구 조례를 찾아 읽고, 근거가 된 법령이 그 뒤에 바뀌었는지(정비 검토), 조례 조문이 근거 법령의 어느 조와 짝인지 대조해요.
      </p>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          run({ q, kind, body, sort });
        }}
      >
        <label htmlFor="ord-q" className="sr-only">
          조례 검색어
        </label>
        <input id="ord-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="지자체 이름을 함께: 광진구 주차장" maxLength={60} autoComplete="off" />
        <label htmlFor="ord-kind" className="sr-only">
          종류
        </label>
        <select id="ord-kind" className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">조례·규칙</option>
          <option value="조례">조례만</option>
          <option value="규칙">규칙만</option>
        </select>
        <button className="btn" type="submit" disabled={!q.trim()}>
          찾기
        </button>
      </form>
      <div className="chips">
        <label className="check">
          <input
            type="checkbox"
            checked={body}
            onChange={(e) => {
              setBody(e.target.checked);
              if (asked) run({ ...asked, body: e.target.checked });
            }}
          />{" "}
          이름 대신 본문에서 찾기
        </label>
        <label htmlFor="ord-sort" className="label" style={{ marginLeft: 8 }}>
          정렬
        </label>
        <select
          id="ord-sort"
          className="select boxed"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            if (asked) run({ ...asked, sort: e.target.value });
          }}
        >
          <option value="">기본</option>
          <option value="efdes">최근 시행순</option>
          <option value="ddes">최근 공포순</option>
          <option value="lasc">이름순</option>
        </select>
      </div>
      <RecentChips
        items={recent}
        onClear={clearRecent}
        onPick={(v) => {
          setQ(v);
          run({ q: v, kind, body, sort });
        }}
      />

      {asked && args && (
        <section style={{ marginTop: 28 }} aria-live="polite">
          <PagedOrdinances key={JSON.stringify(args)} args={args} selected={sel?.mst} onChoose={choose} />
        </section>
      )}

      {sel && (
        <section id="ord-detail" className="panel" style={{ marginTop: 32, scrollMarginTop: 16 }} aria-label="자치법규 상세">
          <div className="panel-head">
            <div>
              <p className="eyebrow" style={{ marginBottom: 4 }}>자치법규</p>
              <h2 className="article-title" style={{ marginBottom: 14 }}>{sel.name || "선택한 조례"}</h2>
            </div>
            <ShareButton />
          </div>
          <Tabs<Tab>
            label="자치법규 정보"
            value={tab}
            onChange={setTab}
            tabs={[
              { key: "text", label: "본문" },
              { key: "check", label: "상위법 개정 점검" },
              { key: "compare", label: "근거 법령 대조" },
            ]}
          />
          <div className="tab-body" key={sel.mst}>
            {tab === "text" && <OrdinanceText mst={sel.mst} />}
            {tab === "check" && <OrdinanceCheck mst={sel.mst} />}
            {tab === "compare" && <OrdinanceCompare mst={sel.mst} />}
          </div>
        </section>
      )}
    </main>
  );
}

type OrdCard = { 이름?: string; 지자체?: string; 종류?: string; 시행일자?: string; 공포일자?: string; 제개정?: string; 담당부서?: string; 전화번호?: string };

function OrdCardView({ c }: { c?: OrdCard }) {
  if (!c) return null;
  return (
    <dl className="facts">
      <div className="fact">
        <dt>지자체</dt>
        <dd>
          {c.지자체} · {c.종류}
        </dd>
      </div>
      <div className="fact">
        <dt>시행</dt>
        <dd>
          {formatDate(c.시행일자)} {c.제개정 && `· ${c.제개정}`}
        </dd>
      </div>
      {c.담당부서 && (
        <div className="fact">
          <dt>담당</dt>
          <dd>
            {c.담당부서} {c.전화번호 && <span className="muted">· {c.전화번호}</span>}
          </dd>
        </div>
      )}
    </dl>
  );
}

type OrdText = {
  자치법규?: OrdCard;
  조문?: { 조: string; 제목?: string; 내용: string }[];
  별표?: unknown;
  부칙?: unknown;
  출처?: string;
  [k: string]: unknown;
};

function OrdinanceText({ mst }: { mst: string }) {
  const state = useLaw<OrdText>("get_ordinance", { mst });
  return (
    <Loaded state={state} height={300}>
      {(r) => {
        const { 자치법규, 조문, 출처, 조례_선택: _skip, ...rest } = r;
        void _skip;
        return (
          <>
            <OrdCardView c={자치법규} />
            <div className="law-text" style={{ marginTop: 18 }}>
              {(조문 ?? []).map((a) => (
                <section key={a.조} className="ord-article">
                  <h3>
                    {a.조}
                    {a.제목 ? ` (${a.제목})` : ""}
                  </h3>
                  <Collapsible text={a.내용} lines={14} />
                </section>
              ))}
            </div>
            {Object.keys(rest).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <DataView data={rest} />
              </div>
            )}
            <SourceLink href={출처} />
          </>
        );
      }}
    </Loaded>
  );
}

type CheckResult = {
  판정?: string;
  판정_설명?: string;
  자치법규?: OrdCard;
  근거법?: { 법령: string; 판정?: string; 사유?: string; 현행_시행본?: { 시행일자?: string }; 출처?: string }[];
  조별_대조?: {
    결과?: string;
    걸린_쌍?: { 조례_조: string; 조례_기준일?: string; 조례_문구?: string; 근거법: string; 근거법_조: string; 상태?: string; 근거법_지금_문구?: string }[];
  };
  본문_인용법령?: string[];
  출처?: string;
};

function OrdinanceCheck({ mst }: { mst: string }) {
  const [refs, setRefs] = useState(false);
  const state = useLaw<CheckResult>("check_ordinance_updates", { mst, include_references: refs });
  return (
    <>
      <p className="sub-lede">
        조례 제1조가 근거로 든 법령이 조례 시행 뒤에 개정·삭제됐는지 날짜로 기계적으로 대조해요. ‘정비 검토’는 손봐야 한다는 판단이 아니라 확인해 볼 곳이라는 뜻이에요.
      </p>
      <label className="check" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={refs} onChange={(e) => setRefs(e.target.checked)} /> 본문의 다른 조가 인용한 법령까지 대조 (느려요)
      </label>
      <Loaded state={state} height={260}>
        {(r) => {
          const pairs = r.조별_대조?.걸린_쌍 ?? [];
          const tone = r.판정 === "정비 검토" ? "warn" : "ok";
          return (
            <>
              <div className={`verdict ${tone}`}>
                <span className={`badge ${tone}`}>{r.판정}</span>
                <p>{r.판정_설명}</p>
              </div>
              <section className="sub-sec">
                <h3>근거 법령별</h3>
                <div className="hits">
                  {(r.근거법 ?? []).map((b) => (
                    <div key={b.법령} className="def">
                      <strong>{b.법령}</strong> <span className={`badge ${b.판정 === "정비 검토" ? "warn" : "ok"}`}>{b.판정}</span>
                      {b.사유 && <p style={{ margin: "6px 0 0" }}>{b.사유}</p>}
                    </div>
                  ))}
                </div>
              </section>
              {pairs.length > 0 && (
                <section className="sub-sec">
                  <h3>조례 조문 ↔ 바뀐 근거 법령 조문 ({pairs.length}쌍)</h3>
                  <div className="hits">
                    {pairs.map((p, i) => (
                      <div key={i} className="change">
                        <div className="head">
                          <strong>
                            조례 {p.조례_조} ↔ {p.근거법} {p.근거법_조}
                          </strong>
                          {p.상태 && <span className={`badge ${p.상태 === "삭제" ? "bad" : "warn"}`}>{p.상태}</span>}
                        </div>
                        <div className="diff-grid">
                          <div>
                            <h4>조례 문구 ({formatDate(p.조례_기준일)} 기준)</h4>
                            <div className="pre">{p.조례_문구}</div>
                          </div>
                          <div>
                            <h4>근거 법령 지금 문구</h4>
                            <div className="pre">{p.근거법_지금_문구}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <SourceLink href={r.출처} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

type CompareOverview = {
  결과?: string;
  근거법?: { 법령: string; 현행_시행일자?: string; 연계_행?: number }[];
  조별_연결?: { 조례_조: string; 제목?: string; 연계_법_조?: string[]; 인용_법_조?: string[] }[];
  별표_연결?: string[];
  연결_없는_조?: string[];
  [k: string]: unknown;
};

function OrdinanceCompare({ mst }: { mst: string }) {
  const [no, setNo] = useState<string | null>(null);
  const overview = useLaw<CompareOverview>("compare_ordinance_with_law", { mst });
  const detail = useLaw<PairResult>("compare_ordinance_with_law", no ? { mst, no } : null);
  return (
    <>
      <p className="sub-lede">
        법제처가 조 단위로 맞춰 둔 연계 자료와 조례 본문의 인용을 바탕으로, 조례 조문마다 짝이 되는 근거 법령 조문을 보여 줘요. 조를 누르면 나란히 놓고 볼 수 있어요.
      </p>
      <div className="split tight">
        <div className="left">
          <Loaded state={overview} height={260}>
            {(r) => (
              <>
                {r.근거법 && (
                  <div className="tag-list" style={{ marginBottom: 12 }}>
                    {r.근거법.map((b) => (
                      <span key={b.법령} className="tag">
                        {b.법령}
                      </span>
                    ))}
                  </div>
                )}
                <div className="toc-list">
                  {(r.조별_연결 ?? []).map((row) => {
                    const n = row.조례_조.match(/제(\d+)조(?:의(\d+))?/);
                    const key = n ? (n[2] ? `${n[1]}의${n[2]}` : n[1]) : null;
                    return (
                      <button key={row.조례_조} type="button" className="toc-item" aria-pressed={no === key} disabled={!key} onClick={() => key && setNo(key)}>
                        <span className="toc-no">{row.조례_조}</span>
                        <span>
                          {row.제목}
                          <span className="muted" style={{ display: "block", fontSize: 12 }}>
                            {[...(row.연계_법_조 ?? []), ...(row.인용_법_조 ?? [])].filter((v, i, a) => a.indexOf(v) === i).join(" · ")}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {r.연결_없는_조 && r.연결_없는_조.length > 0 && (
                  <p className="muted" style={{ fontSize: 13 }}>짝을 찾지 못한 조: {r.연결_없는_조.join(", ")}</p>
                )}
              </>
            )}
          </Loaded>
        </div>
        <div className="right">
          {no ? (
            <Loaded state={detail} height={260}>
              {(d) => <PairView d={d as PairResult} />}
            </Loaded>
          ) : (
            <div className="placeholder">왼쪽에서 조례 조문을 고르세요.</div>
          )}
        </div>
      </div>
    </>
  );
}

type PairResult = {
  결과?: string;
  조례_조?: { 조: string; 제목?: string; 내용: string; 짝지은_법_조?: { 법_조: string; 근거?: string; 인용한_항?: string }[] }[];
  법_조?: { 법_조: string; 제목?: string; 지금_문구?: string; 참고?: string }[];
  조례_전체에_연결된_법_조?: string[];
  출처?: string;
  [k: string]: unknown;
};

function PairView({ d }: { d: PairResult }) {
  const ords = d.조례_조 ?? [];
  const laws = d.법_조 ?? [];
  if (ords.length === 0) return <DataView data={d} />;
  return (
    <div className="hits">
      {ords.map((o) => (
        <section key={o.조} className="change">
          <div className="head">
            <strong>
              조례 {o.조} {o.제목 && `(${o.제목})`}
            </strong>
          </div>
          <div className="diff-grid">
            <div>
              <h4>조례 조문</h4>
              <Collapsible text={o.내용} lines={14} />
            </div>
            <div>
              <h4>짝이 되는 근거 법령 조문 (지금 문구)</h4>
              {(o.짝지은_법_조 ?? []).map((pair) => {
                const law = laws.find((l) => l.법_조 === pair.법_조);
                return (
                  <div key={pair.법_조} className="def" style={{ marginBottom: 8 }}>
                    <strong>{pair.법_조}</strong>
                    {law?.제목 && <span className="muted"> ({law.제목})</span>}
                    <span className="src">
                      {pair.근거}
                      {pair.인용한_항 ? ` · 인용한 항: ${pair.인용한_항}` : ""}
                    </span>
                    {law?.지금_문구 && (
                      <div style={{ marginTop: 6 }}>
                        <Collapsible text={law.지금_문구} lines={10} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}
      {d.조례_전체에_연결된_법_조 && d.조례_전체에_연결된_법_조.length > 0 && (
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>조례 전체에 연결된 법 조: {d.조례_전체에_연결된_법_조.join(", ")}</p>
      )}
      <SourceLink href={d.출처}>조례 원문</SourceLink>
    </div>
  );
}

const ORD_PER_PAGE = 30;

function PagedOrdinances({ args, selected, onChoose }: { args: Record<string, unknown>; selected?: string; onChoose: (h: OrdHit) => void }) {
  const [pages, setPages] = useState(1);
  const first = useLaw<OrdSearch>("search_ordinances", { ...args, display: ORD_PER_PAGE, page: 1 });
  return (
    <Loaded state={first}>
      {(r) => {
        const hits = r.자치법규 ?? [];
        const total = r.전체건수 ?? hits.length;
        if (hits.length === 0) return <p className="notice">찾은 조례가 없어요. 지자체 이름을 함께 넣어 보세요(예: 수원시 주차장).</p>;
        return (
          <>
            <div className="list-head">
              <h2>자치법규 {total.toLocaleString("ko-KR")}건</h2>
              <span>{Math.min(pages * ORD_PER_PAGE, total)}건 표시</span>
            </div>
            <div className="law-grid">
              <OrdRows hits={hits} selected={selected} onChoose={onChoose} />
              {Array.from({ length: pages - 1 }, (_, i) => (
                <OrdPage key={i + 2} args={args} page={i + 2} selected={selected} onChoose={onChoose} />
              ))}
            </div>
            {pages * ORD_PER_PAGE < total && (
              <div className="more-row">
                <button type="button" className="btn-ghost" onClick={() => setPages((n) => n + 1)}>
                  더 보기 ({(total - pages * ORD_PER_PAGE).toLocaleString("ko-KR")}건 남음)
                </button>
              </div>
            )}
          </>
        );
      }}
    </Loaded>
  );
}

function OrdPage({ args, page, selected, onChoose }: { args: Record<string, unknown>; page: number; selected?: string; onChoose: (h: OrdHit) => void }) {
  const state = useLaw<OrdSearch>("search_ordinances", { ...args, display: ORD_PER_PAGE, page });
  return <Loaded state={state} height={90}>{(r) => <OrdRows hits={r.자치법규 ?? []} selected={selected} onChoose={onChoose} />}</Loaded>;
}

function OrdRows({ hits, selected, onChoose }: { hits: OrdHit[]; selected?: string; onChoose: (h: OrdHit) => void }) {
  return (
    <>
      {hits.map((h) => (
        <button key={h.자치법규일련번호} type="button" className="hit" aria-pressed={selected === h.자치법규일련번호} onClick={() => onChoose(h)}>
          <span className="law">
            {h.지자체} · {h.종류} {h.분야 ? `· ${h.분야}` : ""}
          </span>
          <span className="title" style={{ fontSize: 15 }}>{h.자치법규명}</span>
          <span className="excerpt">
            시행 {formatDate(h.시행일자)} {h.제개정구분 ? `· ${h.제개정구분}` : ""}
          </span>
        </button>
      ))}
    </>
  );
}
