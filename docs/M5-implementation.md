# M5 구현서 — 리더/발표 모드, 설정, 외부 변경 감지 & 내보내기

> **마일스톤**: Milestone 5 (M5)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **선행 문서**: [M1-implementation.md](./M1-implementation.md) ~ [M4-implementation.md](./M4-implementation.md)  
> **작성일**: 2026-12-17

---

## 1. M5 목표 및 범위

M5는 **보기(View) UX의 정점(집중 읽기 모드, 리더 타이포그래피 커스터마이징, 슬라이드 프레젠테이션)**과 **문서 안전성(외부 변경 감지 + 충돌 해결 배너, 선택적 자동저장)**, 그리고 **외부 공유를 위한 내보내기(단일 HTML & 인쇄 최적화 PDF)**를 완성하는 단계입니다.

### In-Scope (M5 포함 범위)
- **집중 읽기 모드 (`Focus Mode`)**: `F11` 또는 `Ctrl/Cmd+Shift+F`로 상단 바·사이드바·상태바를 숨기고 본문 읽기/쓰기에 집중, 마우스 호버로 표시되는 종료 버튼 및 `Esc` 복귀.
- **상세 설정 모달 (`SettingsModal`, `Ctrl/Cmd+,`)**:
  - 화면 & 언어: 한국어/영어, Light/Dark/Sepia/System 테마, Frontmatter 카드 표시 여부.
  - 리더 타이포그래피: 본문 글꼴(`산세리프` / `세리프` / `모노스페이스`), 글꼴 크기(`13~22px`), 줄간격(`1.4~2.0`), 본문 폭(`Narrow` / `Medium` / `Wide` / `Full`).
  - 에디터 & 저장: 에디터 글꼴 크기, 줄 번호/자동 줄바꿈, 선택적 자동저장(Auto Save + 디바운스 간격).
  - 워크스페이스 & 에셋: 이미지 저장 폴더명(`assets`), 숨김 파일 표시 여부.
- **슬라이드 프레젠테이션 모드 (`SlidePresenter`, `F5` / `Ctrl/Cmd+Shift+P`)**:
  - YAML Frontmatter를 제외하고 코드 펜스 외부의 `---` 수평선 기준으로 슬라이드 자동 분할.
  - 풀스크린 발표 뷰, `←/→/Space/PageUp/PageDown/Home/End` 키보드 탐색, `G` 전체 슬라이드 그리드 오버뷰, `Esc` 종료, 진행률 바.
- **외부 파일 변경 감지 (`notify` 기반) & 자동저장**:
  - Rust `FileWatcherState`가 열린 파일의 부모 디렉토리를 감시하고 자체 저장 이벤트(`1200ms` 윈도우)를 필터링.
  - 미저장 편집이 없을 때 자동 리로드(+ 토스트 알림), 미저장 편집이 있을 때 `ConflictBanner` 표시(`[디스크 버전 불러오기]`, `[내 편집 유지]`, `[다른 이름으로 저장]`).
  - 설정에서 자동저장을 켜면 입력 중단 후 디바운스 저장.
- **HTML & PDF 내보내기**:
  - 단일 HTML: 테마 CSS + KaTeX 스타일 + 렌더링된 Mermaid SVG + (옵션) 로컬 이미지 Base64 인라인 포함 독립 `.html` 저장.
  - PDF 내보내기: `@media print` 전용 스타일시트(`print.css`) 적용 후 네이티브 인쇄/PDF 저장 호출.

### Out-of-Scope (M6 예정)
- OS 파일 연결 번들 설정(`.md` 기본 열기 프로그램 연결), 비정상 종료 Draft 스냅샷 복구, GitHub Actions 3대 OS 빌드 CI 및 최종 검증.

---

## 2. 신규 및 수정 파일 구조

