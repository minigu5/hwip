# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code(및 기여자)를 위한 안내서다.

## 컨텍스트 최적화

`.claudeignore`가 Claude Code의 불필요한 파일 읽기를 차단해 토큰을 절약한다.

**무시 대상**: `vendor/jszip.min.js`(minified 95KB), `package-lock.json`, `LICENSE`, `README.md`, `*.pdf`, `*.zip`, `*.png` 등 바이너리/이미지, `.DS_Store`

작업에 필요한 정보는 모두 `CLAUDE.md`·`CONVERSION_RULES.md`·`src/`·`app.js`·`test/`에 있다.

---

## ⚠️ 저장소 관리 절대 원칙

본 프로젝트는 다중 저장소 구조다. 다음 규칙을 어기면 데이터 손실·저장소 오염이 발생한다.

| 구성 요소 | 로컬 경로 | GitHub 저장소 |
|----------|----------|---------------|
| **메인 프로젝트** | `/` | [minigu5/hwip](https://github.com/minigu5/hwip) (옛 이름 `latex-to-hwp` — 자동 리다이렉트) |
| **크롬 확장 프로그램** | `/chrome-extension` | [minigu5/hwip-extension](https://github.com/minigu5/hwip-extension) (공개, 2026-11-13 이력 정리 후 새로 만듦. 옛 비공개 저장소는 `hwip-extension-archive`) |
| **Windows 보조 프로그램** | `/chrome-extension/companion/windows` | 확장 저장소 안. `companion-v*` 태그 → Actions가 Release(Latest)에 EXE 첨부, 다운로드는 `releases/latest/download/HwipCompanion.exe`. 옛 `minigu5/hwip-companion`은 보관됨 |

1. **`/chrome-extension`은 메인 저장소(`hwip`)에 절대 커밋·푸시하지 말 것.** `.gitignore`의 `/chrome-extension/` 규칙은 의도적이다. 로컬 파일은 보존하되, 변경은 별도 저장소(`hwip-extension`)로만 푸시한다. 그 폴더엔 독립 `.git`이 없으므로 임시 위치에 `gh repo clone minigu5/hwip-extension` → `rsync -a --exclude='.git' --exclude='.DS_Store' chrome-extension/ <clone>/` → clone에서 commit·push.
2. **로직 동기화**: `src/converter.js`를 수정하면 반드시 `chrome-extension/lib/converter.js`로 복사해 동기화. 동기화 후 각 저장소에 별도 커밋·푸시.
3. **커밋 정책**: 한컴 공식 명세 PDF(`*.pdf`)는 저작권 보유(한글과컴퓨터)로 커밋 금지 — `.gitignore`로 이미 제외. 커밋·푸시는 사용자가 요청할 때만 수행한다.

### 실수 복구
- `git checkout <commit_id> -- <path>` — 특정 파일 복구
- `git rm -r --cached chrome-extension/` — 원격에서만 삭제, 로컬 유지

---

## 프로젝트 목적

인공지능(ChatGPT, Claude 등)이 출력하는 **Markdown LaTeX 수식**을 **한컴오피스 한글(HWP)의 수식 편집기 문법**으로 변환한다. LaTeX 문법과 한글 수식 편집기 문법이 서로 호환되지 않아 AI가 만든 수식을 한글 문서에 그대로 붙여넣으면 깨진다. 변환 결과를 한글 수식 편집기에 붙여넣으면 **즉시 올바른 수식으로 렌더링**된다.

### 변환 예시 (골든 테스트)

이 입출력은 동작의 기준점이다. 변환 로직을 수정할 때 반드시 이 케이스를 통과해야 한다.

**입력 (LaTeX):**
```
$$\lambda(t) = \lambda_0 + A_1 \sin\left(\frac{2\pi}{24}(t - \phi_1)\right) + A_2 \sin\left(\frac{2\pi}{12}(t - \phi_2)\right)$$
```

**출력 (한글 수식):**
```
lambda  (t)= lambda  ` _{`0} +A _{1} sin( {2 pi } over {24} (t`-` phi  _{1} ))+A _{2} sin( {2 pi } over {12} (t`-` phi  _{2} ))
```

## 사용 형태 / 기술 스택

- **형태**: 브라우저에서 동작하는 단일 웹 페이지, **두 가지 탭**으로 구성.
  - **수식 변환 탭**(`#tabText`): 입력창의 LaTeX 수식을 변환해 표시·자동 복사. 입력 카드 → 출력 카드 → 미리보기 카드의 상하 배치. 입력창 우측 **이미지에서 인식** 버튼·드래그앤드롭·붙여넣기로 이미지를 OCR 인식해 같은 변환 흐름에 태운다. 출력은 `setHwpOutput()`이 토큰별 span으로 그려 구조 명령(`over`, `LEFT`…)·첨자 묶음·공백 기호(`` ` ``, `~`)를 구분해 보여 주며("공백 기호 강조" 체크박스, 기본 꺼짐, localStorage `showSpaces`), `textContent`는 원문 그대로라 복사에 영향이 없다. 수식이 있으면 KaTeX 미리보기 카드(`#previewPanel`)가 나타난다 (입력 없으면 숨겨짐).
  - **파일 변환 탭**: 두 가지 흐름을 처리한다.
    - **HWP/HWPX**: 파일을 업로드하면 문서 안의 텍스트 LaTeX 수식을 찾아 한컴 수식 개체(`hp:equation`)로 교체한 뒤 새 HWPX 파일로 내보낸다.
    - **Markdown → HWPX**: `.md`/`.markdown` 파일을 업로드하거나, 이 탭에서 마크다운 텍스트를 붙여넣기(⌘/Ctrl+V)하면 HWPX로 변환한다. 파일 선택·붙여넣기 시 글꼴/크기 설정 패널과 A4 미리보기(KaTeX 수식 렌더 포함)가 나타나고, 다운로드 버튼으로 `.hwpx`를 내려받는다.
- **언어**: JavaScript (프레임워크/빌드 도구 없이 순수 HTML+CSS+JS. 의존성 최소화).
- **배포**: 정적 파일이라 파일을 브라우저로 직접 열거나 GitHub Pages 등 정적 호스팅으로 제공 가능.
- **구조 원칙**: 변환 로직(파서/변환기)은 UI와 분리된 순수 함수 모듈로 둔다. 테스트와 재사용(CLI 등)이 쉬워진다.

## 파일 구조

```
index.html              메인 UI (탭 2개: 텍스트 변환 / 파일 변환)
privacy.html            개인정보 처리방침 페이지
guide.html              사용법 (기능별 안내 + FAQ)
examples.html           변환 예시 — 한글 수식은 converter 출력을 정적으로 박음(test/examples-page.test.js가 동기화 검증)
syntax.html             한글 수식 문법 정리 (CONVERSION_RULES.md 기반, 미확인 기호 제외)
about.html              소개·만든 사람·문의(#contact)
updates.html            업데이트 소식(웹·크롬 확장 패치 노트, 직접 작성)
terms.html              이용약관
robots.txt, sitemap.xml 검색엔진용 (sitemap은 cleanUrls 경로)
app.js                  UI 이벤트, OCR 흐름, 파일 변환 흐름, 마크다운 붙여넣기 흐름
sw.js                   Service Worker — 앱 쉘 캐시·오프라인 지원
api/
  convert.js            Vercel 서버리스 함수 — REST API 엔드포인트 (POST /api/convert)
src/
  converter.js          LaTeX → 한글 수식 변환 엔진 (순수 함수, window.LatexToHwp)
  hwpx-convert.js       HWPX(ZIP+XML) 파싱·수식 개체 삽입·재압축 (window.HwpxConvert)
  md-to-hwpx.js         Markdown → HWPX 변환 엔진 (window.MarkdownToHwpx)
  ocr-worker.js         Web Worker — FormulaNet 모델 추론
templates/
  blank.hwpx            빈 HWPX 템플릿 — md-to-hwpx.js가 fetch해 기반 문서로 사용
vendor/
  jszip.min.js          JSZip v3.10.1 (hwpx-convert.js·md-to-hwpx.js 의존성, MIT)
public/
  favicon.png
  site.css              안내 페이지 공통 스타일 (헤더·푸터·토큰은 index.html과 동일하게 유지)
  site.js               안내 페이지 공통 스크립트 (테마 토글·복사 버튼·KaTeX 렌더·SW 등록)
  logo.svg              헤더 로고 — chrome-extension/store/icon.svg와 동일해야 함
test/
  converter.test.js     변환 엔진 골든 테스트
CONVERSION_RULES.md     LaTeX → 한글 수식 전체 매핑 규칙 (스펙 기반)
```

## 한글(HWP) 수식 편집기 문법 핵심

자체 마크업 언어다. 변환 시 기본 규칙:

- **공백/띄어쓰기**
  - 백틱 `` ` `` = 좁은 공백(1/4 크기). 연산자 주위 미세 간격에 쓴다.
  - 물결 `~` = 일반 공백.
  - 키워드(`over`, `sqrt`, `sin` 등)는 앞뒤를 공백으로 구분해야 한다 (항 구분).
- **그리스 문자**: 영문 이름 그대로 (`\alpha`→`alpha`, `\lambda`→`lambda` …). 뒤에 식별 공백.
- **분수**: `A over B`. 우선순위를 위해 `{A} over {B}`로 묶는다.
- **첨자**: 아래 `_`, 위 `^`. 여러 글자는 `{}`로 묶음.
- **루트**: `sqrt {x}`, n제곱근은 명세상 `^{n} sqrt {x}`.
- **함수**: `sin`, `cos`, `log`, `lim` 등 이름 그대로.
- **합/곱/적분**: `sum`, `prod`, `int`. 범위는 첨자 → `sum _{i=1} ^{n}`.
- **괄호**: 일반 `( )` 그대로. LaTeX `\left(`/`\right)`는 자동 크기 괄호이므로 `LEFT(`/`RIGHT)`로 변환.

## 변환 규칙 (LaTeX → 한글)

> **전체 매핑은 [`CONVERSION_RULES.md`](./CONVERSION_RULES.md)에 있다.** 한컴 공식 명세(`한글문서파일형식_수식_revision1.2.pdf`)를 정독해 만든 문서로 구조 명령·그리스 문자·연산/집합/화살표/기타 기호의 전체 표, 한글 수식 고유 규칙, 골든 예시 재해석을 담는다. 변환 로직을 만들거나 고칠 때 먼저 참고할 것.

자주 쓰는 핵심 매핑 요약:

| LaTeX | 한글 수식 | 비고 |
|-------|-----------|------|
| `\frac{a}{b}` | `{a} over {b}` | 핵심 변환 |
| `\sqrt{x}` | `sqrt {x}` | |
| `\sqrt[n]{x}` | `^{n} sqrt {x}` | 명세 권장 형태 |
| `x_{i}` / `x_i` | `x_{i}` | 단일 문자도 `{}`로 통일 |
| `x^{n}` / `x^n` | `x^{n}` | |
| `\sum_{i=1}^{n}` | `sum _{i=1} ^{n}` | |
| `\int_a^b` | `int _{a} ^{b}` | |
| `\left(` `\right)` | `LEFT(` `RIGHT)` | 자동 크기 괄호 (명세 권장) |
| `\alpha`, `\lambda`, `\pi`, `\phi` … | `alpha`, `lambda`, `pi`, `phi` … | 그리스 문자 |
| `\sin`, `\cos`, `\log`, `\lim` … | `sin`, `cos`, `log`, `lim` … | 함수 이름 |
| `\cdot`, `\times` | `cdot`, `times` | |
| `$$ … $$`, `$ … $`, `\[ … \]` | (구분자 제거) | 수식 본문만 변환 |

## 주의사항 및 예외 처리

- **공백 처리는 까다롭다.** 골든 예시의 공백/백틱 배치는 미묘하다. 모든 공백을 하드코딩하기보다 **골든 테스트를 통과시키는 방향으로 점진적으로 다듬는다**. 새 케이스를 발견하면 골든 테스트 모음에 추가.
- **한글 수식 문법은 공식 레퍼런스가 빈약**하다. 확신이 없는 변환 규칙은 추측하지 말고 사용자에게 실제 한글 동작 결과를 물어본다.
- 미지원·미확인 LaTeX 명령은 임의로 버리지 말고 원문을 보존해 사용자가 알아챌 수 있게 한다.
- **렌더링된 수식 붙여넣기 감지 → 해결 방안 모달** (`#warningModal`): 사용자가 AI 챗봇의 렌더링된 수식을 그대로 복사하면 위/아래 첨자 정보가 손실된다. `app.js`가 휴리스틱으로 감지해 2단계 모달을 띄운다 — (1) 경고 → "해결 방안 보기" → (2) 번호 탭으로 3가지 해결법 (① LaTeX 재요청 프롬프트, ② 이미지 OCR, ③ 크롬 확장). ChatGPT·Google AI Studio·Claude(분모-분자 역전 등)의 평문 복사 포맷을 구분하는 Fallback 로직도 함께 제공.
- **`$$` 없는 LaTeX**: LaTeX 문법(`\\명령`)이 있으면 구분자가 없어도 그냥 변환하고 알리지 않는다. 평범한 글이 섞여 통째로 수식이 될 때만(`converter.js`의 `hasMixedProse`) 같은 `#warningModal`을 `prose` 문구로 띄운다(해결법 3가지 공통). 파일 탭의 `stats.forcedEquations`도 글이 섞인 문단만 센다.

## 이미지 OCR (브라우저 로컬)

수식 이미지 → LaTeX 인식까지 **접속자 브라우저에서** 처리하고, 그 LaTeX를 `window.LatexToHwp.convert`에 그대로 넘긴다. OCR 자체는 서버리스 함수를 쓰지 않는다(모델 추론이 브라우저 WASM에서 실행됨). 변환 로직은 `api/convert.js` REST API로도 별도 제공한다.

- **모델**: `minigu5/hwip-formulanet` — `alephpi/FormulaNet`(PP-FormulaNet-S 파인튜닝, 20M, `image-to-text` ONNX)을 화면 캡처·행렬·cases·다크모드용으로 다시 파인튜닝하고 가중치만 int8 압축(20MB). 학습·평가 도구는 `tools/ocr-train/`. 라이선스 **AGPL-3.0** — 호스팅 시 소스 공개 의무 유의.
- **런타임**: `@huggingface/transformers`(transformers.js v3)를 CDN ESM으로 로드. 추론은 Web Worker `src/ocr-worker.js`에서 별도 스레드로 수행.
- **모델 사용법/전처리는 추측 금지**: 동일 모델 저자의 검증된 구현(Texo-web)을 그대로 따랐다. `VisionEncoderDecoderModel.from_pretrained(..., {dtype:'fp32'})` + 1채널 384×384 텐서를 3채널로 복제해 `model.generate`. 전처리(`app.js`의 `preprocessImage`)는 UniMERNet 규약(그레이스케일·색반전·여백크롭·중앙패딩·mean 0.7931/std 0.1738)을 따른다. **이 값/순서를 바꾸면 정확도가 떨어지므로 함부로 수정하지 말 것.**
- **후처리**: 모델 출력은 UniMER 라벨 규약(`a _ { n } ~ { = } ~ 1`, `\left ( \begin{array}` 행렬, `\operatorname* { l i m }`)이라 `converter.js`의 `cleanOcr()`로 표준 LaTeX로 정리한 뒤 입력창에 넣는다. 간격 잡음(`~`·`\!`) 제거, `{ = }`·`{ \frac … }` 감싸기 벗기기(인자 자리는 보존), array→pmatrix/cases, KaTeX 별칭(`\infin`·`\rarr`) 정규화, 생성 폭주 반복 축약. 벤치(508장)에서 433→475.
- **투명 PNG**: 다크모드에서 복사한 투명 배경 이미지는 글자가 밝으므로 검정 배경에 합성한다(흰 배경이면 글자가 사라짐).
- **검증**: 헤드리스 Chrome + matplotlib로 렌더한 수식 PNG로 E2E 인식·변환을 확인. (KaTeX는 헤드리스에서 웹폰트 글리프가 비어 부적합 — 실제 렌더 이미지를 쓸 것.)

## 파일 변환

### HWP / HWPX → 수식 개체 삽입

HWP/HWPX 파일을 업로드하면 브라우저 안에서 LaTeX 수식을 한컴 수식 개체로 바꾼 새 HWPX 파일을 생성한다.

**HWPX 파일** (ZIP+XML 구조):
1. `JSZip`으로 ZIP 해제
2. `Contents/section*.xml`을 `DOMParser`로 파싱
3. 텍스트 런(`hp:t`)에서 LaTeX 구간 탐지 — `$100$`처럼 숫자뿐인 달러 표기는 금액으로 보고 제외
   - 구분자(`$$`, `$`, `\[`, `\(`)로 감싸진 구간 외에, `\frac` 등 LaTeX 명령이 포함된 구분자 없는 텍스트 런도 감지해 강제 변환한다. 강제 변환 개수는 `stats.forcedEquations`로 추적되며 결과 UI에 별도 경고로 표시된다.
4. 각 구간을 `converter.js`로 변환해 `<hp:equation>` 개체로 치환
5. `XMLSerializer`로 직렬화 후 **중복 xmlns 선언 제거** → ZIP 재압축(mimetype은 첫 항목·비압축으로 보존)

**HWP 파일** (이진 포맷): 직접 수정 불가. 오픈소스 엔진 [rhwp](https://github.com/edwardkim/rhwp)의 editor iframe(외부 URL, 인터넷 필요)을 배경에서 불러와 `loadFile` → `exportHwpx`로 HWPX 변환 후 위 흐름에 태운다. 출력은 항상 HWPX. HWP가 필요하면 한컴 오피스에서 "다른 이름으로 저장".

#### 한글 경고 방지 — xmlns 중복 제거

브라우저의 `XMLSerializer`는 `createElementNS()` 요소마다 `xmlns:hp="..."` 선언을 인라인으로 중복 삽입한다. 한글 파서가 이를 손상된 구조로 인식해 "복구하였습니다" 경고를 띄울 수 있어, `src/hwpx-convert.js`의 `removeRedundantNsDecls()`가 직렬화 후 첫 번째 선언만 남기고 모두 제거한다 (`processSectionXml`의 직렬화 직후 적용).

### Markdown → HWPX

마크다운 문서를 HWPX로 변환한다. 진입점은 두 가지다.

- **파일 업로드**: `.md`·`.markdown` 파일을 파일 변환 탭에 드래그앤드롭하거나 선택
- **텍스트 붙여넣기**: 파일 변환 탭이 활성화된 상태에서 ⌘/Ctrl+V — `app.js`의 전역 `paste` 이벤트가 탭 상태를 확인해 마크다운 흐름으로 라우팅

두 경우 모두 글꼴/크기 설정 패널과 A4 미리보기 패널(KaTeX 수식 렌더 포함)이 나타나고, 다운로드 버튼으로 `.hwpx`를 받는다.

**`src/md-to-hwpx.js`** (`window.MarkdownToHwpx`) 동작 순서:
1. `templates/blank.hwpx`를 `fetch`해 `JSZip`으로 해제 (빈 HWPX 템플릿)
2. `marked.lexer()`로 마크다운 토큰화 — 수식은 미리 sentinel로 치환해 `_`·`*` 오해 방지
3. `Contents/header.xml`에 글꼴·크기·강조 변형(굵게/기울임/취소선/인라인코드/헤딩 크기)용 `charPr` 동적 추가
4. `Contents/section0.xml` 본문 영역을 새 단락 XML로 교체
5. ZIP 재구성(mimetype 비압축 우선·중복 xmlns 제거) → Blob 반환

지원 요소: 헤딩(H1–H6), 굵게/기울임/취소선/인라인코드, 링크, 인용, 순서 없는·있는 리스트, 체크리스트, 코드 블록(어두운 배경), 표, 수평선, 인라인·블록 수식(`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), HTML 가운데 정렬 태그.

의존성: `window.JSZip`, `window.marked`(CDN marked@12), `window.LatexToHwp`(= `src/converter.js`).

### 참고한 오픈소스 프로젝트
- [hwpx-latex-to-equation](https://github.com/fakeminjun7321/hwpx-latex-to-equation) — HWPX ZIP+XML 파싱·수식 개체 삽입 구조. `src/hwpx-convert.js`는 이 프로젝트를 기반으로 통합한 것.
- [rhwp](https://github.com/edwardkim/rhwp) — Rust+WASM 기반 HWP/HWPX 파서·에디터. HWP 이진 → HWPX 변환에 활용.
- [markdown_to_hwp](https://github.com/minigu5/markdown_to_hwp) — `src/md-to-hwpx.js`·`templates/blank.hwpx` 출처.

## 오프라인 지원 (Service Worker)

`sw.js`가 첫 방문에서 앱 쉘(HTML·JS·CSS·`vendor/jszip.min.js`·KaTeX CDN)을 캐시에 담아 두고, 이후 새로고침이나 오프라인에서도 변환 페이지가 그대로 동작하게 한다.

- **전략**: 내비게이션·같은 오리진 정적 자원은 network-first → 실패(오프라인) 시 캐시. 버전 고정 URL인 CDN(KaTeX·transformers.js)만 cache-first. HuggingFace(OCR 모델)·rhwp·Vercel insights 등은 캐시하지 않고 통과. 같은 오리진을 cache-first로 두면 배포 직후 첫 방문에서 옛 `app.js`가 돌아 옛 OCR 모델을 받다가 SW 갱신 새로고침에 날아갔다(v14까지).
- **새로고침**: 새 SW는 cache-first 시절 캐시(`whip-app-shell-*`)가 있을 때만 `SW_UPDATED`를 보내고, `index.html`은 OCR 진행 중이거나 입력이 있으면 그마저 건너뛴다. 지금 캐시 접두어는 `whip-shell-`.
- **캐시 무효화**: `CACHE_VERSION` 상수를 올리면 사용자 브라우저가 새 셸을 받는다. 앱 쉘 목록(`APP_SHELL`)이나 변환 로직을 고칠 때 함께 올린다. 현재 APP_SHELL에는 `src/md-to-hwpx.js`, `templates/blank.hwpx`, marked CDN, KaTeX auto-render CDN이 포함된다.
- **오프라인 배너**: `index.html`이 `navigator.onLine`/`online`/`offline` 이벤트로 상단에 "⚠️ 오프라인" 배너를 슬라이드 표시.

## REST API

외부 개발자가 변환기를 HTTP로 사용할 수 있도록 Vercel 서버리스 함수(`api/convert.js`)로 노출한다.

- **엔드포인트**: `POST https://hwip.dshs.dev/api/convert`
- **요청**: `{ "latex": "<LaTeX 문자열>" }` (Content-Type: application/json)
- **응답**: `{ "result": "<한글 수식>" }` 또는 `{ "error": "..." }`
- GET `?latex=...` 쿼리 파라미터도 지원 (브라우저 테스트용)
- CORS 전체 허용(`*`). `api/convert.js`가 직접 헤더를 설정하며 `vercel.json`은 수정하지 않는다.
- 내부적으로 `src/converter.js`의 `convert()` 함수를 그대로 `require`해 사용하므로 로직을 한 곳에서만 관리한다.

## 개발 방침

- **웹이나 크롬 확장을 패치하면 `updates.html`에도 적는다.** 맨 위에 날짜(`.day`)와 항목(`article.rel`, `data-kind="web|ext"`)을 추가하고, 사용자가 체감하는 변화만 쉬운 말로 쓴다. 확장 항목엔 `data-ext="버전"`, 웹은 `<main data-cache>`를 `sw.js`의 `CACHE_VERSION`과 맞춘다(`test/updates.test.js`가 검사). 웹 스토어에 올라가기 전 버전은 `.pending` 표시를 달고, 반영되면 지운다.
- **디자인은 크롬 확장 브랜드를 따른다.** 로고는 `chrome-extension/store/icon.svg`와 동일, 색 토큰(`#2F6DF6`·`#2150D8`·네이비 `#0F1B3D`·`#5B6B8C`·`#DCE6FB`)과 Pretendard 글꼴은 `chrome-extension/store/src/common.css` 기준. 크롬 확장 안내는 헤더 우측 버튼 하나만 두고 광고 톤 문구는 쓰지 않는다.
- 변환 로직은 순수 함수로 작성하고 골든 테스트 케이스 모음을 함께 유지한다.
- 외부 의존성은 최소로. 가능하면 추가하지 않는다.
- 커밋·푸시는 사용자가 요청할 때만 한다.
- `src/converter.js` 수정 시 `chrome-extension/lib/converter.js`도 함께 동기화한다.
- 페이지 간 링크는 확장자 없는 경로(`guide`, `about#contact`)로 건다 — Vercel `cleanUrls`가 `.html`을 308 리디렉션해 이동이 느려지기 때문. 로컬 미리보기는 `npx serve`(cleanUrls 지원)로. 각 페이지의 `speculationrules`가 메뉴 링크를 미리 받아 두고 호버 시 미리 렌더링한다(방문 통계는 실제로 열릴 때만 로드).
- 앱 쉘 자원(HTML/JS/CSS/벤더/템플릿) 추가·삭제 시 `sw.js`의 `APP_SHELL`과 `CACHE_VERSION`을 함께 갱신.
- `api/convert.js`는 변환 로직을 직접 구현하지 않고 `src/converter.js`에만 의존한다 — 중복 구현 금지.
- `src/md-to-hwpx.js`는 `src/converter.js`(`window.LatexToHwp`)에 의존한다. 마크다운 변환 엔진을 수정할 때 이 의존 관계를 깨지 않도록 주의.
