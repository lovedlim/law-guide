"use client";

import { useEffect, useState } from "react";
import { law, formatDate, type Article, type PenaltyResult } from "@/lib/client";

export type ArticleRef = {
  lawName: string;
  no: number;
  branch?: string;
  lawId?: string;
  mst?: string;
  efYd?: string;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; article: Article };

export function ArticleView({ target }: { target: ArticleRef }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [penalty, setPenalty] = useState<PenaltyResult | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // 부모가 key로 다시 마운트하므로 상태 초기화가 필요 없다.
    let alive = true;

    const args: Record<string, unknown> = { no: target.no };
    if (target.branch) args.branch = target.branch;
    if (target.mst && target.efYd) {
      args.mst = target.mst;
      args.ef_yd = target.efYd;
    } else if (target.lawId) {
      args.law_id = target.lawId;
    } else {
      args.law_name = target.lawName;
    }

    law<Article>("get_article", args)
      .then((article) => alive && setState({ status: "ok", article }))
      .catch((e: Error) => alive && setState({ status: "error", message: e.message }));

    // 벌칙은 법률에만 있다. 시행령·시행규칙이면 조용히 건너뛴다.
    const duty = target.branch ? `${target.no}의${target.branch}` : String(target.no);
    const pArgs: Record<string, unknown> = { duty };
    if (target.lawId) pArgs.law_id = target.lawId;
    else pArgs.law_name = target.lawName;
    law<PenaltyResult>("get_penalties", pArgs)
      .then((p) => alive && setPenalty(p))
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [target]);

  if (state.status === "loading") {
    return (
      <div className="panel" aria-busy="true">
        <div className="skeleton" style={{ height: 28, width: "40%", marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 160 }} />
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="panel">
        <p className="notice" role="alert">{state.message}</p>
      </div>
    );
  }

  const a = state.article;
  const plain = articleToPlainText(a);
  const penalties = (penalty?.벌칙조문 ?? []).filter((p) => p.원문);

  return (
    <article className="panel" aria-label="조문 원문">
      <div className="meta">
        <span className="law">{a.법령명}</span>
        {a.시행일자 && <span className="date">시행 {formatDate(a.시행일자)}</span>}
      </div>
      <h2 className="article-title">
        {a.조문}
        {a.제목 ? ` (${a.제목})` : ""}
      </h2>
      {a.법령명_주의 && <p className="notice">{a.법령명_주의}</p>}
      <div className="law-text">
        {renderBody(a)}
      </div>
      <div className="actions">
        {a.출처 && (
          <a className="btn-ghost btn-outline" href={a.출처} target="_blank" rel="noreferrer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
            국가법령정보센터 원문
          </a>
        )}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            navigator.clipboard
              .writeText(plain + (a.출처 ? `\n출처: ${a.출처}` : ""))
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
            {a.법령명}의 벌칙·과태료 조문에서 {a.조문}을 위반 대상으로 지목한 부분이에요. 실제 처분은 사안에 따라 달라요.
          </p>
          {penalties.map((p) => (
            <div className="box" key={p.조문}>
              {p.원문.replace(/<[^>]*개정[^>]*>/g, "").trim()}
            </div>
          ))}
        </section>
      )}

      <p className="disclaimer">
        법령 원문을 그대로 보여 드리는 서비스이며 법률 자문이 아닙니다. 막 개정된 내용은 늦게 반영될 수 있으니 중요한 내용은 원문 링크로 확인하세요.
      </p>
    </article>
  );
}

function renderBody(a: Article) {
  const out: React.ReactNode[] = [];
  const hangs = a.항 ?? [];
  // 항이 없거나 항번호가 비어 있으면 본문 자체가 조문 내용이다.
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
