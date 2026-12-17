# M1 구현서 — 기반 구축 & 3-모드 코어

> **마일스톤**: Milestone 1 (M1)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **작성일**: 2026-12-17

---

## 1. M1 목표 및 범위

M1은 **mdViewer**의 크로스플랫폼 실행 뼈대(Tauri v2 + React/TypeScript/Tailwind CSS)를 구축하고, 마크다운 문서를 열어 **View(보기 전용) / Split(좌우 분할) / Source(원문 편집)** 3가지 모드로 전환하며 양방향 스크롤 동기화와 무손실 저장(`LF`/`CRLF` 보존)까지 동작하는 핵심 코어를 완성하는 단계입니다.

### In-Scope (M1 포함 범위)
- **프로젝트 부트스트랩**: Tauri v2(Rust) + Vite + React + TypeScript + Tailwind CSS v4 + Vitest 구성, 크로스플랫폼 아이콘 및 Capabilities 설정.
- **기본 UI 셸**: 상단 툴바/탭바(`TopBar`), 드래그 리사이즈 가능한 분할 뷰(`SplitPane`), 하단 상태바(`StatusBar`).
- **원문 에디터**: CodeMirror 6 기반 마크다운 구문 강조, 행 번호/자동 줄바꿈, Undo/Redo, 내장 검색(`Ctrl/Cmd+F`).
- **마크다운 렌더링 코어**: GFM(표, 태스크 리스트, 취소선, 각주, 자동 링크), 코드 신택스 하이라이팅(`rehype-highlight`), `data-source-line` 소스 라인 매핑, 안전한 HTML 정제(`rehype-sanitize`).
- **양방향 스크롤 동기화**: `data-source-line` 앵커 매핑 + 구간 선형 보간 + Active-Scroller Lock.
- **파일 I/O & 탭 관리**: 새 문서, 파일 열기(네이티브 다이얼로그 & 브라우저 폴백), 저장/다른 이름으로 저장, `LF`/`CRLF` 감지 및 보존, CLI 실행 인자(`mdviewer <path>`) 지원, Welcome 샘플 탭.
- **테마 & 다국어 기반**: Light / Dark / Sepia / System 테마 및 한국어(기본)/영어(`ko`/`en`) 전환.

### Out-of-Scope (M2 ~ M6 예정)
- **M2**: Mermaid v11, KaTeX 수식, GitHub 콜아웃, YAML Frontmatter 카드, 코드 복사 버튼, 사이드바 아웃라인(TOC)+스크롤 스파이, 인터랙티브 체크박스 토글, 라이트박스.
- **M3**: 서식 툴바, 슬래시(`/`) 빠른 삽입 메뉴, 표(Table) 시각적 편집 모달, 정규식 찾기/바꾸기 UI, 스마트 리스트.
- **M4**: 사이드바 폴더 파일 트리, 파일/폴더 CRUD, 워크스페이스 전체 검색, 붙여넣기/드래그&드롭 이미지 `./assets/` 자동 저장.
- **M5**: 집중 읽기 모드, 타이포그래피 상세 커스터마이징, 슬라이드 프레젠테이션 모드, 외부 변경 감지(`notify`), HTML/PDF 내보내기.
- **M6**: OS 파일 연결, 비정상 종료 Draft 복구, 3대 OS 최종 번들 빌드 검증.

---

## 2. 모듈 및 파일 구조

### 프론트엔드 (`src/`)

