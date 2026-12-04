"use client";

import { useEffect, useState } from "react";
import { readParams, useLaw, writeParams } from "@/lib/useLaw";
import { Loaded } from "@/components/ui";
import { PrecedentDetail, PrecedentHits, type PrecedentSearch } from "@/components/Precedents";

type Mode = "title" | "full" | "law" | "case";

const MODES: { key: Mode; label: string; placeholder: string }[] = [
  { key: "full", label: "판결문 본문", placeholder: "예: 직장 내 괴롭힘" },
  { key: "title", label: "사건명", placeholder: "예: 해고무효확인" },
  { key: "law", label: "참조 법령", placeholder: "예: 민법 제750조" },
  { key: "case", label: "사건번호", placeholder: "예: 2018다248909" },
];

export default function CasesPage() {
  const [mode, setMode] = useState<Mode>("full");
  const [q, setQ] = useState("");
  const [court, setCourt] = useState("");
  const [asked, setAsked] = useState<{ mode: Mode; q: string; court: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const p = readParams();
    const query = p.get("q");
    const m = p.get("mode") as Mode | null;
    if (!query) return;
    queueMicrotask(() => {
      const mm = m && MODES.some((x) => x.key === m) ? m : "full";
      setQ(query);
      setMode(mm);
      setAsked({ mode: mm, q: query, court: p.get("court") ?? "" });
    });
  }, []);

  let args: Record<string, unknown> | null = null;
  if (asked && asked.mode !== "case") {
    args = { display: 30 };
    if (asked.mode === "law") args.ref_law = asked.q;
    else {
      args.query = asked.q;
      if (asked.mode === "full") args.full_text = true;
    }
    if (asked.court) args.court = asked.court;
  }
  const search = useLaw<PrecedentSearch>("search_precedent", args);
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
          if (!q.trim()) return;
          setOpen(null);
          setAsked({ mode, q: q.trim(), court });
          writeParams({ q: q.trim(), mode, court: court || undefined });
        }}
      >
        <label htmlFor="case-q" className="sr-only">
          {current.label}
        </label>
        <input id="case-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={current.placeholder} maxLength={80} autoComplete="off" />
        {mode !== "case" && (
          <>
            <label htmlFor="court" className="sr-only">
              법원
            </label>
            <select id="court" value={court} onChange={(e) => setCourt(e.target.value)} className="select">
              <option value="">모든 법원</option>
              <option value="대법원">대법원</option>
            </select>
          </>
        )}
        <button className="btn" type="submit" disabled={!q.trim()}>
          판례 찾기
        </button>
      </form>
      {mode === "full" && <p className="muted" style={{ fontSize: 13 }}>본문 검색은 판결문에 그 말이 그대로 있어야 걸려요. 결과가 적으면 같은 뜻의 다른 말로도 찾아보세요.</p>}

      <section style={{ marginTop: 28, maxWidth: 900 }} aria-live="polite">
        {asked?.mode === "case" ? (
          <PrecedentDetail key={asked.q} caseNo={asked.q} />
        ) : (
          <Loaded state={search}>{(r) => <PrecedentHits hits={r.결과 ?? []} total={r.총건수} open={open} onOpen={setOpen} />}</Loaded>
        )}
      </section>
    </main>
  );
}
