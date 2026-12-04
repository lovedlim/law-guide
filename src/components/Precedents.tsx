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
  return (
    <>
      <p className="sub-lede">판결문의 참조조문에 「{refLaw}」가 적힌 판례예요.</p>
      <PagedPrecedents args={{ ref_law: refLaw }} />
    </>
  );
}

const PER_PAGE = 20;

// 검색 조건 하나에 대해 "더 보기"로 페이지를 이어 붙인다.
export function PagedPrecedents({ args }: { args: Record<string, unknown> }) {
  const [pages, setPages] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const first = useLaw<PrecedentSearch>("search_precedent", { ...args, display: PER_PAGE, page: 1 });
  return (
    <Loaded state={first}>
      {(r) => {
        const total = Number(r.총건수 ?? r.결과?.length ?? 0);
        const hits = r.결과 ?? [];
        if (hits.length === 0) return <p className="notice">조건에 맞는 판례가 없어요. 기간을 넓히거나 다른 말로 찾아보세요.</p>;
        return (
          <div className="hits">
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              모두 {total.toLocaleString("ko-KR")}건 · {Math.min(pages * PER_PAGE, total)}건 표시
            </p>
            <PrecedentRows hits={hits} open={open} onOpen={setOpen} />
            {Array.from({ length: pages - 1 }, (_, i) => (
              <PrecedentPage key={i + 2} args={args} page={i + 2} open={open} onOpen={setOpen} />
            ))}
            {pages * PER_PAGE < total && (
              <div className="more-row">
                <button type="button" className="btn-ghost" onClick={() => setPages((n) => n + 1)}>
                  판례 더 보기 ({(total - pages * PER_PAGE).toLocaleString("ko-KR")}건 남음)
                </button>
              </div>
            )}
          </div>
        );
      }}
    </Loaded>
  );
}

function PrecedentPage({ args, page, open, onOpen }: { args: Record<string, unknown>; page: number; open: string | null; onOpen: (id: string | null) => void }) {
  const state = useLaw<PrecedentSearch>("search_precedent", { ...args, display: PER_PAGE, page });
  return <Loaded state={state} height={120}>{(r) => <PrecedentRows hits={r.결과 ?? []} open={open} onOpen={onOpen} />}</Loaded>;
}

function PrecedentRows({ hits, open, onOpen }: { hits: PrecedentHit[]; open: string | null; onOpen: (id: string | null) => void }) {
  return (
    <>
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
    </>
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
            <div className="actions">
              <SourceLink href={p.출처}>국가법령정보센터 판례 원문</SourceLink>
            </div>
            {p.사건번호 && <CitedBy caseNo={p.사건번호} />}
          </div>
        );
      }}
    </Loaded>
  );
}

function clean(s: string) {
  return s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();
}

// 이 판례를 참조판례로 든 후속 판례
function CitedBy({ caseNo }: { caseNo: string }) {
  const [show, setShow] = useState(false);
  const first = caseNo.split(/[,\s]/)[0];
  return (
    <section className="case-sec">
      <button type="button" className="btn-ghost btn-outline" aria-expanded={show} onClick={() => setShow((v) => !v)}>
        {show ? "후속 판례 접기" : "이 판례를 인용한 후속 판례 보기"}
      </button>
      {show && (
        <div style={{ marginTop: 10 }}>
          <PagedPrecedents args={{ cites: first }} />
        </div>
      )}
    </section>
  );
}
