<div align="center">
  <img src="./assets/app-icon-1024.png" alt="mdViewer icon" width="84" />
  <h1>mdViewer</h1>
  <p>
    <strong>Windows · macOS · Linux</strong> 환경에 구애받지 않고 가볍고 빠르게 동작하며,<br />
    <strong>보기(View)</strong>와 <strong>편집(Edit)</strong> 경험을 모두 강조한 Tauri v2 기반 크로스플랫폼 마크다운 뷰어 &amp; 에디터입니다.
  </p>
  <p>
    <code>Tauri v2 (Rust)</code> · <code>React + TypeScript</code> · <code>CodeMirror 6</code> · <code>Mermaid v11</code> · <code>KaTeX</code>
  </p>
</div>

![mdViewer Split Mode (Light)](./docs/screenshots/split-light.png)

---

## 화면 미리보기 (Screenshots)

| 다크 보기(View) 모드 — KaTeX · Mermaid · 콜아웃 · 스크롤 스파이 | 슬라이드 프레젠테이션 모드 — 풀스크린 발표 뷰 |
| :---: | :---: |
| ![mdViewer Dark View Mode](./docs/screenshots/view-dark.png) | ![mdViewer Slide Presentation Mode](./docs/screenshots/slides-dark.png) |

---

## 주요 기능

### 보기 (View) & 읽기 전용 보호
- **기본 보기 모드 + 읽기 전용 잠금**: 앱 시작 시 기본적으로 **보기(View) · 읽기 전용(`Ctrl/Cmd+L`)** 으로 열려 실수로 인한 문서 수정을 방지합니다.
- **보기 모드 인라인 블록 편집**: **수정 모드** 활성화 시 보기 화면에서 문단·제목·목록·콜아웃 등을 클릭해 그 자리에서 바로 마크다운을 수정(`Ctrl/Cmd+Enter` 적용 / `Esc` 취소)하거나 표 편집기·코드/Mermaid `[편집]`·`[+ 새 블록 추가]`를 사용할 수 있습니다.
- **3-모드 전환 & 양방향 스크롤 동기화**: `보기(View)` · `분할(Split)` · `원문(Source)` 모드 전환 및 `data-source-line` 기반 앵커 보간 스크롤 동기화
- **기술문서 풀스펙 렌더링**: GFM(표·체크리스트·각주·취소선), 코드 하이라이팅+원클릭 복사, **Mermaid v11** 다이어그램(+에러 fallback), **KaTeX** 수학 수식, **GitHub 콜아웃** 5종, **YAML Frontmatter** 접이식 카드
- **인터랙티브 뷰어**: 보기 화면 체크박스 클릭 토글(원문 자동 반영), 이미지 & Mermaid 확대/패닝/SVG 저장 라이트박스
- **목차 & 검색**: 사이드바 아웃라인(TOC)+스크롤 스파이, View 모드 문서 내 검색(`Ctrl/Cmd+F`)
- **리더 & 발표 모드**: 집중 읽기 모드(`F11` / `Ctrl/Cmd+Shift+F`), 글꼴·크기·줄간격·폭·테마(Light/Dark/Sepia/System) 설정, **슬라이드 프레젠테이션**(`F5` / `Ctrl/Cmd+Shift+P`)

