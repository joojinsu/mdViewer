# M8: 단일 인스턴스 재사용 · 파일/탭 전환 시 상위 폴더 자동 연동 (`v0.1.2`)

## 1. 목표 및 배경
파일 탐색기에서 `.md` 문서를 더블클릭하거나 앱에서 파일을 열 때 다음 두 가지 사용성을 개선합니다.

1. **단일 인스턴스 창 재사용 (Single Instance)**:
   - 이미 `mdViewer`가 실행 중일 때 `.md` 파일을 클릭하면 새 프로세스/창을 띄우지 않고 기존 창을 최상단으로 복원·포커스한 뒤 해당 파일을 새 탭으로 엽니다(이미 열린 파일이면 해당 탭으로 전환).
2. **상위 폴더 자동 열기 (Auto-Open Parent Folder)**:
   - OS 더블클릭 실행, `파일 열기(Ctrl/Cmd+O)`, Tauri 드래그&드롭으로 파일을 열 때 사이드바 파일 탐색기를 자동으로 엽니다.
   - 이미 열린 워크스페이스 하위 파일이면 현재 폴더를 유지한 채 해당 파일 위치까지 트리를 자동으로 펼치고, 다른 폴더의 파일이면 그 파일의 상위 폴더를 워크스페이스로 엽니다.
3. **기본 `Welcome.md` 탭 대체**:
   - 수정하지 않은 기본 `Welcome.md` 탭만 열려 있는 상태에서 파일을 열면 `Welcome.md`를 깔끔하게 대체하고 요청한 파일만 표시합니다.

## 2. 아키텍처 및 주요 설계

### 2.1 Rust 단일 인스턴스 & 경로 정규화 (`src-tauri/`)
- **`tauri-plugin-single-instance`**: `tauri::Builder::default()` 최상단에 등록해 2차 실행 인자(`argv`, `cwd`)를 가로채 메인 창(`main`)을 `unminimize` / `show` / `set_focus` 하고 프론트엔드로 `single-instance-args` 이벤트를 전송합니다.
- **macOS `RunEvent::Opened` 지원**: macOS 파일 연결 실행 시 `file://` URL을 로컬 경로로 변환해 동일한 `single-instance-args` 경로로 처리합니다.
- **`extract_path_args(argv, cwd)` (`fs_ops.rs`)**: 플래그(`-...`)를 걸러내고 상대 경로를 `cwd` 기준으로 해석하며 Windows `\\?\` verbatim 접두사를 제거해 초기 실행 인자와 단일 인스턴스 인자의 형식을 통일합니다.
- **`scan_dir` 권한 오류 내성**: 접근 권한 없는 하위 폴더(예: Windows 정션)에서 트리 전체가 실패하지 않고 해당 항목만 건너뜁니다.

### 2.2 프론트엔드 워크스페이스·탭 동기화 (`src/`)
- **`pathUtils.ts`**: `normalizePathForCompare`, `isSamePath`, `isPathInsideDir`, `getAncestorDirsBetween` 추가(드라이브 대소문자 및 `/`·`\` 혼용 경계 안전 비교).
- **`useWorkspaceStore.syncWorkspaceForFile` & 요청 순서 방어**: 열린 파일이 현재 `rootPath` 내부면 필요한 경우 트리를 갱신한 뒤 조상 디렉터리 노드를 모두 펼치고(`expandedDirs`), 외부면 `getParentDir(filePath)`로 워크스페이스를 전환합니다. 또한 `treeRequestSeq` 기반 요청 시퀀스 가드를 두어 빠른 탭/폴더 전환 시 지연된 이전 트리 응답이 최신 상태를 덮어쓰지 않도록 보장합니다.
- **`useTabsStore` (`openFromDialog` / `openFromPath`)**: `isSamePath` 기반 중복 탭 방지 및 미수정 기본 `tab-welcome` 대체 후 연 파일 경로 반환.
- **`App.tsx` 활성 탭 트리 자동 동기화**: `getLaunchArgs`, `onSingleInstanceArgs`, `onDragDropEvent`, `handleOpenFile`에 더해, **이미 열려 있는 탭 간 이동(`activeTab.filePath` 변경)** 시에도 백그라운드에서 `syncWorkspaceForFile`을 호출해 파일 트리를 자동 동기화합니다(사이드바 열림 여부나 목차·검색 탭 선택은 유지).
- **`FileTreePanel.tsx` 활성 강조 & 자동 스크롤**: 단순 문자열 비교 대신 `isSamePath`로 활성 파일을 강조하고 `scrollIntoView({ block: 'nearest' })`로 트리 영역 내 가시성을 유지합니다.

## 3. 수정 및 추가 파일 목록
- `docs/M8-single-instance-auto-folder.md` (신규)
- `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` (`0.1.2` 버전 업 + `tauri-plugin-single-instance`)
- `src-tauri/src/lib.rs`, `src-tauri/src/commands/fs_ops.rs`
- `src/lib/pathUtils.ts`, `src/lib/pathUtils.test.ts`
- `src/lib/tauriApi.ts`
- `src/stores/useWorkspaceStore.ts`, `src/stores/useWorkspaceStore.test.ts`, `src/stores/useTabsStore.ts`, `src/stores/useTabsStore.test.ts`
- `src/components/layout/FileTreePanel.tsx`, `src/App.tsx`, `scripts/package-win.ps1`, `docs/PACKAGING.md`, `README.md`

## 4. 검증 계획
1. `npx tsc --noEmit` — TypeScript 타입 오류 0건
2. `npm run test` — `pathUtils.test.ts`, `useTabsStore.test.ts` 포함 전체 Vitest 통과
3. `npm run build` — Vite 프로덕션 빌드 성공
4. `cargo test --manifest-path src-tauri\Cargo.toml --offline` — `extract_path_args` 단위 테스트 포함 전체 Rust 테스트 통과
5. `scripts/package-win.ps1` — `v0.1.2` Windows 설치 파일 2종 + 포터블 ZIP + `SHA256SUMS.txt` 생성 검증

## 5. 검증 결과
- `npx tsc --noEmit`: 오류 0건 통과
- `npm run test`: Vitest **15개 테스트 파일 / 48개 테스트 모두 통과** (`pathUtils.test.ts` 4개, `useTabsStore.test.ts` 5개, `useWorkspaceStore.test.ts` 3개 포함)
- `npm run build`: `tsc --noEmit && vite build` 프로덕션 번들 빌드 성공 (`dist/index.html` 및 애셋 생성)
- `cargo test --manifest-path src-tauri\Cargo.toml --offline`: Rust 단위 테스트 **9 passed / 0 failed** 통과 (`extract_path_args_filters_flags_resolves_cwd_and_strips_verbatim` 포함)
- `powershell -ExecutionPolicy Bypass -File scripts/package-win.ps1`: `v0.1.2` Windows 설치 파일 (`mdViewer_0.1.2_x64-setup.exe`, `mdViewer_0.1.2_x64_en-US.msi`), 포터블 ZIP (`mdViewer-0.1.2-win-x64-portable.zip`), `SHA256SUMS.txt` 생성 완료

