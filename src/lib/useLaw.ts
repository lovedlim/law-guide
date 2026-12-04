"use client";

import { useEffect, useState } from "react";
import { law } from "@/lib/client";

export type LawState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; data: T };

// 도구 하나를 부르고 상태를 돌려준다. args가 null이면 부르지 않는다(idle → loading으로 보이지 않게 null 반환).
export function useLaw<T>(tool: string, args: Record<string, unknown> | null): LawState<T> | null {
  const key = args ? tool + ":" + JSON.stringify(args) : null;
  const [result, setResult] = useState<{ key: string; state: LawState<T> } | null>(null);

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
  }, [key]);

  if (!key) return null;
  if (!result || result.key !== key) return { status: "loading" };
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
