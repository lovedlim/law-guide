# 법령 길잡이

겪고 있는 일을 적으면 관련 법 조문을 **원문 그대로** 찾아 주고, ChatGPT·Claude 같은 AI 답변의 **법 조항 인용이 진짜인지** 원문과 대조해 주는 웹 서비스입니다.

법제처가 2026년 11월 30일 공개한 [국가법령정보센터 MCP](https://open.law.go.kr/LSO/mcp/mcpConnectGuide.do)(`https://www.law.go.kr/lawmcp`)를 데이터 원천으로 씁니다. 인증키도, AI API 키도 필요 없습니다.

**바로 써 보기 → https://law.sideonai.com**

> 관련 보도자료: [방대한 법령정보, 인공지능(AI)이 직접 찾아 쓴다](https://www.moleg.go.kr/board.es?mid=a10501000000&bid=0048&list_no=160937&act=view) (법제처, 2026. 11. 30.)

![상황으로 찾기](docs/situation.png)

## 할 수 있는 일

법제처 법령 MCP가 제공하는 **도구 24개를 모두** 화면으로 옮겼습니다.

| 화면 | 하는 일 | 쓰는 MCP 도구 |
|---|---|---|
| **상황으로 찾기** `/` | "회사가 갑자기 그만두래요"처럼 적으면 관련 조문을 찾습니다. `근로기준법 제23조`처럼 쓰면 그 조문을 바로 엽니다. 결과가 엉뚱하면 법률용어(예: 부당해고)로 좁힐 수 있습니다. | `search_situation` |
| ↳ 조문 화면 | **원문·벌칙**: 조문 원문(항·호·목), 이를 어겼을 때의 벌칙 조문, 시행령 별표의 **과태료 금액**<br>**시행령·시행규칙**: 법률·시행령·시행규칙 3단 비교<br>**관련 판례**: 이 조문을 참조조문으로 든 판례<br>**개정 비교**: 신구조문대비<br>**과거 시점**: 사건·계약 당시 시행 중이던 조문<br>곧 시행되는 개정이 있으면 배지로 알림 | `get_article`, `get_penalties`, `get_three_tier_comparison`, `search_precedent`, `compare_law_versions`, `get_law_as_of_date`, `get_upcoming_changes` |
| **법령** `/laws` | 법 이름(일부·약칭)이나 본문 단어로 법령을 찾고, 법 하나를 탭으로 살펴봅니다.<br>**기본정보**(소관부처·담당부서·전화번호·제개정 이유·시행 예정) · **목차**(편·장·절, 조문 목록) · **법 안에서 찾기** · **체계도**(시행령·시행규칙·고시·조례) · **별표·서식** · **개정 비교** · **조례 위임** | `search_law_name`, `search_law_text`, `get_law_info`, `get_upcoming_changes`, `get_structure`, `get_article_list`, `search_articles_in_law`, `get_law_hierarchy`, `get_attached_form`, `compare_law_versions`, `get_delegated_ordinances` |
| **판례** `/cases` | 판결문 본문·사건명·참조 법령·사건번호로 판례를 찾고, 판시사항·판결요지·전문을 읽습니다. | `search_precedent`, `get_precedent` |
| **조례** `/ordinances` | 지자체 조례·규칙을 찾아 읽고, 근거 법령이 조례 시행 뒤 바뀌었는지(**정비 검토**), 조례 조문과 근거 법령 조문을 나란히 대조합니다. | `search_ordinances`, `get_ordinance`, `check_ordinance_updates`, `compare_ordinance_with_law` |
| **AI 답변 검증** `/verify` | AI 답변을 붙여 넣으면 인용한 조문이 실제로 있는지, 기간·금액 같은 숫자가 원문과 맞는지 하나씩 판정합니다. | `verify_citations` |
| **용어 풀이** `/terms` | 일상어(전세금)와 법령용어(임차보증금)를 연결하고, 법령상 정의와 그 말이 나오는 법률을 보여 줍니다. | `explain_legal_term` |

### 쓰기 편하게 다듬은 점

- **날짜를 고르기 쉽게**: 과거 시점·개정 비교·판례 선고일은 "1년 전", "최근 3년" 같은 칩 한 번으로 고르고, 필요하면 달력으로 직접 고릅니다. 고르는 즉시 다시 조회합니다.
- **판례 필터**: 선고일 기간(시작·끝)과 법원(대법원, 서울고등법원, 서울중앙지법, 서울행정법원, 특허법원)으로 좁히고, 결과는 "더 보기"로 이어 봅니다. 판례마다 그 판례를 인용한 후속 판례도 볼 수 있습니다.
- **법령·조례 검색**: 폐지·옛 판(연혁) 포함 여부, 조례 정렬(최근 시행순·공포순·이름순), "더 보기".
- **링크 복사**: 열어 본 조문·법령·판례·용어까지 주소에 담겨, "링크 복사" 버튼으로 그대로 공유됩니다. 예: `/?q=...&art=주택임대차보호법|3`, `/laws?law=근로기준법&tab=forms`, `/cases?q=...&from=20231204`
- **최근 검색어**: 화면마다 최근 검색어를 칩으로 보여 줍니다(이 브라우저에만 저장).
- **AI 답변 검증**: 붙여 넣은 답변 안에서 인용 조문을 결과 색(일치·확인 필요·없음)으로 표시하고, 누르면 해당 원문 카드로 이동합니다. `Ctrl`/`⌘`+`Enter`로 바로 실행합니다.
- **키보드**: 어느 화면에서든 `/` 키로 검색창에 들어갑니다.
- **오류가 나도 막히지 않게**: 불러오기에 실패하면 "다시 시도" 버튼이 나옵니다.
- **모바일**: 메뉴는 한 줄 가로 스크롤, 390px 폭에서 가로 넘침 없음.

![AI 답변 검증](docs/verify.png)

## 구조

```
브라우저 ──▶ /api/law (Next.js Route Handler) ──▶ https://www.law.go.kr/lawmcp (JSON-RPC tools/call)
```

- 법제처 MCP 서버는 브라우저의 교차 출처 요청(CORS)을 막아 두었기 때문에, 서버 쪽 `/api/law`가 대신 호출합니다.
- `/api/law`는 법제처 MCP의 읽기 전용 도구 24개만 허용하고(`src/lib/lawmcp.ts`의 `ALLOWED_TOOLS`), 같은 요청은 10분 동안 메모리에 캐시해 법제처 서버 부담을 줄입니다.
- 화면은 MCP 응답(JSON)을 그대로 렌더링합니다. 별도 LLM을 거치지 않아 조문이 바뀌거나 지어질 일이 없습니다. 응답 모양이 도구·상황마다 달라서, 주요 결과는 전용 화면으로, 나머지는 어떤 JSON이든 읽기 좋게 그리는 범용 뷰(`DataView`)로 보여 줍니다. AI에게 주는 지시문(`안내` 등)과 내부 식별자는 화면에서 숨깁니다.

```
src/
├─ lib/lawmcp.ts              법제처 MCP 클라이언트 (서버 전용, 허용 목록·캐시)
├─ lib/client.ts              브라우저용 fetch 헬퍼와 응답 타입
├─ lib/useLaw.ts              도구 호출 훅, 공유 주소 읽기·쓰기
├─ app/api/law/route.ts       프록시 API
├─ app/page.tsx               상황으로 찾기
├─ app/laws/page.tsx          법령
├─ app/cases/page.tsx         판례
├─ app/ordinances/page.tsx    조례
├─ app/verify/page.tsx        AI 답변 검증
├─ app/terms/page.tsx         용어 풀이
└─ components/
   ├─ ArticleView.tsx         조문 화면 (원문·벌칙·3단 비교·판례·개정·과거 시점)
   ├─ LawDetail.tsx           법령 상세 탭 7개
   ├─ Precedents.tsx          판례 목록·본문
   ├─ VersionCompare.tsx      신구조문대비
   └─ ui.tsx                  탭·로딩·범용 뷰(DataView)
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
- 2026년 12월 현재 법제처 MCP의 시행 이력은 대부분 최신판 하나만 담고 있어서, **개정 비교**와 **과거 시점**은 "이전 판 이력이 없음"으로 나오는 경우가 많습니다. 이 경우 국가법령정보센터 연혁 링크를 함께 보여 줍니다.
- 조례의 **정비 검토**는 날짜를 기계적으로 대조한 결과입니다. 꼭 고쳐야 한다는 판단이 아니라 확인해 볼 곳이라는 뜻입니다.

## 라이선스

- 코드: [MIT](LICENSE)
- 법령 데이터: 법제처 국가법령정보센터 제공. 법령 원문은 저작권 보호 대상이 아니며(저작권법 제7조), 출처는 각 조문의 국가법령정보센터 링크로 표시합니다.
