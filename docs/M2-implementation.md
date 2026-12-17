# M2 구현서 — 확장 마크다운 & 뷰어 고도화

> **마일스톤**: Milestone 2 (M2)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **선행 문서**: [M1-implementation.md](./M1-implementation.md)  
> **작성일**: 2026-12-17

---

## 1. M2 목표 및 범위

M2는 M1에서 구축한 3-모드 코어 위에 **기술문서 풀스펙 렌더링**과 **보기(View) 강조 기능**을 완성하는 단계입니다.

### In-Scope (M2 포함 범위)
- **YAML Frontmatter 카드**: 문서 상단 Frontmatter를 `js-yaml`로 파싱해 접이식 메타데이터 카드로 표시(오류 시 안내 배지).
- **KaTeX 수식 렌더링**: `remark-math` + `rehype-katex` 기반 인라인(`$...$`) 및 블록(`$$...$$`) 수식 조판.
- **GitHub 콜아웃 5종**: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]` 커스텀 remark 플러그인 및 테마별 스타일링.
- **Mermaid v11 다이어그램**: 비동기 SVG 렌더링, 테마(`light`/`dark`/`sepia`) 연동, 문법 오류 시 에디터 무중단 fallback 카드.
- **코드 블록 헤더 & 복사 버튼**: 감지된 언어 라벨 표시 및 원클릭 클립보드 복사 피드백.
- **문서 아웃라인(TOC) & 스크롤 스파이**: 사이드바 접이식 목차 패널(`Ctrl/Cmd+\`), 현재 섹션 하이라이트, 클릭 시 프리뷰·에디터 동시 이동.
- **View 모드 문서 내 검색 (`Ctrl/Cmd+F`)**: DOM 텍스트 하이라이트 및 이전/다음 매치 이동(`Enter` / `Shift+Enter` / `Esc`).
- **인터랙티브 체크박스 토글**: View/Split 프리뷰에서 체크박스 클릭 시 `data-source-line`을 참조해 원문 `- [ ]` ↔ `- [x]` 직접 치환.
- **이미지 & Mermaid 라이트박스**: 확대/축소(마우스 휠 + 버튼), 드래그 패닝, `1:1` 리셋, Mermaid SVG 다운로드 및 복사.

### Out-of-Scope (M3 ~ M6 예정)
- **M3**: 서식 툴바, 슬래시(`/`) 빠른 삽입 메뉴, 표(Table) 시각적 편집 모달, 정규식 찾기/바꾸기 UI, 스마트 리스트.
- **M4**: 사이드바 폴더 파일 트리, 파일/폴더 CRUD, 워크스페이스 전체 검색, 이미지 `./assets/` 자동 저장.
- **M5**: 집중 읽기 모드, 타이포그래피 상세 설정, 슬라이드 프레젠테이션 모드, 외부 변경 감지(`notify`), HTML/PDF 내보내기.
- **M6**: OS 파일 연결, Draft 복구, 3대 OS 크로스플랫폼 최종 패키징.

---

## 2. 확장 파이프라인 & 아키텍처 설계

### 2.1 단일 패스 컴파일 (`compileMarkdown`)
```text
Markdown String
  → remark-parse
  → remark-frontmatter (['yaml'] → FrontmatterInfo 추출)
  → remark-gfm
  → remark-math
  → remark-callout (blockquote [!TYPE] → data-callout / data-callout-title)
  → remark-rehype
  → rehype-source-line (블록 + 체크박스 <input>에 data-source-line 부여)
  → rehype-sanitize (커스텀 스키마: XSS 차단, math-inline/math-display·callout·checkbox 허용)
  → rehype-slug (헤딩 고유 id 부여)
  → rehype-katex (수식 KaTeX HTML 변환)
  → rehype-highlight (코드 구문 강조)
  → TOC 수집 (h1~h6 id · depth · line · text 추출)
  → hast-util-to-jsx-runtime (CalloutBlock, CodeBlock, MermaidBlock, 인터랙티브 input, 클릭 가능 img 매핑)
  → { content: ReactNode, toc: TocItem[], frontmatter: FrontmatterInfo | null }