| 경로 | 책임 |
| :--- | :--- |
| `src/main.tsx`, `src/App.tsx` | 앱 엔트리, 테마(`data-theme` + `prefers-color-scheme`) 적용, 글로벌 단축키, CLI 초기 파일 로드, 양방향 스크롤 동기화 오케스트레이션 |
| `src/index.css`, `src/styles/themes.css`, `src/styles/markdown.css` | Tailwind v4 엔트리, Light/Dark/Sepia CSS 변수, 마크다운 타이포그래피 및 highlight.js 토큰 테마 |
| `src/i18n/ko.json`, `src/i18n/en.json`, `src/i18n/index.ts` | 한국어/영어 UI 사전 및 `t()` / `useI18n()` 훅 |
| `src/lib/tauriApi.ts` | Tauri 런타임 감지(`__TAURI_INTERNALS__`), Rust 커맨드 invoke 래퍼, 브라우저 개발/프리뷰용 파일 열기·저장 폴백 |
| `src/lib/markdown/rehypeSourceLine.ts` | HAST 블록 노드에 `data-source-line` / `data-source-end` 속성 주입 플러그인 |
| `src/lib/markdown/pipeline.ts` | `unified` 기반 마크다운 → HAST → React JSX 변환 파이프라인 및 외부/앵커 링크 처리 |
| `src/lib/scrollSync.ts` | 프리뷰 앵커 수집 및 에디터↔프리뷰 간 구간 선형 보간 스크롤 계산 순수 함수 |
| `src/stores/useSettingsStore.ts` | 언어, 테마, 기본 보기 모드, 분할 비율, 스크롤 동기화, 행 번호, 자동 줄바꿈 설정(localStorage 영속화) |
| `src/stores/useTabsStore.ts` | 멀티 탭 상태, 미저장 `isDirty` 추적, EOL(`LF`/`CRLF`) 관리, 열기/저장/닫기 액션, Welcome 샘플 문서 |
| `src/components/layout/TopBar.tsx` | 파일 열기/새 문서/저장 버튼, 멀티 탭 바, 3-모드 전환 스위치, 스크롤 동기화·테마 토글 |
| `src/components/layout/SplitPane.tsx` | 포인터 캡처 기반 드래그 리사이즈 좌우 분할 컨테이너(`20% ~ 80%`) |
| `src/components/layout/StatusBar.tsx` | 단어 수, 글자 수, 예상 읽기 시간, 커서 행/열, 인코딩(`UTF-8`), EOL 토글, 현재 모드, 언어(`KO`/`EN`) 전환 |
| `src/components/editor/CodeMirrorEditor.tsx` | CodeMirror 6 래퍼(구문 강조, 테마 연동, 라인 스크롤 제어/감지, 커서 위치 보고) |
| `src/components/viewer/MarkdownPreview.tsx` | 메모이제이션된 마크다운 프리뷰 렌더링, 앵커 기반 스크롤 제어/감지 |

### 백엔드 (`src-tauri/`)

| 경로 | 책임 |
| :--- | :--- |
| `src-tauri/Cargo.toml`, `src-tauri/build.rs` | Tauri v2, `plugin-dialog`, `plugin-fs`, `plugin-opener`, `serde` 의존성 및 빌드 스크립트 |
| `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json` | 윈도우 기본 설정, Vite 개발 서버 연동, Tauri v2 권한 capability 정의 |
| `src-tauri/src/main.rs`, `src-tauri/src/lib.rs` | 데스크톱 앱 엔트리포인트, 플러그인 초기화, IPC 커맨드 핸들러 등록 |
| `src-tauri/src/commands/mod.rs`, `src-tauri/src/commands/fs_ops.rs` | `read_markdown_file`, `write_markdown_file`, `get_launch_args` 구현 및 EOL 변환 단위 테스트 |

---

## 3. 핵심 기술 결정

### 3.1 마크다운 렌더링 파이프라인 순서
```text
Markdown String
  → remark-parse
  → remark-gfm
  → remark-rehype
  → rehype-source-line   (블록/리스트에 data-source-line, data-source-end 부여)
  → rehype-sanitize      (커스텀 스키마로 XSS 차단 + data-source-line / language-* / task-list 허용)
  → rehype-slug          (헤딩 id 생성)
  → rehype-highlight     (코드 블록 hljs-* span 생성)
  → hast-util-to-jsx-runtime → ReactNode
```
- **`rehype-sanitize`를 `rehype-highlight` 이전에 배치한 이유**: 사용자 입력에 포함된 악성 HTML(`<script>`, `onerror` 등)을 먼저 제거한 뒤 `rehype-highlight`가 안전한 `<span class="hljs-*">` 토큰을 생성하도록 하여, 보안성과 구문 강조 스타일을 모두 보존합니다.
- **`hast-util-to-jsx-runtime` 채택 이유**: `dangerouslySetInnerHTML` 문자열 삽입 대신 React 가상 DOM 요소로 직접 컴파일하므로, 외부 링크 안전 처리와 M2에서 추가할 인터랙티브 컴포넌트(체크박스 토글, 코드 복사 버튼, Mermaid, 라이트박스)를 자연스럽게 결합할 수 있습니다.

