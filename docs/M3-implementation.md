# M3 구현서 — 파워 에디터 기능 완성

> **마일스톤**: Milestone 3 (M3)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **선행 문서**: [M1-implementation.md](./M1-implementation.md), [M2-implementation.md](./M2-implementation.md)  
> **작성일**: 2026-12-17

---

## 1. M3 목표 및 범위

M3는 **편집(Edit)** 기능을 파워 유저 수준으로 끌어올리는 단계로, CodeMirror 6 위에 **서식 툴바·표준 단축키·슬래시(`/`) 빠른 삽입 메뉴·시각적 표(Table) 편집 도우미·정규식 찾기/바꾸기 스타일 통합·스마트 리스트**를 구축합니다.

### In-Scope (M3 포함 범위)
- **서식 툴바 (`EditorToolbar`) & 단축키**: Split/Source 모드에서 굵게(`Mod+B`), 기울임(`Mod+I`), 취소선(`Mod+Shift+X`), 인라인 코드(``Mod+` ``), 제목(`H1~H3`), 인용문, 목록(글머리/번호/체크), 링크(`Mod+K`), 이미지, 코드 블록, 수식 블록, 콜아웃 5종 드롭다운, Mermaid 템플릿 드롭다운, 구분선, 찾기/바꾸기(`Mod+F` / `Mod+H`) 제공.
- **슬래시(`/`) 빠른 삽입 메뉴 (`SlashMenu`)**: 줄 시작 또는 공백 뒤 `/` 입력 시 커서 좌표 근처에 명령 팔레트 표시, 한/영 키워드 실시간 필터링 및 키보드(`↑`/`↓`/`Enter`/`Tab`/`Esc`) 선택.
- **표(Table) 시각적 생성·편집 모달 (`TableEditorModal`)**: 새 표 생성(`행 × 열`)뿐 아니라 커서가 기존 마크다운 표 내부에 있을 때 컨텍스트 버튼이 `표 편집`으로 전환되며, 셀 편집·행/열 추가·삭제·열 정렬(`left`/`center`/`right`) 후 정렬된 GFM 마크다운 표로 원위치 반영.
- **찾기/바꾸기 테마 통합**: CodeMirror 6 `@codemirror/search` 패널(대소문자/단어/정규식/바꾸기/모두 바꾸기)을 Light/Dark/Sepia CSS 변수와 조화되도록 커스텀 스타일링하고 `Mod+H` 단축키 연결.
- **마크다운 스마트 리스트 (`smartList.ts`)**: 체크리스트(`- [ ]`), 글머리(`-`/`*`/`+`), 번호 목록(`1.`)에서 `Enter` 시 다음 항목 자동 생성(번호 자동 증가), 빈 항목에서 `Enter` 시 목록 해제, `Tab`/`Shift+Tab`으로 들여쓰기/내어쓰기.

### Out-of-Scope (M4 ~ M6 예정)
- **M4**: 사이드바 폴더 파일 트리, 파일/폴더 CRUD, 워크스페이스 전체 검색, 붙여넣기/드래그&드롭 이미지 `./assets/` 자동 저장.
- **M5**: 집중 읽기 모드, 타이포그래피 커스터마이징, 슬라이드 프레젠테이션 모드, 외부 변경 감지(`notify`), HTML/PDF 내보내기.
- **M6**: OS 파일 연결, 비정상 종료 Draft 복구, 3대 OS 크로스플랫폼 최종 패키징.

---

## 2. 신규 및 수정 파일 구조

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src/lib/editor/tableParser.ts` | 신규 | GFM 파이프 표 파싱(`parseMarkdownTable`), 커서 줄 기반 표 범위 탐색(`findTableAtLine`), 정렬/이스케이프 포함 직렬화(`serializeMarkdownTable`) |
| `src/lib/editor/smartList.ts` | 신규 | CodeMirror `Prec.high` 키맵 기반 스마트 리스트 `Enter` 이어쓰기/해제 및 `Tab`/`Shift+Tab` 들여쓰기 |
| `src/lib/editor/markdownCommands.ts` | 신규 | 텍스트 감싸기, 제목/접두사 토글, 링크·코드·수식·콜아웃·Mermaid 삽입 커맨드 및 서식 단축키 키맵 |
| `src/lib/editor/slashItems.ts` | 신규 | 17종 슬래시 명령 카탈로그 및 한/영 키워드 검색 필터 |
| `src/components/editor/EditorToolbar.tsx` | 신규 | Split/Source 상단 서식 툴바 및 콜아웃/Mermaid 드롭다운, 표 컨텍스트 버튼 |
| `src/components/editor/SlashMenu.tsx` | 신규 | 커서 위치 기반 플로팅 슬래시 빠른 삽입 팝오버 |
| `src/components/editor/TableEditorModal.tsx` | 신규 | 행/열 편집, 정렬 토글, 실시간 GFM 미리보기를 포함한 표 생성/편집 모달 |
| `src/components/editor/CodeMirrorEditor.tsx` | 수정 | 스마트 리스트·서식 키맵 결합, `/` 트리거 감지, capture-phase 키보드 인터셉트, 툴바/슬래시/표 모달 통합 |
| `src/styles/editor.css` | 신규 | CodeMirror 검색/바꾸기 패널(`.cm-panel.cm-search`) 및 에디터 툴바 스타일 |
| `src/index.css` | 수정 | `editor.css` 임포트 추가 |
| `src/i18n/ko.json`, `src/i18n/en.json` | 수정 | `editorToolbar`, `slash`, `tableModal` 한/영 번역 키 추가 |
| `src/stores/useTabsStore.ts` | 수정 | Welcome 샘플에 M3 완료 체크리스트 및 슬래시/표 편집 안내 반영 |

---

## 3. 핵심 설계 상세

1. **단축키 충돌 방지**:
   - `Mod+S` / `Mod+Shift+S` (저장 / 다른 이름으로 저장)와 `Mod+\` (목차 사이드바)는 앱 전역 단축키로 유지하고, 취소선은 `Mod+Shift+X`로 매핑해 충돌을 피합니다.
   - `Mod+F`는 `Split`/`Source` 모드에서는 CodeMirror 검색 패널이 처리하고 `View` 모드에서는 `ViewerSearchBar`가 처리합니다. `Mod+H`는 에디터 내 찾기/바꾸기 패널을 즉시 엽니다.
2. **슬래시(`/`) 메뉴 키보드 인터셉션**:
   - 슬래시 메뉴가 열린 상태에서 `ArrowUp`, `ArrowDown`, `Enter`, `Tab`, `Escape` 키는 에디터 래퍼의 capture-phase `onKeyDownCapture`에서 먼저 가로채 CodeMirror가 줄바꿈이나 커서 이동을 수행하지 않도록 차단합니다.
3. **표(Table) 무손실 원위치 편집**:
   - 커서가 이동할 때마다 `findTableAtLine(docText, cursorLine)`로 현재 표 범위를 확인하고, 모달에서 적용 시 `[detected.from, detected.to]` 구간만 새 GFM 표 문자열로 정확히 치환합니다.

---

## 4. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — 기존 M1·M2 테스트 + M3 신규 단위 테스트(`tableParser.test.ts`, `smartList.test.ts`, `markdownCommands.test.ts`, `slashItems.test.ts`) 전체 통과.
3. `npm run build` — 프로덕션 번들(`dist/`) 오류 없이 빌드 완료.
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — Rust 백엔드 단위 테스트 통과.

---

## 5. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: 9개 테스트 파일, 25개 테스트 전체 통과
  - M1/M2 테스트 5개 파일 (14 tests) 통과
  - M3 신규 테스트 4개 파일 (11 tests):
    - `src/lib/editor/tableParser.test.ts` (2 tests)
    - `src/lib/editor/smartList.test.ts` (3 tests)
    - `src/lib/editor/markdownCommands.test.ts` (4 tests)
    - `src/lib/editor/slashItems.test.ts` (2 tests)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/` 프로덕션 빌드 완료)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (Rust 단위 테스트 3건 통과)
