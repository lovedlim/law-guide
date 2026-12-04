"use client";

import { useState, type ReactNode } from "react";
import { ago, useToday, type LawState } from "@/lib/useLaw";
import { formatDate } from "@/lib/client";

// 도구 응답 상태에 맞춰 로딩·오류·내용을 그린다.
export function Loaded<T>({
  state,
  children,
  height = 160,
}: {
  state: LawState<T> | null;
  children: (data: T) => ReactNode;
  height?: number;
}) {
  if (!state) return null;
  if (state.status === "loading") return <div className="skeleton" style={{ height }} aria-busy="true" />;
  if (state.status === "error") return <ErrorNotice message={state.message} onRetry={state.retry} />;
  return <>{children(state.data)}</>;
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="notice error-notice" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn-ghost btn-outline" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

export function Tabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { key: K; label: string; hidden?: boolean }[];
  value: K;
  onChange: (k: K) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs
        .filter((t) => !t.hidden)
        .map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={value === t.key}
            className="tab"
            onClick={() => onChange(t.key)}
          >
            {t.label}
          </button>
        ))}
    </div>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === undefined || children === null || children === "") return null;
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function SourceLink({ href, children = "국가법령정보센터 원문" }: { href?: string; children?: ReactNode }) {
  if (!href) return null;
  return (
    <a className="src-link" href={href} target="_blank" rel="noreferrer">
      {children} →
    </a>
  );
}

export function Pre({ text, mono = false }: { text: string; mono?: boolean }) {
  return <div className={mono ? "pre mono" : "pre"}>{text}</div>;
}

// 긴 본문을 접어 두었다가 펼친다.
export function Collapsible({ text, lines = 12, mono = false }: { text: string; lines?: number; mono?: boolean }) {
  const [open, setOpen] = useState(false);
  const all = text.split("\n");
  const long = all.length > lines || text.length > lines * 90;
  if (!long) return <Pre text={text} mono={mono} />;
  return (
    <div>
      <Pre text={open ? text : all.slice(0, lines).join("\n").slice(0, lines * 90) + " …"} mono={mono} />
      <button type="button" className="btn-ghost" style={{ marginTop: 8 }} onClick={() => setOpen((v) => !v)}>
        {open ? "접기" : "전체 보기"}
      </button>
    </div>
  );
}

// ---------- 어떤 응답이든 읽기 좋게 그리는 범용 뷰 ----------

// AI에게 주는 지시문이나 내부 식별자처럼 사람에게 의미 없는 키
const HIDDEN = new Set([
  "안내", "검토", "판정방식", "대조방식", "비교방식", "검색방식", "mst", "MST", "ef_yd", "법령ID", "law_id", "prec_id",
  "자치법규일련번호", "offset", "page", "query", "terms", "공포번호", "데이터출처", "법률_목록_기준",
]);

const DATE_KEYS = /(일자|기준일|날짜|시행일)$/;

function labelOf(key: string) {
  return key.replace(/_/g, " ");
}

function isUrl(v: string): boolean {
  return typeof v === "string" && /^https?:\/\//.test(v);
}

