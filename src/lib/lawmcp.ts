// 법제처 국가법령정보센터 MCP(https://www.law.go.kr/lawmcp) 클라이언트.
// 인증 없이 JSON-RPC로 tools/call을 부른다. 서버에서만 쓴다(법제처 서버가 CORS를 막는다).

export const LAW_MCP_URL = "https://www.law.go.kr/lawmcp";

// 법제처 법령 MCP의 도구 24개. 모두 읽기 전용이다.
export const ALLOWED_TOOLS = [
  // 찾기
  "search_situation",
  "search_law_name",
  "search_law_text",
  "search_articles_in_law",
  // 법령·조문
  "get_article",
  "get_article_list",
  "get_structure",
  "get_law_info",
  "get_attached_form",
  "get_penalties",
  // 시점·개정
  "get_law_as_of_date",
  "get_upcoming_changes",
  "compare_law_versions",
  // 체계
  "get_three_tier_comparison",
  "get_law_hierarchy",
  // 판례
  "search_precedent",
  "get_precedent",
  // 자치법규
  "search_ordinances",
  "get_ordinance",
  "get_delegated_ordinances",
  "check_ordinance_updates",
  "compare_ordinance_with_law",
  // 검증·용어
  "verify_citations",
  "explain_legal_term",
] as const;

export type LawTool = (typeof ALLOWED_TOOLS)[number];

export function isAllowedTool(name: unknown): name is LawTool {
  return typeof name === "string" && (ALLOWED_TOOLS as readonly string[]).includes(name);
}

export class LawMcpError extends Error {
  constructor(
    message: string,
    public status: number = 502,
  ) {
    super(message);
  }
}

// 같은 요청이 몰릴 때 법제처 서버 부담을 줄이는 짧은 메모리 캐시.
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; value: unknown }>();

function cacheGet(key: string) {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return hit.value;
}

function cacheSet(key: string, value: unknown) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), value });
}

let nextId = 1;

export async function callLawTool(
  name: LawTool,
  args: Record<string, unknown>,
): Promise<unknown> {
  const key = name + ":" + JSON.stringify(args);
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;

  let res: Response;
  try {
    res = await fetch(LAW_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: nextId++,
        method: "tools/call",
        params: { name, arguments: args },
      }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch {
    throw new LawMcpError("법제처 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.", 504);
  }

  if (!res.ok) {
    throw new LawMcpError(`법제처 서버가 응답하지 않아요 (HTTP ${res.status}).`, 502);
  }

  const raw = await res.text();
  const payload = parseRpcBody(raw);

  if (payload.error) {
    // -32001: 찾지 못함, -32602: 잘못된 인자 — 사용자에게 보여 줄 만한 메시지가 온다.
    throw new LawMcpError(cleanMessage(payload.error.message), 404);
  }

  const result = payload.result as
    | { content?: { type: string; text?: string }[]; isError?: boolean }
    | undefined;
  const text = result?.content?.find((c) => c.type === "text")?.text ?? "";

  if (result?.isError) {
    throw new LawMcpError(cleanMessage(text) || "요청을 처리하지 못했어요.", 404);
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    value = { text };
  }
  cacheSet(key, value);
  return value;
}

// 응답이 JSON이거나 SSE(text/event-stream)일 수 있다.
function parseRpcBody(raw: string): {
  result?: unknown;
  error?: { code: number; message: string };
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const dataLines = trimmed
    .split("\n")
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice(5).trim());
  for (let i = dataLines.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(dataLines[i]);
      if (obj && (obj.result || obj.error)) return obj;
    } catch {
      /* 다음 줄 */
    }
  }
  throw new LawMcpError("법제처 서버 응답을 읽지 못했어요.", 502);
}

// 도구 메시지에는 AI에게 주는 지시(「…할 것」)가 섞여 있어 사람에게 보여 줄 앞부분만 남긴다.
function cleanMessage(msg: string): string {
  const m = msg.replace(/^찾지 못했다:\s*/, "").trim();
  const first = m.split(/(?<=다\.)\s/)[0];
  return first || m;
}
