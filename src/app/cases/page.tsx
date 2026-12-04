"use client";

import { useEffect, useState } from "react";
import { readParams, writeParams, useRecent } from "@/lib/useLaw";
import { formatDate } from "@/lib/client";
import { DateQuick, RecentChips, ShareButton } from "@/components/ui";
import { PagedPrecedents, PrecedentDetail } from "@/components/Precedents";

type Mode = "title" | "full" | "law" | "case";

const MODES: { key: Mode; label: string; placeholder: string }[] = [
  { key: "full", label: "판결문 본문", placeholder: "예: 직장 내 괴롭힘" },
  { key: "title", label: "사건명", placeholder: "예: 해고무효확인" },
  { key: "law", label: "참조 법령", placeholder: "예: 민법 제750조" },
  { key: "case", label: "사건번호", placeholder: "예: 2018다248909" },
];

const COURTS = [
  { value: "", label: "모든 법원" },
  { value: "대법원", label: "대법원" },
  { value: "서울고등법원", label: "서울고등법원" },
  { value: "서울중앙지방법원", label: "서울중앙지법" },
  { value: "서울행정법원", label: "서울행정법원" },
  { value: "특허법원", label: "특허법원" },
];

type Query = { mode: Mode; q: string; court: string; from: string; to: string };

export default function CasesPage() {
  const [mode, setMode] = useState<Mode>("full");
  const [q, setQ] = useState("");
  const [court, setCourt] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [asked, setAsked] = useState<Query | null>(null);
  const [recent, addRecent, clearRecent] = useRecent("cases");

  useEffect(() => {
    const p = readParams();
    const query = p.get("q");
    if (!query) return;
    const m = p.get("mode") as Mode | null;
    queueMicrotask(() => {
      const mm = m && MODES.some((x) => x.key === m) ? m : "full";
      const next = { mode: mm, q: query, court: p.get("court") ?? "", from: p.get("from") ?? "", to: p.get("to") ?? "" };
      setQ(query);
      setMode(mm);
      setCourt(next.court);
      setFrom(next.from);
      setTo(next.to);
      setAsked(next);
    });
  }, []);

  function run(next: Query) {
    if (!next.q.trim()) return;
    const clean = { ...next, q: next.q.trim() };
    setAsked(clean);
    addRecent(clean.q);
    writeParams({
      q: clean.q,
      mode: clean.mode,
      court: clean.court || undefined,
      from: clean.from || undefined,
      to: clean.to || undefined,
    });
  }

  // 필터를 바꾸면 이미 검색한 상태에서는 바로 다시 찾는다.
  function refilter(patch: Partial<Query>) {
    if (patch.court !== undefined) setCourt(patch.court);
    if (patch.from !== undefined) setFrom(patch.from);
    if (patch.to !== undefined) setTo(patch.to);
    if (asked) run({ ...asked, ...patch });
  }

  let args: Record<string, unknown> | null = null;
  if (asked && asked.mode !== "case") {
    args = {};
    if (asked.mode === "law") args.ref_law = asked.q;
    else {
      args.query = asked.q;
      if (asked.mode === "full") args.full_text = true;
    }
    if (asked.court) args.court = asked.court;
    if (asked.from) args.date_from = asked.from;
    if (asked.to) args.date_to = asked.to;
  }
  const current = MODES.find((m) => m.key === mode)!;

  return (
    <main className="page">
      <p className="eyebrow">판례</p>
      <h1 className="display">비슷한 사건, 법원은 어떻게 판단했을까요?</h1>
      <p className="lede">판결문 본문·사건명·참조 법령·사건번호로 판례를 찾고, 판시사항과 판결요지, 전문까지 읽어요.</p>
      <div className="chips" role="radiogroup" aria-label="검색 기준" style={{ marginTop: 0, marginBottom: 12 }}>
        {MODES.map((m) => (
          <button key={m.key} type="button" role="radio" aria-checked={mode === m.key} className="chip" onClick={() => setMode(m.key)}>
            {m.label}
          </button>
        ))}
      </div>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          run({ mode, q, court, from, to });
        }}
      >
        <label htmlFor="case-q" className="sr-only">
          {current.label}
        </label>
        <input id="case-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={current.placeholder} maxLength={80} autoComplete="off" />
        <button className="btn" type="submit" disabled={!q.trim()}>
          판례 찾기
        </button>
      </form>
      <RecentChips
        items={recent}
        onClear={clearRecent}
        onPick={(v) => {
          setQ(v);
          run({ mode, q: v, court, from, to });
        }}
      />

      {mode !== "case" && (
        <div className="filter-row">
          <DateQuick
            id="case-from"
            label="선고일 기간"
            value={from}
            allowEmpty
            emptyLabel="전체 기간"
            suffix="부터"
            onChange={(v) => refilter({ from: v, to: v ? to : "" })}
            presets={[
              { label: "최근 1년", years: 1 },
              { label: "최근 3년", years: 3 },
              { label: "최근 5년", years: 5 },
              { label: "최근 10년", years: 10 },
            ]}
          />
          {from && (
            <DateQuick
              id="case-to"
              label="끝 날짜"
              value={to}
              allowEmpty
              emptyLabel="오늘까지"
              suffix="까지"
              onChange={(v) => refilter({ to: v })}
              presets={[{ label: "1년 전까지", years: 1 }]}
            />
          )}
          <fieldset className="date-quick">
            <legend>법원</legend>
            <div className="date-chips" role="radiogroup" aria-label="법원">
              {COURTS.map((c) => (
                <button key={c.value} type="button" role="radio" aria-checked={court === c.value} className="chip" onClick={() => refilter({ court: c.value })}>
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
      {mode === "full" && (
        <p className="muted" style={{ fontSize: 13 }}>본문 검색은 판결문에 그 말이 그대로 있어야 걸려요. 결과가 적으면 같은 뜻의 다른 말로도 찾아보세요.</p>
      )}

      {asked && (
        <section style={{ marginTop: 24, maxWidth: 900 }} aria-live="polite">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>
              「{asked.q}」 {MODES.find((m) => m.key === asked.mode)?.label}
              {asked.mode !== "case" && (
                <span className="muted" style={{ fontWeight: 400 }}>
                  {" "}
                  · {asked.court || "모든 법원"}
                  {asked.from ? ` · ${formatDate(asked.from)} ~ ${asked.to ? formatDate(asked.to) : "오늘"}` : " · 전체 기간"}
                </span>
              )}
            </h2>
            <ShareButton />
          </div>
          {asked.mode === "case" ? <PrecedentDetail key={asked.q} caseNo={asked.q} /> : <PagedPrecedents key={JSON.stringify(args)} args={args!} />}
        </section>
      )}
    </main>
  );
}