export function DataView({ data, depth = 0 }: { data: unknown; depth?: number }) {
  if (data === null || data === undefined || data === "") return <span className="muted">없음</span>;
  if (typeof data === "boolean") return <span>{data ? "예" : "아니오"}</span>;
  if (typeof data === "number") return <span>{data.toLocaleString("ko-KR")}</span>;
  if (typeof data === "string") {
    if (isUrl(data)) return <SourceLink href={data}>열기</SourceLink>;
    if (/^\d{8}$/.test(data)) return <span>{formatDate(data)}</span>;
    if (data.length > 160 || data.includes("\n")) return <Collapsible text={data} mono={/[┌│─]/.test(data)} />;
    return <span>{data}</span>;
  }
  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="muted">없음</span>;
    if (data.every((x) => typeof x !== "object" || x === null)) {
      const long = data.some((x) => typeof x === "string" && x.length > 60);
      if (long)
        return (
          <ul className="plain-list">
            {data.map((x, i) => (
              <li key={i}>
                <DataView data={x} depth={depth + 1} />
              </li>
            ))}
          </ul>
        );
      return (
        <div className="tag-list">
          {data.map((x, i) => (
            <span className="tag" key={i}>
              {String(x)}
            </span>
          ))}
        </div>
      );
    }
    return (
      <div className="card-list">
        {data.map((x, i) => (
          <div className="mini-card" key={i}>
            <DataView data={x} depth={depth + 1} />
          </div>
        ))}
      </div>
    );
  }
  const entries = Object.entries(data as Record<string, unknown>).filter(
    ([k, v]) => !HIDDEN.has(k) && v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0),
  );
  if (entries.length === 0) return <span className="muted">없음</span>;
  return (
    <dl className={depth === 0 ? "facts" : "facts nested"}>
      {entries.map(([k, v]) => (
        <div className="fact" key={k}>
          <dt>{labelOf(k)}</dt>
          <dd>
            {typeof v === "string" && DATE_KEYS.test(k) && /^\d{8}$/.test(v) ? formatDate(v) : <DataView data={v} depth={depth + 1} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// 시행본 정보 한 줄 요약
export function VersionLine({ v }: { v?: { 시행일자?: string; 공포일자?: string; 제개정구분?: string } | null }) {
  if (!v) return null;
  return (
    <span>
      {v.시행일자 && `시행 ${formatDate(v.시행일자)}`}
      {v.공포일자 && ` · 공포 ${formatDate(v.공포일자)}`}
      {v.제개정구분 && ` · ${v.제개정구분}`}
    </span>
  );
}

// ---------- 날짜 고르기: 자주 쓰는 날짜는 한 번에, 나머지는 직접 ----------
export type DatePreset = { label: string; years?: number; months?: number };

export function DateQuick({
  id,
  label,
  value,
  onChange,
  presets,
  allowEmpty,
  emptyLabel = "지정 안 함",
  suffix = "기준",
}: {
  id: string;
  label: string;
  value: string; // YYYYMMDD 또는 ""
  onChange: (v: string) => void;
  presets: DatePreset[];
  allowEmpty?: boolean;
  emptyLabel?: string;
  suffix?: string;
}) {
  const today = useToday();
  const resolved = presets.map((p) => ({ label: p.label, value: today ? ago(today, p) : null }));
  const [custom, setCustom] = useState(false);
  // 프리셋과 맞지 않는 날짜(공유 링크 등)는 '직접 고르기'로 보여 준다.
  const showCustom = custom || (!!value && !!today && !resolved.some((p) => p.value === value));
  const inputValue = value.length === 8 ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}` : "";
  return (
    <fieldset className="date-quick">
      <legend>{label}</legend>
      <div className="date-chips" role="radiogroup" aria-label={label}>
        {allowEmpty && (
          <button type="button" role="radio" aria-checked={!showCustom && value === ""} className="chip" onClick={() => { setCustom(false); onChange(""); }}>
            {emptyLabel}
          </button>
        )}
        {resolved.map((p) => (
          <button
            key={p.label}
            type="button"
            role="radio"
            aria-checked={!showCustom && p.value !== null && value === p.value}
            className="chip"
            disabled={p.value === null}
            onClick={() => {
              setCustom(false);
              if (p.value) onChange(p.value);
            }}
          >
            {p.label}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={showCustom} className="chip" onClick={() => setCustom(true)}>
          직접 고르기
        </button>
      </div>
      {showCustom && (
        <div className="date-custom">
          <label htmlFor={id} className="sr-only">
            {label} 직접 입력
          </label>
          <input
            id={id}
            type="date"
            value={inputValue}
            min="1948-07-17"
            max={today ? `${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6)}` : undefined}
            onChange={(e) => {
              const v = e.target.value.replace(/-/g, "");
              if (v.length === 8) onChange(v);
            }}
          />
        </div>
      )}
      {value && <p className="date-chosen">{formatDateLong(value, suffix)}</p>}
    </fieldset>
  );
}

export function formatDateLong(v: string, suffix = "기준") {
  if (v.length !== 8) return "";
  return `${Number(v.slice(0, 4))}년 ${Number(v.slice(4, 6))}월 ${Number(v.slice(6))}일${suffix === "기준" ? " " : ""}${suffix}`;
}

// ---------- 링크 복사 ----------
export function ShareButton({ label = "링크 복사" }: { label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={() => {
        navigator.clipboard
          .writeText(window.location.href)
          .then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1800);
          })
          .catch(() => {});
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
      </svg>
      {done ? "복사했어요" : label}
    </button>
  );
}

// ---------- 최근 검색 칩 ----------
export function RecentChips({ items, onPick, onClear }: { items: string[]; onPick: (q: string) => void; onClear: () => void }) {
  if (items.length === 0) return null;
  return (
    <div className="chips recent">
      <span className="label">최근 검색</span>
      {items.map((q) => (
        <button key={q} type="button" className="chip" onClick={() => onPick(q)}>
          {q}
        </button>
      ))}
      <button type="button" className="link-btn" onClick={onClear}>
        지우기
      </button>
    </div>
  );
}
