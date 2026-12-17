# M4 구현서 — 파일/폴더 워크스페이스 & 에셋 관리

> **마일스톤**: Milestone 4 (M4)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **선행 문서**: [M1-implementation.md](./M1-implementation.md), [M2-implementation.md](./M2-implementation.md), [M3-implementation.md](./M3-implementation.md)  
> **작성일**: 2026-12-17

---

## 1. M4 목표 및 범위

M4는 단일 파일 열람/편집에서 나아가 **폴더(워크스페이스) 단위 탐색기·파일 CRUD·전체 검색·멀티 탭 복원**과 **이미지 붙여넣기/드래그&드롭 자동 저장 및 로컬 상대경로 이미지 렌더링**을 완성하는 단계입니다.

### In-Scope (M4 포함 범위)
- **좌측 사이드바 3-탭 통합 (`Sidebar`)**: `[파일 | 목차 | 검색]` 탭 전환, 폴더 열기(`Ctrl/Cmd+Shift+O`), 최근 폴더 목록 표시.
- **파일 트리 관리 (`FileTreePanel`)**: 최대 12단계 재귀 스캔(`.git`, `node_modules`, `target`, `dist` 제외, 숨김 파일 필터), 새 파일/새 폴더 생성, 이름 변경, 삭제 및 열린 탭과의 경로 동기화.
- **워크스페이스 전체 검색 (`WorkspaceSearchPanel`)**: 파일명 + 본문 라인 매칭 검색(`Ctrl/Cmd+Shift+G`), 대소문자 구분 토글, 결과 클릭 시 해당 파일 열기 및 라인 점프.
- **멀티 탭 고도화**: 최근 닫은 탭 스택(`closedTabs`, 최대 15개) 및 복원(`Ctrl/Cmd+Shift+T`), 최근 연 파일/폴더 영속화.
- **이미지 에셋 자동 저장 & 로컬 이미지 렌더링**:
  - 에디터에 이미지 붙여넣기(`Ctrl/Cmd+V`) 또는 드래그&드롭 시 현재 문서 옆 `assets/`(설정 가능) 폴더에 자동 저장 후 POSIX 상대경로 `![alt](assets/...)` 삽입.
  - 미저장 신규 문서(Untitled)에서 이미지 삽입 시 먼저 문서를 저장하도록 유도(Tauri) 또는 Data URL 폴백(브라우저).
  - Tauri `protocol-asset` + `convertFileSrc`를 통한 로컬 상대경로 이미지 프리뷰 & 라이트박스 렌더링.

### Out-of-Scope (M5 ~ M6 예정)
- **M5**: 집중 읽기 모드, 타이포그래피 상세 설정 모달, 슬라이드 프레젠테이션 모드, 외부 파일 변경 감시(`notify`), 단일 HTML 및 PDF 내보내기.
- **M6**: OS 파일 연결, 비정상 종료 Draft 복구, 3대 OS 크로스플랫폼 최종 번들 검증.

---

## 2. 신규 및 수정 파일 구조

