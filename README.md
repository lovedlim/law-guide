# 법령 길잡이

겪고 있는 일을 적으면 관련 법 조문을 **원문 그대로** 찾아 주고, ChatGPT·Claude 같은 AI 답변의 **법 조항 인용이 진짜인지** 원문과 대조해 주는 웹 서비스입니다.

법제처가 2026년 11월 30일 공개한 [국가법령정보센터 MCP](https://open.law.go.kr/LSO/mcp/mcpConnectGuide.do)(`https://www.law.go.kr/lawmcp`)를 데이터 원천으로 씁니다. 인증키도, AI API 키도 필요 없습니다.

**바로 써 보기 → https://law-guide-flax.vercel.app**

> 관련 보도자료: [방대한 법령정보, 인공지능(AI)이 직접 찾아 쓴다](https://www.moleg.go.kr/board.es?mid=a10501000000&bid=0048&list_no=160937&act=view) (법제처, 2026. 11. 30.)

![상황으로 찾기](docs/situation.png)

## 할 수 있는 일

| 화면 | 하는 일 | 쓰는 MCP 도구 |
|---|---|---|
| **상황으로 찾기** | "회사가 갑자기 그만두래요"처럼 적으면 관련 조문을 찾고, 조문 원문(항·호·목)과 이를 어겼을 때의 벌칙 조문을 보여 줍니다. `근로기준법 제23조`처럼 쓰면 바로 그 조문을 엽니다. 결과가 엉뚱하면 법률용어(예: 부당해고)로 좁힐 수 있습니다. | `search_situation`, `get_article`, `get_penalties` |
| **AI 답변 검증** | AI 답변을 붙여 넣으면 인용한 조문이 실제로 있는지, 기간·금액 같은 숫자가 원문과 맞는지 하나씩 판정합니다. | `verify_citations` |
| **법률 용어 풀이** | 일상어(전세금)와 법령용어(임차보증금)를 연결하고, 법령상 정의와 그 말이 나오는 법률을 보여 줍니다. | `explain_legal_term` |

검색 결과는 `/?q=...&t=...` 주소로 그대로 공유할 수 있습니다.

![AI 답변 검증](docs/verify.png)

## 구조

```
브라우저 ──▶ /api/law (Next.js Route Handler) ──▶ https://www.law.go.kr/lawmcp (JSON-RPC tools/call)
```

- 법제처 MCP 서버는 브라우저의 교차 출처 요청(CORS)을 막아 두었기 때문에, 서버 쪽 `/api/law`가 대신 호출합니다.
- `/api/law`는 읽기 전용 도구 7개만 허용하고(`src/lib/lawmcp.ts`의 `ALLOWED_TOOLS`), 같은 요청은 10분 동안 메모리에 캐시해 법제처 서버 부담을 줄입니다.
- 화면은 MCP 응답(JSON)을 그대로 렌더링합니다. 별도 LLM을 거치지 않아 조문이 바뀌거나 지어질 일이 없습니다.

```
src/
├─ lib/lawmcp.ts          법제처 MCP 클라이언트 (서버 전용, 허용 목록·캐시)
├─ lib/client.ts          브라우저용 fetch 헬퍼와 응답 타입
├─ app/api/law/route.ts   프록시 API
├─ app/page.tsx           상황으로 찾기
├─ app/verify/page.tsx    AI 답변 검증
├─ app/terms/page.tsx     법률 용어 풀이
└─ components/            ArticleView(조문·벌칙), SituationSearch, SiteHeader
```

## 직접 실행하기

Node.js 20 이상이 필요합니다.

```bash
git clone https://github.com/lovedlim/law-guide.git
cd law-guide
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다. 환경 변수는 없습니다.

### 배포

어느 Node.js 호스팅이든 됩니다. Vercel이라면 저장소를 가져오기(Import)만 하면 설정 없이 배포됩니다. `vercel.json`은 서버 함수를 서울(icn1)에서 실행하도록 지정합니다.

```bash
npx vercel --prod
```

## Claude·ChatGPT에서 법령 MCP를 바로 쓰고 싶다면

이 서비스 없이도 AI 앱에 법령 MCP를 직접 연결할 수 있습니다. 주소는 `https://www.law.go.kr/lawmcp`이고 인증은 "없음"입니다. 자세한 방법은 법제처 [OPEN LAW MCP 연결가이드](https://open.law.go.kr/LSO/mcp/mcpConnectGuide.do)를 보세요.

```bash
# Claude Code
claude mcp add --scope user --transport http law-mcp https://www.law.go.kr/lawmcp
```

## 알아 둘 점

- **법률 자문이 아닙니다.** 법령 원문을 보여 주는 도구입니다. 구체적인 사건은 전문가와 상담하세요.
- 상황 검색은 의미 검색이라 단어만 겹친 조문이 섞여 나올 수 있습니다. 같은 법이 여러 번 걸리면 위로 올리고, 기관 내부 규정(직제·당직 규칙 등)은 아래로 내리는 간단한 순위 보정을 합니다.
- 답변 검증은 조 단위로 대조합니다. 항·호까지 맞는지는 원문 링크로 확인하세요.
- 막 공포·시행된 개정은 늦게 반영될 수 있습니다.

## 라이선스

- 코드: [MIT](LICENSE)
- 법령 데이터: 법제처 국가법령정보센터 제공. 법령 원문은 저작권 보호 대상이 아니며(저작권법 제7조), 출처는 각 조문의 국가법령정보센터 링크로 표시합니다.
