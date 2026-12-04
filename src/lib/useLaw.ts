"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { law } from "@/lib/client";

export type LawState<T> =
  | { status: "loading" }
  | { status: "error"; message: string; retry?: () => void }
  | { status: "ok"; data: T };

// 도구 하나를 부르고 상태를 돌려준다. args가 null이면 부르지 않는다(idle → loading으로 보이지 않게 null 반환).
export function useLaw<T>(tool: string, args: Record<string, unknown> | null): LawState<T> | null {
  const key = args ? tool + ":" + JSON.stringify(args) : null;
  const [result, setResult] = useState<{ key: string; state: LawState<T> } | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!key || !args) return;
    let alive = true;
    law<T>(tool, args)
      .then((data) => alive && setResult({ key, state: { status: "ok", data } }))
      .catch((e: Error) => alive && setResult({ key, state: { status: "error", message: e.message } }));
    return () => {
      alive = false;
    };
    // key가 args·tool을 모두 담는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  if (!key) return null;
  if (!result || result.key !== key) return { status: "loading" };
  if (result.state.status === "error")
    return {
      ...result.state,
      retry: () => {
        setResult(null);
        setNonce((n) => n + 1);
      },
    };
  return result.state;
}

// 공유 주소의 쿼리 파라미터를 처음 한 번 읽는다(서버 렌더 때는 빈 값).
export function readParams(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

export function writeParams(params: Record<string, string | undefined>) {
  const url = new URL(window.location.href);
  url.search = "";
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  window.history.replaceState(null, "", url);
}

// ---------- 날짜 ----------
export function ymd(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

// 오늘 날짜(YYYYMMDD). 서버 렌더와 하이드레이션 중에는 null, 그다음 실제 날짜.
const noSubscribe = () => () => {};
export function useToday(): string | null {
  return useSyncExternalStore(noSubscribe, () => ymd(new Date()), () => null);
}

// 기준일에서 몇 년·몇 달 전
export function ago(base: string, { years = 0, months = 0 }: { years?: number; months?: number }) {
  const d = new Date(Number(base.slice(0, 4)), Number(base.slice(4, 6)) - 1, Number(base.slice(6)));
  d.setFullYear(d.getFullYear() - years);
  d.setMonth(d.getMonth() - months);
  return ymd(d);
}

// YYYYMMDD ↔ YYYY-MM-DD (input[type=date])
export const toInput = (v: string) => (v.length === 8 ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}` : "");
export const fromInput = (v: string) => v.replace(/-/g, "");

// ---------- 최근 검색 (이 브라우저에만 저장) ----------

export function useRecent(key: string, max = 6): [string[], (q: string) => void, () => void] {
  const storageKey = `law-guide:recent:${key}`;
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    } catch {
      saved = [];
    }
    if (Array.isArray(saved) && saved.length) queueMicrotask(() => setItems(saved.filter((x) => typeof x === "string").slice(0, max)));
  }, [storageKey, max]);

  const add = useCallback(
    (q: string) => {
      const v = q.trim();
      if (!v) return;
      setItems((prev) => {
        const next = [v, ...prev.filter((x) => x !== v)].slice(0, max);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          /* 저장 못 해도 괜찮다 */
        }
        return next;
      });
    },
    [storageKey, max],
  );

  const clear = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* 무시 */
    }
  }, [storageKey]);

  return [items, add, clear];
}
