# M7: 기본 보기 모드, 읽기 전용 잠금 및 보기 인라인 블록 편집 구현서

## 1. 목표 및 배경
기존 `mdViewer`는 기본 모드가 `split`(분할)이며, 별도의 잠금 장치 없이 즉시 편집 가능한 상태였습니다.
문서 열람 위주의 사용 경험과 안전한 문서 보호를 위해 다음 동작을 구현합니다.

1. **기본값 변경**: 앱 실행 시 기본 모드는 **보기(`view`)**, 기본 편집 상태는 **읽기 전용(`isEditable: false`)** 으로 시작합니다.
2. **전역 잠금/해제 토글**: `TopBar`와 `StatusBar`, 단축키 `Ctrl/Cmd+L`을 통해 **🔒 읽기 전용** / **✏️ 수정 모드**를 즉시 전환합니다.
   - 보기(`view`), 분할(`split`), 소스(`source`) 모든 모드에 동일하게 적용됩니다.
   - **새 문서(`Ctrl/Cmd+N`)** 생성 시에는 즉시 작성할 수 있도록 자동으로 **수정 모드(`isEditable = true`)** 를 활성화합니다.
3. **보기 모드 인라인 블록 편집 (Live Block Edit)**:
   - 보기 모드 + 수정 모드일 때, 렌더링된 문서의 블록(문단, 제목, 목록, 인용문, 콜아웃, 수식 등)을 클릭하면 해당 블록이 그 자리에서 인라인 마크다운 편집기로 전환됩니다.
   - 코드 블록 및 Mermaid 다이어그램은 우상단 호버 `[편집]` 버튼을 제공하여 복사/확대 기능과 충돌하지 않도록 합니다.
   - 테이블 블록을 클릭하면 기존 `TableEditorModal`을 열어 표 구조를 편집합니다.
   - 문서 하단의 `[+ 새 블록 추가]` 버튼으로 새 마크다운 블록을 이어서 작성할 수 있습니다.
4. **분할/소스 모드 읽기 전용 보호**:
   - 읽기 전용 상태에서는 CodeMirror에 `EditorState.readOnly` 및 `EditorView.editable(false)`를 적용하고, `EditorToolbar`를 숨기며 슬래시 메뉴(`/`)와 이미지 붙여넣기/드롭을 차단합니다.
   - 에디터 상단에 1줄 안내 배너와 `[수정 모드로 전환]` 버튼을 제공합니다.

## 2. 아키텍처 및 주요 설계

### 2.1 상태 관리 (`useSettingsStore`)
- `viewMode` 기본값: `'split'` -> `'view'`
- 신규 상태: `isEditable: boolean` (기본값 `false`), `setEditable(editable: boolean)`, `toggleEditable()`
- `zustand/persist` 마이그레이션 (`version: 2`): 기존 `version < 2` 사용자 설정에서도 기본 보기 + 읽기 전용(`viewMode: 'view'`, `isEditable: false`)이 적용되도록 마이그레이션합니다.

### 2.2 소스 라인 기반 블록 편집 유틸 (`src/lib/markdown/blockEditor.ts`)
- `SourceLineRange`: `{ startLine: number; endLine: number }` (1-based inclusive)
- `extractLines(docText, range)`: `\r\n`과 `\n`을 모두 보존하면서 1-based 라인 범위의 원본 마크다운 추출
- `replaceLines(docText, range, replacement)`: 해당 라인 범위를 수정된 마크다운으로 치환 (빈 문자열 입력 시 블록 제거 및 여분 공백 정리)
- `appendNewBlock(docText, blockText)`: 문서 끝에 빈 줄 구분 후 새 블록 추가