### 3.2 코드 신택스 하이라이팅 (`rehype-highlight`)
- M1에서는 **초기 로딩 지연이 없는 동기 렌더링**과 **오프라인 완결성**을 우선하여 `rehype-highlight`(`highlight.js`)를 채택했습니다.
- Split 모드에서 키 입력 즉시 프리뷰가 갱신되어야 하므로 비동기 하이라이터(Shiki) 대비 프레임 지연 없이 동작하며, Light/Dark/Sepia 테마 CSS 변수와 직접 매핑해 일관된 대비를 유지합니다.

### 3.3 양방향 스크롤 동기화 설계
1. 프리뷰 DOM에서 `[data-source-line]` 요소들의 `(line, offsetTop)` 목록을 수집해 오름차순 앵커 배열을 구성합니다.
2. **Editor → Preview**: CodeMirror 뷰포트 최상단 라인을 기준으로 앞뒤 앵커 사이를 선형 보간(`computePreviewScrollTop`)해 프리뷰 `scrollTop`을 계산합니다.
3. **Preview → Editor**: 프리뷰 `scrollTop`에 해당하는 앞뒤 앵커 사이를 역선형 보간(`computeEditorTopLine`)해 에디터 타깃 라인을 계산합니다.
4. **무한 루프 방지**: 한쪽이 프로그래매틱 스크롤을 수행할 때 `activeScroller`를 `'editor'` 또는 `'preview'`로 `100ms` 동안 잠금(lock)하여 상대편 `onScroll` 이벤트가 역으로 되돌아오는 루프를 차단합니다.

### 3.4 Tauri 런타임 감지 및 브라우저 폴백
- `window.__TAURI_INTERNALS__` 존재 여부로 데스크톱 Tauri 환경과 순수 브라우저(Vite 개발/프리뷰) 환경을 구분합니다.
- 브라우저 환경에서도 `<input type="file">` 열기와 Blob 다운로드 저장으로 폴백하여 UI와 렌더링 검증을 막힘없이 수행할 수 있습니다.

---

## 4. IPC 커맨드 명세 (M1)

| 커맨드 | 입력 | 출력 | 동작 |
| :--- | :--- | :--- | :--- |
| `read_markdown_file` | `path: String` | `FileReadResult { path, name, content, eol, modified_at }` | UTF-8 파일 읽기, `\r\n` 포함 여부로 `CRLF`/`LF` 판별 후 에디터용 `\n` 정규화 반환 |
| `write_markdown_file` | `path: String, content: String, eol: String` | `FileWriteResult { modified_at }` | 입력 텍스트를 `\n` 정규화 후 `eol`(`CRLF`/`LF`)에 맞춰 변환해 디스크에 저장 |
| `get_launch_args` | 없음 | `Vec<String>` | 실행 인자 중 `--` 플래그를 제외한 초기 파일/경로 인자 목록 반환 |

---

## 5. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — 마크다운 파이프라인(GFM, 코드 하이라이팅, `data-source-line`, XSS 정제), 스크롤 동기화 보간, 탭 스토어 단위 테스트 전체 통과.
3. `npm run build` — 프로덕션 번들(`dist/`) 오류 없이 빌드 완료.
4. `cargo test --manifest-path src-tauri/Cargo.toml` — Rust 백엔드 컴파일 및 EOL/파일 I/O 단위 테스트 전체 통과.

---

## 6. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: 3개 테스트 파일, 8개 테스트 전체 통과
  - `src/lib/scrollSync.test.ts` (2 tests)
  - `src/stores/useTabsStore.test.ts` (3 tests)
  - `src/lib/markdown/pipeline.test.tsx` (3 tests)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/` 프로덕션 번들 생성 확인)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (MSVC BuildTools 환경에서 Tauri v2 컴파일 및 Rust 단위 테스트 3건 통과: `detects_and_normalizes_eol`, `apply_eol_avoids_double_cr`, `read_write_roundtrip_preserves_eol`)
