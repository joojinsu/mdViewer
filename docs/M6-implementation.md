# M6 구현서 — OS 통합, Draft 복구, 크로스플랫폼 CI & 최종 검증

> **마일스톤**: Milestone 6 (M6)  
> **기준 명세**: [SPEC.md](./SPEC.md)  
> **선행 문서**: [M1-implementation.md](./M1-implementation.md) ~ [M5-implementation.md](./M5-implementation.md)  
> **작성일**: 2026-12-17

---

## 1. M6 목표 및 범위

M6는 **mdViewer**의 1.0 완성 단계로, **데이터 유실 방지(Draft 복구 & 닫기 가드)**, **OS 네이티브 통합(파일 연결 & 창 파일/폴더 드래그&드롭)**, **컴파일·테스트 경고 제거**, **Windows/macOS/Linux 크로스플랫폼 빌드 파이프라인(GitHub Actions) & 문서화**, 그리고 **실제 Release 바이너리 빌드 및 전체 검증**을 수행합니다.

### In-Scope (M6 포함 범위)
- **비정상 종료 대비 Draft 복구 (`draftRecovery.ts`, `DraftRecoveryBanner.tsx`)**:
  - 미저장(`isDirty`) 탭 스냅샷을 `localStorage`(`mdviewer-drafts-v1`)에 디바운스(`1200ms`) 자동 백업.
  - 앱 재시작 시 미저장 Draft가 존재하면 상단에 복구 배너 표시(`[복구하기]` / `[무시]`).
  - `beforeunload` 이벤트로 미저장 문서가 있을 때 실수로 창을 닫는 동작 방어.
- **OS 파일 연결 & 창 드래그&드롭**:
  - `tauri.conf.json` `bundle.fileAssociations`에 `.md`, `.markdown`, `.mdown`, `.mkd`, `.mdx` 등록 및 `macOS.minimumSystemVersion: "10.15"` 명시.
  - Tauri `getCurrentWebview().onDragDropEvent`로 OS 탐색기에서 앱 창으로 `.md` 파일 또는 폴더를 드롭하면 즉시 열기(브라우저 폴백 포함).
- **경고 정리**:
  - Rust `watcher.rs`의 `new_inert()`에 `#[cfg(test)]` 추가해 `dead_code` 경고 제거.
  - `pipeline.ts`의 `splitKey`를 `Object.keys` 기반 비접근 복사(`stripKeyProp`)로 개선해 React 19 `key` getter 경고 제거.
- **크로스플랫폼 CI/CD & 프로젝트 문서**:
  - `.github/workflows/ci-release.yml` (Ubuntu 검증 Job + macOS/Linux/Windows 3대 OS `tauri-action` 릴리스 빌드 매트릭스).
  - 루트 `README.md` 작성(기능 소개, 단축키, Win/macOS/Linux 빌드 가이드, 설계 문서 링크).
- **최종 릴리스 빌드 검증**: `cargo build --manifest-path src-tauri/Cargo.toml --release --offline`로 `mdviewer.exe` 생성 확인.

---

## 2. 신규 및 수정 파일 구조

| 파일 | 상태 | 책임 |
| :--- | :--- | :--- |
| `src/lib/draftRecovery.ts` | 신규 | 미저장 탭 스냅샷 저장/로드/초기화 순수 유틸리티 |
| `src/components/modals/DraftRecoveryBanner.tsx` | 신규 | 시작 시 미복구 Draft 알림 및 복구/무시 배너 |
| `src/stores/useTabsStore.ts` | 수정 | `restoreDrafts`, `openDroppedBrowserFile` 액션 추가 |
| `src/App.tsx` | 수정 | Draft 복구 수명주기, 디바운스 Draft 저장, `beforeunload` 가드, Tauri/브라우저 파일·폴더 드롭 연동 |
| `src/i18n/ko.json`, `src/i18n/en.json` | 수정 | `draft` 관련 한/영 다국어 키 추가 |
| `src-tauri/src/watcher.rs` | 수정 | `new_inert`에 `#[cfg(test)]` 적용(컴파일 경고 0건) |
| `src/lib/markdown/pipeline.ts` | 수정 | `stripKeyProp`으로 React 19 `key` 접근 경고 제거 |
| `src-tauri/tauri.conf.json` | 수정 | `fileAssociations`(`.md` 등) 및 `macOS.minimumSystemVersion` 추가 |
| `.github/workflows/ci-release.yml` | 신규 | 3대 OS(Windows/macOS/Linux) CI 검증 및 릴리스 번들 빌드 워크플로 |
| `README.md` | 신규 | 프로젝트 개요, 기능 요약, 단축키, 크로스플랫폼 실행/빌드 가이드 |

---

## 3. 검증 계획 (Definition of Done)

1. `npx tsc --noEmit` — TypeScript 타입 오류 0건.
2. `npm run test` — M1~M6 전체 Vitest 테스트 통과(경고 없는 클린 실행).
3. `npm run build` — 프로덕션 번들(`dist/`) 빌드 성공.
4. `cargo test --manifest-path src-tauri/Cargo.toml --offline` — 경고 0건 및 Rust 단위 테스트 8건 전체 통과.
5. `cargo build --manifest-path src-tauri/Cargo.toml --release --features custom-protocol --offline` — 프론트엔드(`../dist`)가 내장된 릴리스 바이너리(`src-tauri/target/release/mdviewer.exe`) 생성 확인 (`custom-protocol` 피처 미지정 시 `devUrl`인 `localhost:1420`에 연결하려 하므로 단독 릴리스 빌드 시 반드시 필요).

---

## 4. 검증 결과

- **`npx tsc --noEmit`**: 통과 (타입 오류 0건)
- **`npm run test` (Vitest)**: **13개 테스트 파일, 34개 테스트 전체 통과** (React `key` 경고 포함 경고 0건)
  - M1~M5 테스트 12개 파일 (32 tests) + M6 신규 테스트 1개 파일 (2 tests: `src/lib/draftRecovery.test.ts`)
- **`npm run build` (`tsc --noEmit && vite build`)**: 통과 (`dist/` 프로덕션 번들 빌드 완료)
- **`cargo test --manifest-path src-tauri/Cargo.toml --offline`**: 통과 (컴파일 경고 **0건**, Rust 단위 테스트 **8건 전체 통과**)
- **`cargo build --manifest-path src-tauri/Cargo.toml --release --features custom-protocol --offline`**: 통과
  - 생성된 릴리스 실행 파일: `src-tauri/target/release/mdviewer.exe` (`14,016,512 bytes`, `index-VrN50Z81.js` 등 `dist/` 자산 내장 및 정상 기동 확인)