### 2.3 보기 모드 보더리스 커서 편집 (`InlineBlockEditor` + `pipeline.ts` + `MarkdownPreview.tsx`)
- **보더리스 라이브 프리뷰 (Typora/Obsidian 스타일)**: 테두리·툴바·적용/취소 박스 없이 클릭한 블록의 글꼴·크기·여백을 유지한 투명 `<textarea>`(`md-live-editor`)로 그 자리에서 커서가 바로 진입합니다.
- **대상별 상호작용**:
  - 문단·제목·목록·인용문·콜아웃(`NOTE`/`TIP`/`IMPORTANT`/`WARNING`/`CAUTION`)·수식(`$$...$$`)·코드 본문 클릭 시 즉시 보더리스 커서 편집 진입 (`data-edit-block-btn` 호버 `[편집]` 버튼 지원 포함).
  - 표(`<table>`) 클릭 시 `TableEditorModal`, Mermaid 다이어그램 호버 `[편집]` 클릭 시 보더리스 커서 편집, 링크·체크박스·복사 버튼·이미지/Mermaid 확대는 기존 동작 유지.
- **연속 편집 및 안정화**:
  - `pipeline.ts`에서 `MarkdownRenderContext` + 모듈 레벨 `STABLE_COMPONENTS`를 사용하여 스크롤·목차·상태 갱신 시 콜아웃과 코드 블록이 리마운트되며 클릭/편집이 유실되는 현상을 제거했습니다.
  - `rehypeCaptureMathSourceLines` / `rehypeRestoreMathSourceLines`를 추가해 `rehypeKatex` 변환 후에도 디스플레이 수식(`katex-display`)에 `data-source-line`/`data-source-end`가 유지됩니다.
  - 다른 블록 클릭 시 기존 블록을 원자적으로 저장(`adjustRangeAfterDocChange`)하고 클릭 지점과 가장 가까운 커서 위치(`estimateCursorOffset`)로 즉시 전환하며, 첫 줄 `↑` / 마지막 줄 `↓` 이동, `Ctrl/Cmd+Enter` 적용, `Esc` 취소, `Tab` 2칸 들여쓰기, 바깥 여백 클릭 저장을 지원합니다.

## 3. 수정 및 추가 파일 목록
- `docs/M7-view-edit-mode.md` (신규)
- `src/lib/markdown/blockEditor.ts` (신규)
- `src/lib/markdown/blockEditor.test.ts` (신규)
- `src/components/viewer/InlineBlockEditor.tsx` (신규)
- `src/stores/useSettingsStore.ts` (수정)
- `src/i18n/ko.json`, `src/i18n/en.json` (수정)
- `src/components/viewer/CalloutBlock.tsx`, `CodeBlock.tsx`, `MermaidBlock.tsx` (수정)
- `src/lib/markdown/pipeline.ts`, `pipeline.test.tsx` (수정)
- `src/components/viewer/MarkdownPreview.tsx`, `src/styles/markdown.css` (수정)
- `src/components/editor/CodeMirrorEditor.tsx` (수정)
- `src/components/layout/TopBar.tsx`, `StatusBar.tsx` (수정)
- `src/App.tsx`, `README.md` (수정)

## 4. 검증 계획
1. `npx tsc --noEmit` — TypeScript 타입 오류 0건 확인
2. `npm run test` — `blockEditor.test.ts`, `pipeline.test.tsx` 등 전체 Vitest 스위트 통과 확인
3. `npm run build` — Vite 프로덕션 번들 빌드 성공 확인
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — Rust 단위 테스트 통과 확인

## 5. 검증 결과
- `npx tsc --noEmit`: 오류 0건 통과
- `npm run test`: Vitest **14개 테스트 파일 / 43개 테스트 모두 통과** (`blockEditor.test.ts` 6개, `pipeline.test.tsx` 9개 포함)
- `npm run build`: `tsc --noEmit && vite build` 프로덕션 번들 빌드 성공 (`dist/index.html` 및 애셋 생성)
- `cargo test --manifest-path src-tauri/Cargo.toml --offline`: Rust 단위 테스트 **8 passed / 0 failed** 통과
- `cargo build --manifest-path src-tauri\Cargo.toml --release --features custom-protocol --offline`: 단독 실행 릴리스 바이너리(`src-tauri/target/release/mdviewer.exe`) 재빌드 완료