### 편집 (Edit) & 파일 관리
- **CodeMirror 6 파워 에디터**: 구문 강조, 서식 툴바, **슬래시(`/`) 빠른 삽입 메뉴**, **시각적 표(Table) 생성/편집 도우미**, 정규식 찾기/바꾸기(`Ctrl/Cmd+H`), 스마트 리스트(자동 이어쓰기·해제·`Tab` 들여쓰기)
- **파일 & 폴더 워크스페이스**: **단일 인스턴스 창 재사용**(이미 실행 중일 때 파일 클릭 시 기존 창에서 탭으로 열림) + **상위 폴더 자동 열기**(더블클릭·`Ctrl+O`·드래그&드롭 시 상위 폴더 트리 연동), 폴더 탐색기(생성/이름변경/삭제/전체 검색), 멀티 탭 & 닫은 탭 복원(`Ctrl/Cmd+Shift+T`), `LF`/`CRLF` 보존
- **이미지 & 안전/내보내기**: 이미지 붙여넣기(`Ctrl/Cmd+V`)·드래그&드롭 시 문서 옆 `assets/` 자동 저장, `notify` 기반 외부 변경 감지 & 충돌 해결 배너, 임시 Draft 복구, 단일 HTML & 인쇄 최적화 PDF 내보내기, 한/영(`KO`/`EN`) 전환

---

## 주요 단축키

| 기능 | Windows / Linux | macOS |
| :--- | :--- | :--- |
| 새 문서 / 파일 열기 / 폴더 열기 | `Ctrl+N` / `Ctrl+O` / `Ctrl+Shift+O` | `Cmd+N` / `Cmd+O` / `Cmd+Shift+O` |
| 저장 / 다른 이름으로 저장 | `Ctrl+S` / `Ctrl+Shift+S` | `Cmd+S` / `Cmd+Shift+S` |
| 탭 닫기 / 닫은 탭 다시 열기 | `Ctrl+W` / `Ctrl+Shift+T` | `Cmd+W` / `Cmd+Shift+T` |
| 보기 / 분할 / 원문 / 순환 전환 | `Ctrl+1/2/3` / `Ctrl+E` | `Cmd+1/2/3` / `Cmd+E` |
| 읽기 전용 / 수정 모드 전환 | `Ctrl+L` | `Cmd+L` |
| 사이드바 토글 / 전체 검색 | `Ctrl+\` / `Ctrl+Shift+G` | `Cmd+\` / `Cmd+Shift+G` |
| 찾기 / 바꾸기 (에디터) | `Ctrl+F` / `Ctrl+H` | `Cmd+F` / `Cmd+H` |
| 집중 읽기 모드 / 슬라이드 / 설정 | `F11` (`Ctrl+Shift+F`) / `F5` / `Ctrl+,` | `F11` (`Cmd+Shift+F`) / `F5` / `Cmd+,` |

---

## 개발 및 빌드 방법

### 필수 요구사항
- **공통**: Node.js 20+, Rust stable (`rustup`)
- **Windows**: Visual Studio 2022 Build Tools (C++ MSVC + Windows SDK), WebView2
- **macOS**: Xcode Command Line Tools
- **Linux (Debian/Ubuntu)**: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf`

### 실행 및 테스트
```bash
npm install

# 웹 UI 미리보기
npm run dev

# Tauri 데스크톱 앱 개발 실행 (Windows는 VS Developer Command Prompt 권장)
npm run tauri dev

# 전체 테스트 및 빌드 검증
npx tsc --noEmit
npm run test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml

# 릴리스 설치 패키지 빌드 (프론트엔드 자동 내장)
npm run tauri build

# 단독 실행 바이너리만 빌드할 경우 (--features custom-protocol 필수)
cargo build --manifest-path src-tauri/Cargo.toml --release --features custom-protocol
```

---

## 설계 및 마일스톤 문서
- 전체 설계 명세서: [SPEC.md](./docs/SPEC.md)
- 패키징 가이드 (Windows · Linux WSL2 · macOS): [PACKAGING.md](./docs/PACKAGING.md)
- 마일스톤별 구현서: [M1](./docs/M1-implementation.md) · [M2](./docs/M2-implementation.md) · [M3](./docs/M3-implementation.md) · [M4](./docs/M4-implementation.md) · [M5](./docs/M5-implementation.md) · [M6](./docs/M6-implementation.md) · [M7](./docs/M7-view-edit-mode.md) · [M8](./docs/M8-single-instance-auto-folder.md)