```

- **`rehype-sanitize` 이후 `rehype-katex` 배치 근거**: 사용자가 입력한 악성 HTML은 `rehype-sanitize` 단계에서 완전히 제거하고, 그 뒤에 `rehype-katex`와 `rehype-highlight`가 생성하는 안전한 렌더링 DOM(`span.katex`, `span.hljs-*`)은 손실 없이 보존합니다.
- **체크박스 라인 매핑**: `rehypeSourceLine`이 `li`의 시작 줄 번호를 내부 `<input type="checkbox">`에도 전달하여, 리스트가 중첩되거나 인용문 안에 있어도 정확한 1-based 원문 줄을 토글할 수 있습니다.

---

## 3. 신규 및 수정 파일 목록

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src/lib/markdown/checkboxToggle.ts` | 신규 | 지정된 1-based 줄 번호의 마크다운 체크박스(`[ ]` ↔ `[x]`)를 원문 손실 없이 토글 |
| `src/lib/markdown/remarkCallout.ts` | 신규 | GitHub 스타일 콜아웃 5종 파싱 및 선택적 커스텀 제목 추출 |
| `src/lib/markdown/rehypeSourceLine.ts` | 수정 | 블록 요소 + 체크박스 `<input>`에 `data-source-line` 부여 |
| `src/lib/markdown/pipeline.ts` | 수정 | `compileMarkdown` 단일 패스(ReactNode + TOC + Frontmatter), KaTeX/Callout/Mermaid/체크박스/이미지 연동 |
| `src/lib/viewerSearch.ts` | 신규 | View 모드 DOM `TreeWalker` 기반 하이라이트 및 복원 유틸리티 |
| `src/components/viewer/CalloutBlock.tsx` | 신규 | 5종 콜아웃 아이콘·색상 카드 컴포넌트 |
| `src/components/viewer/CodeBlock.tsx` | 신규 | 언어 라벨 및 원클릭 클립보드 복사 헤더 |
| `src/components/viewer/MermaidBlock.tsx` | 신규 | 디바운스된 Mermaid v11 비동기 렌더링 및 오류 fallback 카드 |
| `src/components/viewer/FrontmatterCard.tsx` | 신규 | 접이식 YAML 메타데이터 카드 |
| `src/components/viewer/LightboxModal.tsx` | 신규 | 이미지 & Mermaid 확대/축소·패닝·SVG 다운로드 모달 |
| `src/components/viewer/ViewerSearchBar.tsx` | 신규 | View 모드 우측 상단 플로팅 검색 바 |
| `src/components/viewer/MarkdownPreview.tsx` | 수정 | 스크롤 스파이, 헤딩 점프, 검색 하이라이트, 라이트박스, Frontmatter 통합 |
| `src/components/layout/OutlinePanel.tsx` | 신규 | 좌측 사이드바 아웃라인(TOC) 트리 및 활성 섹션 하이라이트 |
| `src/components/layout/TopBar.tsx` | 수정 | 사이드바 토글(`Ctrl/Cmd+\`) 및 View 검색 버튼 추가 |
| `src/stores/useSettingsStore.ts` | 수정 | `sidebarOpen` 상태 추가 |
| `src/stores/useTabsStore.ts` | 수정 | Frontmatter·콜아웃·KaTeX·Mermaid·체크박스가 포함된 Welcome 샘플 확장 |
| `src/App.tsx` | 수정 | `resolvedTheme` 추적, TOC/스크롤 스파이, 체크박스 토글, 단축키(`Ctrl/Cmd+\`, View `Ctrl/Cmd+F`) 연동 |
| `src/styles/themes.css`, `src/styles/markdown.css`, `src/index.css` | 수정 | KaTeX CSS, 콜아웃 5종 색상 토큰, 코드 헤더, Mermaid, 검색 하이라이트 스타일 |
| `src/i18n/ko.json`, `src/i18n/en.json` | 수정 | M2 UI 한/영 다국어 키 추가 |

---

## 4. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — 기존 M1 테스트 + M2 단위 테스트(`checkboxToggle.test.ts`, `viewerSearch.test.ts`, 확장 `pipeline.test.tsx`) 전체 통과.
3. `npm run build` — KaTeX 폰트/CSS 및 Mermaid 번들을 포함한 프로덕션 빌드(`dist/`) 성공.
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — Rust 백엔드 단위 테스트 정상 통과.

---

## 5. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: 5개 테스트 파일, 14개 테스트 전체 통과
  - `src/lib/scrollSync.test.ts` (2 tests)
  - `src/stores/useTabsStore.test.ts` (3 tests)
  - `src/lib/markdown/checkboxToggle.test.ts` (2 tests)
  - `src/lib/viewerSearch.test.ts` (1 test)
  - `src/lib/markdown/pipeline.test.tsx` (6 tests: GFM 표/체크리스트, `data-source-line` + 코드 하이라이팅, YAML Frontmatter + 한글/중복 TOC 슬러그, 콜아웃 + KaTeX, 인터랙티브 체크박스, XSS 정제)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/`에 KaTeX 폰트/CSS 및 Mermaid v11 청크 포함 빌드 완료)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (MSVC BuildTools 환경, Rust 단위 테스트 3건 통과)
