"use client";

import { useState } from "react";
import { formatDate } from "@/lib/client";
import { useLaw } from "@/lib/useLaw";
import { Loaded, Collapsible, SourceLink, Pre } from "@/components/ui";

export type PrecedentHit = {
  prec_id: string;
  사건번호: string;
  사건명: string;
  선고일자?: string;
  법원명?: string;
  사건종류?: string;
  판결유형?: string;
};

export type PrecedentSearch = { 총건수?: string; 결과?: PrecedentHit[] };

type Precedent = {
  prec_id?: string;
  사건명?: string;
  사건번호?: string;
  선고일자?: string;
  법원명?: string;
  사건종류?: string;
  판결유형?: string;
  판시사항?: string;
  판결요지?: string;
  참조조문?: string;
  참조판례?: string;
  출처?: string;
  판례내용?: string;
  판례내용_잘림?: { 전체글자수: number; offset: number; 다음_offset?: number };
};

// 조문 화면용: 이 조문을 참조조문으로 든 판례 목록
export function PrecedentList({ refLaw }: { refLaw: string }) {
  const state = useLaw<PrecedentSearch>("search_precedent", { ref_law: refLaw, display: 20 });
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <p className="sub-lede">판결문의 참조조문에 「{refLaw}」가 적힌 판례예요. 최근 선고 순이 아닐 수 있어요.</p>
      <Loaded state={state}>
        {(r) => (
          <PrecedentHits hits={r.결과 ?? []} total={r.총건수} open={open} onOpen={setOpen} />
        )}
      </Loaded>
    </>
  );
}

export function PrecedentHits({
  hits,
  total,
  open,
  onOpen,
}: {
  hits: PrecedentHit[];
  total?: string;
  open: string | null;
  onOpen: (id: string | null) => void;
}) {
  if (hits.length === 0) return <p className="notice">찾은 판례가 없어요.</p>;
  return (
    <div className="hits">
      {total && <p className="muted" style={{ margin: 0, fontSize: 13 }}>모두 {Number(total).toLocaleString("ko-KR")}건 중 {hits.length}건</p>}
      {hits.map((h) => (
        <div key={h.prec_id}>
          <button type="button" className="hit" aria-expanded={open === h.prec_id} onClick={() => onOpen(open === h.prec_id ? null : h.prec_id)}>
            <span className="law">
              {h.법원명} · {formatDate(h.선고일자)} · {h.사건종류}
            </span>
            <span className="title">{h.사건명}</span>
            <span className="excerpt">
              {h.사건번호} {h.판결유형 ? `· ${h.판결유형}` : ""}
            </span>
          </button>
          {open === h.prec_id && (
            <div style={{ marginTop: 8 }}>
              <PrecedentDetail precId={h.prec_id} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function PrecedentDetail({ precId, caseNo }: { precId?: string; caseNo?: string }) {
  const [offset, setOffset] = useState(0);
  const args: Record<string, unknown> = precId ? { prec_id: precId } : { case_no: caseNo };
  if (offset) args.offset = offset;
  const state = useLaw<Precedent>("get_precedent", args);
  const [earlier, setEarlier] = useState("");

  return (
    <Loaded state={state} height={240}>
      {(p) => {
        const cut = p.판례내용_잘림;
        return (
          <div className="panel inner">
            <div className="meta">
              <span className="law">
                {p.법원명} · {formatDate(p.선고일자)} 선고
              </span>
              <span className="date">
                {p.사건번호} · {p.사건종류} {p.판결유형 ? `· ${p.판결유형}` : ""}
              </span>
            </div>
            <h3 className="case-title">{p.사건명}</h3>
            {p.판시사항 && (
              <section className="case-sec">
                <h4>판시사항</h4>
                <Pre text={clean(p.판시사항)} />
              </section>
            )}
            {p.판결요지 && (
              <section className="case-sec">
                <h4>판결요지</h4>
                <Collapsible text={clean(p.판결요지)} lines={14} />
              </section>
            )}
            {p.참조조문 && (
              <section className="case-sec">
                <h4>참조조문</h4>
                <Pre text={clean(p.참조조문)} />
              </section>
            )}
            {p.참조판례 && (
              <section className="case-sec">
                <h4>참조판례</h4>
                <Pre text={clean(p.참조판례)} />
              </section>
            )}
            {p.판례내용 && (
              <section className="case-sec">
                <h4>판결문 전문</h4>
                <Collapsible text={clean(earlier + p.판례내용)} lines={18} />
                {cut?.다음_offset && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ marginTop: 8 }}
                    onClick={() => {
                      setEarlier((e) => e + (p.판례내용 ?? ""));
                      setOffset(cut.다음_offset!);
                    }}
                  >
                    이어서 불러오기 ({Math.round((cut.다음_offset / cut.전체글자수) * 100)}% 읽음)
                  </button>
                )}
              </section>
            )}
            <SourceLink href={p.출처}>국가법령정보센터 판례 원문</SourceLink>
          </div>
        );
      }}
    </Loaded>
  );
}

function clean(s: string) {
  return s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();
}
