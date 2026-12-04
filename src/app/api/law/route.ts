import { callLawTool, isAllowedTool, LawMcpError } from "@/lib/lawmcp";

const MAX_BODY = 20_000; // 답변 검증용 텍스트까지 넉넉히

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) {
    return Response.json({ error: "입력이 너무 길어요. 2만 자 이하로 줄여 주세요." }, { status: 413 });
  }

  let body: { tool?: unknown; args?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }

  if (!isAllowedTool(body.tool)) {
    return Response.json({ error: "지원하지 않는 기능이에요." }, { status: 400 });
  }
  const args =
    body.args && typeof body.args === "object" && !Array.isArray(body.args)
      ? (body.args as Record<string, unknown>)
      : {};

  try {
    const data = await callLawTool(body.tool, args);
    return Response.json({ data });
  } catch (e) {
    if (e instanceof LawMcpError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    return Response.json({ error: "알 수 없는 오류가 났어요." }, { status: 500 });
  }
}
