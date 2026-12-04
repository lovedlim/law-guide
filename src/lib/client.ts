// 브라우저에서 /api/law 를 부르는 얇은 헬퍼와 응답 타입.

export async function law<T>(tool: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/law", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tool, args }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; error?: string };
  if (!res.ok || json.error) throw new Error(json.error ?? "요청에 실패했어요.");
  return json.data as T;
}

export type SituationHit = {
  법령명: string;
  조문: string;
  조문제목: string;
  law_id?: string;
  조문번호: number;
  가지번호?: string;
  시행일자?: string;
  ef_yd?: string;
  mst?: string;
  발췌?: string;
};

export type SituationResult = { count: number; 결과: SituationHit[] };

export type Mok = { 목번호?: string; 내용: string };
export type Ho = { 호번호?: string; 내용: string; 목?: Mok[] };
export type Hang = { 항번호?: string; 내용: string; 호?: Ho[] };

export type Article = {
  법령명: string;
  조문: string;
  제목: string;
  본문: string;
  항?: Hang[];
  시행일자?: string;
  출처?: string;
  법령명_주의?: string;
};

export type PenaltyResult = {
  결과?: string;
  벌칙조문?: { 조문: string; 연결?: string; 원문: string }[];
  출처?: string;
};

export type Citation = {
  인용: string;
  실존: boolean;
  법령명_확인?: string;
  조문제목?: string;
  시행일자?: string;
  원문?: string;
  출처?: string;
  주의?: string;
  삭제?: boolean;
  법령명_정정?: string;
  사유?: string;
};

export type VerifyResult = { 검증?: Citation[]; 요약?: string };

export type TermResult = {
  입력: string;
  구분?: string;
  대응_법령용어?: { 용어: string; 관계?: string }[];
  뜻풀이?: {
    용어: string;
    사전?: string;
    영문_대역?: string;
    비고?: string;
    주의?: string;
    법령상_정의?: { 정의: string; 출처?: string; 범위?: string }[];
  }[];
  본문검색_결과?: { 총건수?: number; 법률_수?: number; 법률?: string[]; 해석?: string };
};

export function formatDate(yyyymmdd?: string) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return "";
  return `${yyyymmdd.slice(0, 4)}. ${Number(yyyymmdd.slice(4, 6))}. ${Number(yyyymmdd.slice(6))}.`;
}

// "근로기준법 제23조", "근로기준법 23조", "민법 제750조의2" 같은 직접 조회를 알아본다.
export function parseDirectCitation(q: string) {
  const m = q.trim().match(/^(.+?)\s*제?\s*(\d+)\s*조(?:\s*의\s*(\d+))?\s*$/);
  if (!m) return null;
  const lawName = m[1].trim();
  if (lawName.length < 2 || /\s{2,}/.test(lawName)) return null;
  return { lawName, no: Number(m[2]), branch: m[3] };
}