### Rust 백엔드 (`src-tauri/`)

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src-tauri/Cargo.toml`, `tauri.conf.json` | 수정 | `tauri` `protocol-asset` 피처 활성화 및 `assetProtocol` 스코프(`**`) 설정 |
| `src-tauri/src/commands/fs_ops.rs` | 수정 | `list_workspace_tree`, `create_entry`, `rename_entry`, `delete_entry` 추가 및 단위 테스트 |
| `src-tauri/src/commands/assets.rs` | 신규 | `save_image_asset` 구현(경로 탈출 방지, 충돌 자동 넘버링, POSIX `/` 상대경로 반환) |
| `src-tauri/src/commands/search.rs` | 신규 | `search_workspace` 구현(파일명 + 본문 라인 검색, 대소문자 옵션, 최대 300건) |
| `src-tauri/src/commands/mod.rs`, `lib.rs` | 수정 | 신규 커맨드 모듈 export 및 `generate_handler!` 등록 |

### 프론트엔드 (`src/`)

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src/lib/pathUtils.ts` | 신규 | Windows/POSIX 겸용 `resolveRelativePath`, `getParentDir`, `joinPath`, `buildPastedImageFileName` |
| `src/lib/tauriApi.ts` | 수정 | `openFolderDialog`, `listWorkspaceTree`, CRUD/에셋/검색 IPC 래퍼 및 `resolveImageSrc` |
| `src/stores/useSettingsStore.ts` | 수정 | `sidebarTab`, `assetFolderName`, `showHiddenFiles`, `recentFiles`, `recentFolders` 상태 추가 |
| `src/stores/useWorkspaceStore.ts` | 신규 | 워크스페이스 트리, 확장 상태, CRUD, 워크스페이스 검색 상태 관리 |
| `src/stores/useTabsStore.ts` | 수정 | `closedTabs` + `reopenLastClosedTab`, `updateTabPath`, `closeTabByPath`, 최근 파일 기록 |
| `src/components/layout/Sidebar.tsx` | 신규 | `[파일 | 목차 | 검색]` 탭 전환 좌측 사이드바 컨테이너 |
| `src/components/layout/FileTreePanel.tsx` | 신규 | 재귀 파일 트리, 폴더 열기/최근 폴더, 파일·폴더 CRUD 액션 |
| `src/components/layout/WorkspaceSearchPanel.tsx` | 신규 | 디바운스 워크스페이스 검색 입력, 대소문자 토글, 결과 라인 점프 |
| `src/components/layout/OutlinePanel.tsx` | 수정 | `Sidebar` 내부 패널로 동작하도록 레이아웃 정리 |
| `src/components/layout/TopBar.tsx`, `src/App.tsx` | 수정 | `[폴더 열기]` 버튼, `Sidebar` 통합, `Ctrl/Cmd+Shift+O/T/G` 단축키, 미저장 문서 저장 유도 |
| `src/lib/markdown/pipeline.ts`, `MarkdownPreview.tsx` | 수정 | `docPath` 전달 및 `resolveImageSrc`를 통한 로컬 상대경로 이미지·라이트박스 렌더링 |
| `src/components/editor/CodeMirrorEditor.tsx` | 수정 | 이미지 붙여넣기(`onPaste`) 및 드래그&드롭(`onDrop`) → `assets/` 저장 및 마크다운 삽입 |
| `src/i18n/ko.json`, `src/i18n/en.json` | 수정 | 워크스페이스·파일 트리·검색·에셋 관련 한/영 다국어 키 추가 |

---

## 3. IPC 커맨드 명세 (M4 추가분)

| 커맨드 | 입력 | 출력 | 동작 |
| :--- | :--- | :--- | :--- |
| `list_workspace_tree` | `rootPath`, `showHidden` | `Vec<FileNode>` | 폴더 우선 정렬된 마크다운/텍스트 파일 트리 반환 |
| `create_entry` | `path`, `isDir` | `()` | 새 파일 또는 새 디렉토리 생성(중복 시 오류) |
| `rename_entry` | `oldPath`, `newPath` | `()` | 파일/디렉토리 이름 및 경로 변경 |
| `delete_entry` | `path` | `()` | 파일 또는 디렉토리 삭제 |
| `save_image_asset` | `docPath`, `assetDirName`, `fileName`, `bytes` | `SavedAssetResult` | 문서 옆 `assets/`에 이미지 저장 및 POSIX 상대경로 반환 |
| `search_workspace` | `rootPath`, `query`, `caseSensitive` | `Vec<SearchMatch>` | 워크스페이스 내 파일명 및 본문 일치 라인 검색 |

---

## 4. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — 기존 M1~M3 테스트 + M4 신규 테스트(`pathUtils.test.ts`, 확장 `useTabsStore.test.ts`) 전체 통과.
3. `npm run build` — 프로덕션 빌드(`dist/`) 성공.
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — Rust 단위 테스트(`fs_ops`, `assets`, `search`) 전체 통과.

---

## 5. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: 10개 테스트 파일, 29개 테스트 전체 통과
  - M1~M3 테스트 9개 파일 (25 tests) + M4 신규/확장 테스트:
    - `src/lib/pathUtils.test.ts` (3 tests)
    - `src/stores/useTabsStore.test.ts` (4 tests: 닫은 탭 복원 및 경로 변경 동기화 포함)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/` 프로덕션 빌드 완료)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (`protocol-asset` 포함 컴파일 및 Rust 단위 테스트 6건 통과: `fs_ops` 4건 + `assets` 1건 + `search` 1건)