### Rust 백엔드 (`src-tauri/`)

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src-tauri/Cargo.toml` | 수정 | `notify = "7"` 크레이트 추가 |
| `src-tauri/src/watcher.rs` | 신규 | `FileWatcherState` 부모 디렉토리 ref-counted 감시, `self_saves` 필터링, `fs-file-changed` 이벤트 발행 |
| `src-tauri/src/commands/fs_ops.rs` | 수정 | `write_markdown_file` 저장 시 `watcher.mark_self_save()` 호출 |
| `src-tauri/src/commands/export.rs` | 신규 | 순수 Rust Base64 인코더, `write_export_file`, `read_file_as_data_uri` 커맨드 |
| `src-tauri/src/commands/mod.rs`, `lib.rs` | 수정 | `watcher` 상태 초기화 및 `watch_file`, `unwatch_file`, `write_export_file`, `read_file_as_data_uri` 등록 |

### 프론트엔드 (`src/`)

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src/lib/markdown/slideSplitter.ts` | 신규 | Frontmatter·코드 펜스 안전 `---` 슬라이드 분할기 |
| `src/lib/exporter.ts` | 신규 | `buildStandaloneHtml`, CSS 수집, 로컬 이미지 Base64 인라인 및 단일 HTML 저장 |
| `src/styles/print.css`, `src/index.css` | 신규/수정 | `@media print` 인쇄/PDF 최적화 스타일 |
| `src/lib/tauriApi.ts` | 수정 | `watchFile`, `unwatchFile`, `onExternalFileChanged`, `saveHtmlExportDialog`, `readFileAsDataUri` |
| `src/stores/useSettingsStore.ts` | 수정 | 집중 모드, 리더 타이포그래피, 에디터 폰트 크기, 자동저장 설정 추가 |
| `src/stores/useTabsStore.ts` | 수정 | `externalChanged` 플래그, `markExternalChanged`, `dismissExternalChange`, `reloadTabFromDisk` |
| `src/components/modals/SettingsModal.tsx` | 신규 | 화면·리더·에디터·자동저장·에셋 통합 설정 모달 |
| `src/components/modals/ConflictBanner.tsx` | 신규 | 외부 파일 수정 충돌 해결 배너 |
| `src/components/viewer/SlidePresenter.tsx` | 신규 | 풀스크린 슬라이드 발표 및 그리드 오버뷰 컴포넌트 |
| `src/lib/markdown/pipeline.ts`, `MarkdownPreview.tsx` | 수정 | `data-raw-src` 보존, 리더 타이포그래피 스타일 적용, `getPreviewElement()` 노출 |
| `src/components/editor/CodeMirrorEditor.tsx` | 수정 | 에디터 글꼴 크기(`fontSize`) 동적 반영 |
| `src/components/layout/TopBar.tsx`, `Sidebar.tsx`, `StatusBar.tsx` | 수정 | 슬라이드·집중 모드·내보내기(HTML/PDF)·설정 버튼 및 `no-print` 마킹 |
| `src/App.tsx` | 수정 | 집중 모드, 설정 모달, 슬라이드 발표, 파일 감시/자동저장/충돌 배너, 내보내기 오케스트레이션 |
| `src/i18n/ko.json`, `src/i18n/en.json` | 수정 | 설정·슬라이드·충돌·내보내기·집중 모드 한/영 번역 키 추가 |

---

## 3. 핵심 설계 상세

1. **원자적 저장 대응 파일 감시 (`watcher.rs`)**:
   - 일부 에디터(VS Code, Vim 등)는 임시 파일 작성 후 rename으로 덮어쓰기 때문에 파일 자체 대신 **부모 디렉토리**를 ref-counted 방식으로 감시하고 이벤트 경로를 `canonicalize`하여 열린 파일과 매칭합니다.
   - `write_markdown_file` 호출 시 `1200ms` 동안 해당 경로를 `self_saves`에 기록해 앱 자신의 저장이 외부 변경 배너를 오발동하지 않도록 방지합니다.
2. **슬라이드 분할 안정성 (`slideSplitter.ts`)**:
   - 문서 최상단 YAML Frontmatter(`--- ... ---`)를 먼저 제거한 뒤, ` ``` ` 또는 `~~~` 코드 블록 상태를 추적하면서 코드 블록 바깥의 `---` 라인만 슬라이드 구분자로 처리합니다.

---

## 4. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — 기존 M1~M4 테스트 + M5 신규 테스트(`slideSplitter.test.ts`, `exporter.test.ts`) 전체 통과.
3. `npm run build` — 프로덕션 빌드(`dist/`) 성공.
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — Rust 단위 테스트(`fs_ops`, `assets`, `search`, `watcher`, `export`) 전체 통과.

---

## 5. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: 12개 테스트 파일, 32개 테스트 전체 통과
  - M1~M4 테스트 10개 파일 (29 tests) + M5 신규 테스트 2개 파일 (3 tests):
    - `src/lib/markdown/slideSplitter.test.ts` (2 tests)
    - `src/lib/exporter.test.ts` (1 test)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/` 프로덕션 빌드 완료)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (`notify v7.0.0` 포함 컴파일 및 Rust 단위 테스트 8건 전체 통과: `fs_ops` 4건 + `assets` 1건 + `search` 1건 + `watcher` 1건 + `export` 1건)
