# mdViewer — 크로스플랫폼 마크다운 뷰어 & 에디터 설계 명세서 (SPEC)

> **버전**: v1.0 (Draft)  
> **작성일**: 2026-12-17  
> **대상 플랫폼**: Windows / macOS / Linux

---

## 1. 프로젝트 개요 및 핵심 목표

**mdViewer**는 Windows, macOS, Linux 환경에 구애받지 않고 가볍고 빠르게 동작하며, **보기(View)**와 **편집(Edit)** 경험을 모두 높은 수준으로 끌어올린 크로스플랫폼 데스크톱 마크다운 애플리케이션입니다.

### 핵심 설계 원칙

1. **크로스플랫폼 네이티브 경험 (OS 독립성)**
   - **Tauri v2 (Rust + Web UI)** 아키텍처로 Windows, macOS, Linux에서 단일 코드베이스로 네이티브 설치 패키지 및 경량 실행 파일 제공.
   - OS별 경로 구분자, 줄바꿈(LF/CRLF), 단축키(`Ctrl`/`Cmd`), 시스템 테마 차이를 추상화하여 일관된 사용성 보장.
2. **원문 마크다운 100% 무손실 보존**
   - WYSIWYG 직렬화 과정에서 공백·들여쓰기·특수 구문이 변형되는 문제를 원천 차단하기 위해 **3-모드 전환(View / Split / Source)**을 채택.
   - 사용자가 작성한 원문 텍스트를 그대로 유지하면서, 보기 화면과 편집기 간 정밀한 동기화 제공.
3. **보기(View) & 편집(Edit) 기능의 균형 잡힌 완성도**
   - **보기**: GFM, 코드 하이라이팅, Mermaid, KaTeX, 콜아웃, Frontmatter, 아웃라인(TOC), 인터랙티브 체크박스·라이트박스, 집중 읽기 모드, 슬라이드 프레젠테이션까지 풀스펙 지원.
   - **편집**: CodeMirror 6 기반 구문 강조, 서식 툴바, 슬래시(`/`) 빠른 삽입, 시각적 표 편집 도우미, 정규식 찾기/바꾸기, 스마트 리스트, 이미지 자동 저장.
4. **미니멀 모던 UI & 다국어 지원**
   - Typora·Linear 감성의 정갈한 타이포그래피와 집중도를 해치지 않는 절제된 인터페이스.
   - **한국어 기본 + 영어 전환(i18n)** 지원 및 Light / Dark / Sepia + 시스템 테마 자동 연동.

---

## 2. 기술 스택 및 시스템 아키텍처

### 2.1 기술 스택 선정

| 계층 | 기술 스택 | 선정 이유 및 역할 |
| :--- | :--- | :--- |
| **데스크톱 셸 & 백엔드** | **Tauri v2 (Rust)** | Electron 대비 작은 번들 크기 및 낮은 메모리 점유율. 로컬 FS 직접 접근, 파일 감시(`notify`), OS 파일 연결 및 CLI 실행 인자(`mdviewer <path>`) 처리. |
| **Tauri 공식 플러그인** | `plugin-fs`, `plugin-dialog`, `plugin-opener`, `plugin-store`, `plugin-cli` (필요 시) | 파일/폴더 열기·저장 다이얼로그, 외부 링크/탐색기 열기, 앱 설정 영속화, CLI 인자 파싱. |
| **프론트엔드 UI** | **React + TypeScript + Vite + Tailwind CSS** | CodeMirror 6·Mermaid·KaTeX 연동 레퍼런스가 가장 풍부하고 타입 안전성 및 컴포넌트 유지보수에 유리. |
| **상태 관리 & 아이콘** | **Zustand**, **Lucide Icons** | 가벼운 전역 상태(탭, 워크스페이스, 설정, 에디터 상태) 관리 및 일관된 미니멀 아이콘 세트. |
| **에디터 엔진** | **CodeMirror 6** (`@codemirror/lang-markdown`, `@codemirror/search`, `@codemirror/autocomplete`, `@codemirror/commands`) | 대용량 문서에서도 빠른 가상 스크롤, 확장 가능한 키맵·슬래시 자동완성·마크다운 구문 강조·정규식 검색 지원. |
| **마크다운 파싱/렌더링** | **unified / remark / rehype** 파이프라인 + **Mermaid v11** | 표준 AST 기반 플러그인 확장성, 안전한 HTML 정제(`rehype-sanitize`), 소스 라인 매핑(`data-source-line`) 주입 용이. |

### 2.2 마크다운 렌더링 파이프라인 상세

원문 마크다운 문자열은 아래 파이프라인을 거쳐 React 프리뷰 DOM으로 변환됩니다.

1. **파싱 (`remark-parse`)**
   - `remark-frontmatter`: 문서 상단 YAML Frontmatter 블록 분리 추출.
   - `remark-gfm`: 표, 체크박스(`- [ ]`), 취소선, 각주, 자동 링크 파싱.
   - `remark-math`: 인라인(`$...$`) 및 블록(`$$...$$`) 수식 파싱.
   - 커스텀 `remarkCallout`: GitHub 스타일 콜아웃(`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) AST 노드 변환.
2. **변환 (`remark-rehype`) & 소스 라인 매핑**
   - 커스텀 `rehypeSourceLine` 플러그인: 최상위 블록 및 리스트 아이템(`h1`~`h6`, `p`, `li`, `pre`, `blockquote`, `table`, `hr` 등)에 `data-source-line="시작행"` 및 `data-source-end="끝행"` 속성 부여. (스크롤 동기화 및 인터랙티브 체크박스 토글의 기준점)
3. **후처리 (`rehype`)**
   - `rehype-slug`: 헤딩 요소에 고유 `id` 부여(아웃라인 TOC 점프 및 문서 내 앵커 이동).
   - `rehype-katex`: 수식 노드를 KaTeX HTML로 렌더링.
   - **코드 신택스 하이라이팅 (`shiki` 권장 / 대안 `rehype-highlight`)**:
     - *Shiki*: VS Code TextMate 문법 기반으로 정확도와 테마 완성도가 매우 높으나 번들/초기 로딩 고려(필요 언어 동적 로드 또는 웹 워커 활용)가 필요.
     - *rehype-highlight (highlight.js)*: 가볍고 설정이 단순하나 일부 최신 문법/테마 정밀도가 Shiki 대비 낮음.
     - **권장안**: `shiki` (fine-grained bundle + 라이트/다크/세피아 테마 연동)를 기본으로 하되, 구현 복잡도 조정이 필요할 경우 `rehype-highlight`로 대체 가능(8장 검토 포인트 참고).
   - `rehype-sanitize`: XSS 방지를 위한 HTML 화이트리스트 정제(KaTeX, SVG/Mermaid placeholder, `data-source-line`, 콜아웃 클래스 허용 스키마 명시).
4. **클라이언트 보강 렌더링**
   - **로컬 상대경로 이미지 해석**: `<img src="./assets/img.png">` 등 로컬 상대경로를 문서 디렉토리 기준 절대경로로 해석 후 Tauri `convertFileSrc()`를 통해 안전한 자산 URL로 변환.
   - **Mermaid v11 비동기 렌더링**: `language-mermaid` 코드 블록을 별도 컴포넌트로 마운트하여 비동기 SVG 생성. 문법 오류 시 에디터가 멈추지 않도록 **오류 메시지 + 원문 코드 fallback 카드** 표시.

### 2.3 전체 시스템 아키텍처 다이어그램

```mermaid
flowchart LR
    subgraph FE["Frontend (React + TypeScript + Vite)"]
        UI["Workspace UI & Tabs / Sidebar / Toolbar"]
        CM["CodeMirror 6 Editor (Source / Split)"]
        MD["Unified + Remark/Rehype + KaTeX + Mermaid Renderer"]
        Store["Zustand State & i18n / Theme Manager"]
        UI <--> Store
        CM <-->|"Text & Cursor / Scroll Sync"| Store
        Store -->|"Markdown Text"| MD
        MD -->|"Checkbox Toggle / Heading Click"| CM
    end

    subgraph IPC["Tauri v2 IPC Bridge"]
        CMD["Tauri Commands (invoke)"]
        EVT["Tauri Events (fs-watch, cli-open)"]
    end

    subgraph BE["Backend (Rust Core)"]
        FS["File & Folder I/O + Asset Saver"]
        Watch["File Watcher (notify crate)"]
        Search["Workspace Ripgrep-style Text Search"]
        OS["OS Integration (Dialog / CLI Args / File Assoc)"]
    end

    LocalFS[("Local Filesystem (.md / assets/)")]

    Store <--> CMD
    EVT --> Store
    CMD <--> FS
    CMD <--> Search
    CMD <--> OS
    Watch --> EVT
    FS <--> LocalFS
    Watch -.->|"Watch Changes"| LocalFS
    Search -->|"Read Files"| LocalFS
```

---

## 3. 상세 기능 명세

### 3.1 3-모드 전환 & 양방향 스크롤 동기화

| 모드 | 설명 | 주요 용도 |
| :--- | :--- | :--- |
| **View (보기 전용)** | 에디터를 숨기고 렌더링된 문서 뷰어만 전체 폭/설정 폭으로 표시 | 문서 열람, 정독, 체크리스트 관리, 슬라이드 발표 진입 |
| **Split (좌우 분할)** | 좌측 CodeMirror 6 원문 편집기 + 우측 실시간 프리뷰(드래그로 비율 조절) | 작성과 동시에 수식·표·다이어그램·레이아웃 즉시 확인 |
| **Source (원문 편집)** | 프리뷰를 숨기고 CodeMirror 6 에디터에 집중 | 대용량 원문 편집, 구조 리팩토링, 정규식 치환 |

#### 양방향 스크롤 동기화 메커니즘
- **앵커 매핑**: 프리뷰 DOM의 `data-source-line` 요소 위치(`offsetTop`)와 CodeMirror 에디터의 줄 번호(`lineBlockAt`)를 매핑 테이블로 구축.
- **선형 보간(Linear Interpolation)**: 두 앵커 라인 사이의 스크롤 위치는 비례 보간하여 부드럽게 추적.
- **무한 루프 방지 (Active-Scroller Lock)**: 사용자가 좌측(또는 우측)을 스크롤할 때 `activeScroller` 플래그와 짧은 lock 타이머(예: `80~120ms`)를 설정해 상대편의 프로그래매틱 `scrollTo`가 역전파되지 않도록 차단.

---

### 3.2 보기(View) 강조 기능

#### A. 풀스펙 기술문서 렌더링
- **GFM**: 테이블, 태스크 리스트(`- [ ]` / `- [x]`), 각주(`[^1]`), 취소선(`~~text~~`), 자동 URL 링크.
- **코드 블록**: 언어 라벨 배지, 구문 강조, 원클릭 **복사 버튼**(`복사됨 ✓` 피드백), 선택적 줄 번호 표시.
- **Mermaid 다이어그램**: Flowchart, Sequence, Class, State, ER, Gantt 등 Mermaid v11 표준 다이어그램 실시간 렌더링 및 문법 에러 안내 카드.
- **KaTeX 수식**: `$ ... $` 인라인 및 `$$ ... $$` 블록 수식 고품질 조판.
- **GitHub 콜아웃**: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]` 구분 색상·아이콘 블록 렌더링.
- **YAML Frontmatter**: 문서 상단 메타데이터(`title`, `date`, `tags` 등)를 깔끔한 **접이식 메타데이터 카드**로 표시(원문 편집 시에는 그대로 유지).

#### B. 문서 아웃라인(TOC) & 내비게이션
- **사이드바 아웃라인(TOC)**: `h1`~`h6` 계층을 들여쓰기 트리로 표시하며, 클릭 시 View/Split/Source 모두 해당 섹션으로 부드럽게 이동.
- **스크롤 스파이 하이라이트**: 현재 뷰포트 상단에 위치한 헤딩을 아웃라인에서 실시간 하이라이트.
- **문서 내 검색 (`Ctrl/Cmd+F`)**: View 모드에서는 렌더링된 DOM 텍스트 하이라이트 및 이전/다음 매치 이동(`Enter`/`Shift+Enter`), Split/Source 모드에서는 CodeMirror 내장 검색 패널 연동.

#### C. 인터랙티브 뷰어
- **체크박스 클릭 토글**: View 또는 Split 프리뷰에서 체크박스를 클릭하면 해당 요소의 `data-source-line`(또는 리스트 아이템 내 순서 인덱스)을 참조해 에디터 원문의 `- [ ]` ↔ `- [x]`를 정확히 치환하고 Undo 히스토리에 기록.
- **이미지 & Mermaid 라이트박스**:
  - 본문 이미지 또는 렌더링된 Mermaid 다이어그램 클릭 시 전체 화면 라이트박스 모달 오픈.
  - 마우스 휠 확대/축소(Zoom), 드래그 패닝(Pan), `1:1 원본 크기` / `창에 맞춤` 버튼, Mermaid 다이어그램 **SVG/PNG 다운로드** 버튼 제공.

#### D. 리더 커스터마이징
- **집중 읽기 모드(Focus / Zen Mode)**: `F11` 또는 단축키(`Ctrl/Cmd+Shift+F`)로 사이드바·툴바·탭바를 최소화하여 본문 읽기에 몰입.
- **타이포그래피 설정**: 본문 최대 폭(`Narrow 680px` / `Medium 820px` / `Wide 1040px` / `Full`), 글꼴 크기(`13px~22px`), 줄간격(`1.4~2.0`), 본문 글꼴(Pretendard/시스템 산세리프, 명조체/세리프, 모노스페이스) 및 코드 글꼴 선택.
- **테마**: **Light**, **Dark**, **Sepia**(눈이 편안한 미색 종이 톤) 및 **시스템 테마 자동 연동(System)** 지원.

#### E. 슬라이드 프레젠테이션 모드
- **슬라이드 분할 규칙**: 문서 상단 YAML Frontmatter를 제외한 본문의 독립 수평선(`---`)을 슬라이드 구분자로 자동 분할.
- **발표 뷰**: 풀스크린 오버레이 모드로 현재 슬라이드를 중앙 정렬·확대 렌더링.
- **키보드 및 UI 제어**:
  - `→` / `Space` / `PageDown`: 다음 슬라이드
  - `←` / `Backspace` / `PageUp`: 이전 슬라이드
  - `G`: 전체 슬라이드 그리드 오버뷰 전환
  - `Esc`: 프레젠테이션 종료
  - 하단 미니멀 컨트롤 바: 현재 페이지 / 전체 페이지(`3 / 12`), 진행률 바, 이전/다음/오버뷰/종료 버튼.

---

### 3.3 편집(Edit) 강조 기능 (파워 에디터 풀세트)

- **CodeMirror 6 기반 원문 에디터**:
  - 마크다운 구문 강조(헤딩 크기 차등, 볼드/이탤릭 스타일, 인용문, 코드블록 배경).
  - 행 번호 표시 토글, 자동 줄바꿈(Word Wrap) 토글, 현재 활성 줄 강조, 괄호/따옴표 자동 닫기.
- **서식 툴바 & 단축키**:
  - 상단 툴바에서 굵게(`B`), 기울임(`I`), 취소선(`S`), 인라인 코드, 헤딩(`H1~H3`), 링크, 이미지, 인용문, 체크리스트, 표, 코드블록, 콜아웃, 수식, Mermaid 삽입 가능.
  - 선택 영역이 있으면 감싸기(`**선택텍스트**`), 없으면 플레이스홀더 삽입 후 커서 위치 조정.
- **슬래시(`/`) 빠른 삽입 메뉴**:
  - 줄의 시작 또는 공백 뒤에서 `/` 입력 시 플로팅 명령 팔레트 표시(한글/영문 키워드 필터링).
  - 제공 항목: 제목 1~3, 글머리/번호/체크 목록, 표(Table), 코드 블록, 콜아웃 5종(`NOTE`/`TIP`/`IMPORTANT`/`WARNING`/`CAUTION`), Mermaid 템플릿(Flowchart/Sequence), 수식 블록(`$$`), 구분선(`---`), 날짜 삽입.
- **표(Table) 시각적 생성/편집 도우미**:
  - **새 표 삽입**: 툴바/슬래시 메뉴에서 `행 × 열` 그리드 선택 또는 모달 입력으로 즉시 GFM 표 생성.
  - **기존 표 편집**: 커서가 마크다운 표 내부에 있을 때 `[표 편집]` 컨텍스트 버튼(또는 팝오버) 활성화 → 시각적 스프레드시트 형태의 모달에서 셀 편집, 행/열 추가·삭제·이동, 열 정렬(왼쪽/가운데/오른쪽) 설정 후 적용 시 정렬된 GFM 마크다운 표로 깔끔하게 반영.
- **찾기 / 바꾸기 (`Ctrl/Cmd+F`, `Ctrl/Cmd+H`)**:
  - 대소문자 구분(`Aa`), 단어 단위 일치(`\b`), 정규식(`.*`) 토글, 한 번에 바꾸기 / 모두 바꾸기.
- **마크다운 스마트 리스트**:
  - `- `, `* `, `1. `, `- [ ] ` 줄에서 `Enter` 시 다음 항목 자동 이어쓰기(번호 목록은 자동 증가).
  - 비어 있는 리스트 항목에서 `Enter` 시 리스트 자동 해제.
  - `Tab` / `Shift+Tab`으로 리스트 들여쓰기/내어쓰기.

---

### 3.4 파일 & 워크스페이스 관리 (폴더 탐색기 + 멀티 탭 하이브리드)

- **단일 파일 + 폴더 하이브리드 워크플로**:
  - **단일 파일 모드**: 폴더를 열지 않고도 다이얼로그, 앱 창 드래그&드롭, 최근 연 파일 목록, OS 파일 연결/CLI 인자(`mdviewer README.md`)로 즉시 문서 열기 가능.
  - **폴더(워크스페이스) 모드**: 폴더를 열면 좌측 사이드바에 파일 트리 표시(`.md`, `.markdown`, `.txt` 중심 표시 및 숨김 폴더/`.git`/`node_modules` 필터링 설정 가능).
- **파일 트리 관리 기능**:
  - 새 파일(.md) 생성, 새 폴더 생성, 이름 변경(`F2`), 삭제(OS 휴지통 이동 우선 또는 확인 모달), 탐색기/Finder에서 열기.
- **워크스페이스 전체 검색**:
  - 사이드바 검색 탭(`Ctrl/Cmd+Shift+F`)에서 열린 폴더 내 모든 마크다운 파일의 **파일명 + 본문 내용** 검색 및 매칭 라인 클릭 시 해당 파일·줄로 바로 점프.
- **멀티 탭 관리**:
  - 여러 문서를 탭으로 동시 오픈.
  - 미저장 상태 표시(`●` dot 인디케이터), 탭 닫기 시 미저장 확인 다이얼로그(`저장 / 저장 안 함 / 취소`), 최근 닫은 탭 다시 열기(`Ctrl/Cmd+Shift+T`), 탭 드래그 순서 변경 또는 좌우 스크롤.

---

### 3.5 이미지 & 에셋 처리

- **자동 저장 흐름**:
  - 에디터에 클립보드 이미지 붙여넣기(`Ctrl/Cmd+V`) 또는 탐색기에서 이미지 파일 드래그&드롭 시 작동.
  - 현재 열린 문서가 속한 디렉토리 아래 `assets/` 폴더(설정에서 폴더명 변경 가능, 예: `images`, `_assets`)가 없으면 자동 생성.
  - 충돌 방지 파일명(예: `pasted-20261217-113022.png` 또는 원본 파일명 + 중복 시 해시/번호 부여)으로 저장 후 에디터 커서 위치에 POSIX 상대경로 `![alt](assets/파일명.png)` 삽입.
- **미저장 신규 문서(Untitled) 예외 정책**:
  - 아직 디스크에 경로가 없는 새 탭에서는 즉시 `assets/` 경로를 결정할 수 없으므로, **1) 먼저 문서를 저장하도록 안내 다이얼로그를 띄우거나**, **2) 앱 임시 캐시(`temp-assets/`)에 보관한 뒤 첫 저장 시 문서 옆 `assets/`로 이동 및 경로 일괄 치환**하는 정책 중 안전한 1안을 기본(2안은 추후 고도화 옵션)으로 채택.

---

### 3.6 저장 정책, 외부 변경 감지 & 내보내기(Export)

#### A. 저장 및 복구
- **수동 저장 기본 (`Ctrl/Cmd+S`)** + **다른 이름으로 저장 (`Ctrl/Cmd+Shift+S`)**.
- **자동저장(Auto Save) 옵션**: 설정에서 켜면 입력 중단 후 디바운스(기본 `1000ms`) 후 자동 저장.
- **임시 복구(Draft Recovery)**: 미저장 편집 내용을 주기적으로 앱 로컬 데이터 영역에 스냅샷 저장하여 예기치 않은 종료 후 재실행 시 복구 제안.

#### B. 외부 파일 변경 감지 (`notify` 기반)
- 열린 파일들을 Rust 백엔드 파일 감시자에 등록.
- **자체 저장 필터링**: 앱 내부에서 저장한 직후 발생하는 OS 파일 이벤트는 타임스탬프/저장 토큰으로 무시하여 자기 자신이 변경 알림을 트리거하지 않도록 방지.
- **외부 프로세스(Git, 다른 에디터 등)가 파일을 수정한 경우**:
  - **미저장 편집이 없을 때**: 설정에 따라 즉시 자동 리로드(토스트 알림 표시) 또는 상단 배너로 리로드 안내.
  - **미저장 편집이 있을 때(충돌 방지)**: 덮어쓰지 않고 상단 경고 배너 표시 → `[디스크 버전 불러오기]` / `[내 편집 유지하기]` / `[다른 이름으로 저장]` 선택 제공.

#### C. 내보내기(Export)
- **HTML 내보내기**:
  - 현재 적용된 테마(Light/Dark/Sepia) CSS, KaTeX 스타일, 렌더링된 Mermaid SVG를 포함한 독립 실행형 단일 `.html` 파일 생성.
  - 옵션: 로컬 이미지를 Base64 Data URI로 인라인 포함(단일 파일 공유용) 여부 선택.
- **PDF 내보내기**:
  - 프린트 전용 `@media print` CSS(사이드바/툴바/버튼 숨김, 페이지 나눔 제어 `break-inside: avoid` for 코드블록·표·다이어그램·콜아웃, 배경색 인쇄 대응)를 적용한 뒤 네이티브 인쇄/PDF 저장 호출(또는 OS 웹뷰 인쇄 다이얼로그 연동).

---

## 4. UI/UX 레이아웃, 단축키 & 다국어(i18n)

### 4.1 화면 레이아웃 구조

```text
+-----------------------------------------------------------------------------------+
| [폴더열기] [파일열기] | 탭1.md ● | 탭2.md | (+)     [View | Split | Source] [슬라이드] [⚙] |
+--------------------+--------------------------------------------------------------+
| [파일] [목차] [검색] |  서식 툴바: [B] [I] [S] [H] [<>] [링크] [이미지] [표] [Mermaid] [내보내기] |
|--------------------+--------------------------------------------------------------|
|  docs/             |                              |                               |
|   ├ SPEC.md     ◀  |  # mdViewer 명세서            |  # mdViewer 명세서             |
|   ├ GUIDE.md       |                              |                               |
|   └ assets/        |  - [x] 크로스플랫폼 지원      |  ☑ 크로스플랫폼 지원           |
|     └ arch.png     |                              |                               |
|                    |  > [!NOTE]                   |  ┌─ ℹ NOTE ─────────────────┐ |
|  (또는 목차/검색)    |  > 핵심 설계 원칙입니다.      |  │ 핵심 설계 원칙입니다.      │ |
|                    |                              |  └───────────────────────────┘ |
+--------------------+------------------------------+-------------------------------+
| 단어: 1,240 | 글자: 5,820 | 약 6분 | 줄 12, 열 8 | UTF-8 | LF | Split | Dark | KO |
+-----------------------------------------------------------------------------------+
```

### 4.2 핵심 단축키 표

| 기능 | Windows / Linux | macOS |
| :--- | :--- | :--- |
| 새 문서 / 파일 열기 / 폴더 열기 | `Ctrl+N` / `Ctrl+O` / `Ctrl+Shift+O` | `Cmd+N` / `Cmd+O` / `Cmd+Shift+O` |
| 저장 / 다른 이름으로 저장 | `Ctrl+S` / `Ctrl+Shift+S` | `Cmd+S` / `Cmd+Shift+S` |
| 탭 닫기 / 최근 탭 복원 | `Ctrl+W` / `Ctrl+Shift+T` | `Cmd+W` / `Cmd+Shift+T` |
| View / Split / Source 순환 전환 | `Ctrl+E` (또는 `Ctrl+1/2/3`) | `Cmd+E` (또는 `Cmd+1/2/3`) |
| 집중 읽기 모드 토글 | `Ctrl+Shift+F` (또는 `F11`) | `Cmd+Shift+F` |
| 사이드바 토글 | `Ctrl+B` (보기) / `Ctrl+\` | `Cmd+\` |
| 문서 내 찾기 / 바꾸기 | `Ctrl+F` / `Ctrl+H` | `Cmd+F` / `Cmd+H` |
| 워크스페이스 전체 검색 | `Ctrl+Shift+F` (포커스 분기 또는 `Ctrl+Shift+G`) | `Cmd+Shift+G` |
| 슬라이드 프레젠테이션 시작 | `Ctrl+Shift+P` 또는 `F5` | `Cmd+Shift+P` |
| 굵게 / 기울임 / 링크 | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` | `Cmd+B` / `Cmd+I` / `Cmd+K` |

*(참고: `Ctrl+B`는 편집 포커스 시 볼드 서식과 사이드바 토글이 충돌할 수 있으므로, 사이드바 토글은 `Ctrl/Cmd+\`로 통일하고 에디터 `Ctrl/Cmd+B`는 굵게 서식 전용으로 할당합니다.)*

### 4.3 다국어(i18n) 구조
- **기본 언어**: 한국어(`ko`), **지원 언어**: 영어(`en`).
- `src/i18n/ko.json`, `src/i18n/en.json` JSON 키-값 사전 구조와 경량 `t(key, params)` 훅 사용(추후 일본어 등 확장 용이).
- UI 레이블, 툴팁, 슬래시 메뉴 설명, 다이얼로그, 설정 화면, 내보내기 메뉴까지 전 영역 적용.

---

## 5. 프로젝트 구조, Tauri IPC 인터페이스 & 설정 스키마

### 5.1 예상 디렉토리 구조

```text
mdViewer/
├── docs/
│   └── SPEC.md
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── i18n/
│   │   ├── index.ts
│   │   ├── ko.json
│   │   └── en.json
│   ├── stores/
│   │   ├── useTabsStore.ts         # 열린 탭, 미저장 내용, 커서/모드 상태
│   │   ├── useWorkspaceStore.ts    # 열린 폴더, 파일 트리, 검색 결과
│   │   └── useSettingsStore.ts     # 테마, 타이포그래피, 에디터/저장/언어 설정
│   ├── lib/
│   │   ├── tauriApi.ts             # invoke 래퍼 및 이벤트 구독
│   │   ├── markdown/
│   │   │   ├── pipeline.ts         # unified/remark/rehype 파이프라인
│   │   │   ├── remarkCallout.ts    # GitHub Callout 플러그인
│   │   │   ├── rehypeSourceLine.ts # data-source-line 주입 플러그인
│   │   │   └── slideSplitter.ts    # --- 기반 슬라이드 분할기
│   │   ├── scrollSync.ts           # 앵커 매핑 & 선형 보간 스크롤 동기화
│   │   └── exporter.ts             # 단일 HTML / 인쇄 PDF 생성기
│   ├── components/
│   │   ├── layout/
│   │   │   ├── TitleTabBar.tsx
│   │   │   ├── Sidebar.tsx         # 파일 트리 / 아웃라인(TOC) / 전체 검색
│   │   │   └── StatusBar.tsx
│   │   ├── editor/
│   │   │   ├── CodeMirrorEditor.tsx
│   │   │   ├── EditorToolbar.tsx
│   │   │   ├── SlashMenu.tsx
│   │   │   └── TableEditorModal.tsx
│   │   ├── viewer/
│   │   │   ├── MarkdownPreview.tsx
│   │   │   ├── MermaidBlock.tsx
│   │   │   ├── CodeBlock.tsx
│   │   │   ├── FrontmatterCard.tsx
│   │   │   ├── LightboxModal.tsx
│   │   │   └── SlidePresenter.tsx
│   │   └── modals/
│   │       ├── SettingsModal.tsx
│   │       └── ConflictBanner.tsx
│   └── styles/
│       ├── themes.css              # Light / Dark / Sepia CSS 변수
│       ├── markdown.css            # 타이포그래피 & 콜아웃 스타일
│       └── print.css               # @media print PDF 최적화
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json
    ├── capabilities/
    │   └── default.json
    └── src/
        ├── main.rs
        ├── lib.rs
        ├── commands/
        │   ├── fs_ops.rs           # 파일/폴더 CRUD, 트리 스캔, 읽기/쓰기
        │   ├── assets.rs           # 이미지 바이트/파일을 assets/에 저장
        │   ├── search.rs           # 워크스페이스 본문/파일명 검색
        │   └── export.rs           # HTML 저장 등 네이티브 보조
        └── watcher.rs              # notify 기반 외부 변경 감시 & self-save 필터
```

### 5.2 주요 Tauri IPC Command 인터페이스

| Command 이름 | 입력 파라미터 | 반환값 | 역할 |
| :--- | :--- | :--- | :--- |
| `read_markdown_file` | `path: string` | `{ content, eol, modifiedAt }` | 파일 내용 및 원래 줄바꿈(`LF`/`CRLF`), 수정 시각 조회 |
| `write_markdown_file` | `path: string, content: string, eol: "LF" \| "CRLF"` | `{ modifiedAt }` | 지정된 줄바꿈 포맷을 유지하며 원자적 파일 저장 및 감시자 self-event 등록 |
| `list_workspace_tree` | `rootPath: string, showHidden: boolean` | `FileNode[]` | 폴더 내 파일/디렉토리 트리 구조 반환 |
| `create_entry` / `rename_entry` / `delete_entry` | `path`, `newPath?`, `isDir?` | `void` | 사이드바 내 파일/폴더 생성, 이름 변경, 삭제 |
| `save_image_asset` | `docPath: string, assetDirName: string, fileName: string, bytes: number[]` | `{ relativePath: string, absPath: string }` | 문서 옆 `assets/` 폴더 생성 및 이미지 저장 후 POSIX 상대경로 반환 |
| `search_workspace` | `rootPath: string, query: string, caseSensitive: boolean` | `SearchMatch[]` | 워크스페이스 내 `.md` 파일명 및 본문 라인 매칭 검색 |
| `watch_file` / `unwatch_file` | `path: string` | `void` | 열린 파일에 대한 외부 수정 감시 등록/해제 |
| `get_launch_args` | 없음 | `string[]` | OS 파일 연결 또는 CLI 실행 시 전달된 초기 파일/폴더 경로 조회 |

### 5.3 사용자 설정 스키마 (`AppSettings`)

```json
{
  "language": "ko",
  "theme": "system",
  "defaultViewMode": "split",
  "editor": {
    "fontFamily": "JetBrains Mono, D2Coding, monospace",
    "fontSize": 15,
    "lineNumbers": true,
    "wordWrap": true,
    "tabSize": 2,
    "autoSave": false,
    "autoSaveDelayMs": 1000
  },
  "viewer": {
    "fontFamily": "Pretendard, -apple-system, sans-serif",
    "fontSize": 16,
    "lineHeight": 1.7,
    "maxWidth": "medium",
    "syncScroll": true,
    "showFrontmatter": true
  },
  "assets": {
    "folderName": "assets"
  },
  "recentFiles": [],
  "recentFolders": []
}
```

---

## 6. 크로스플랫폼(Win/macOS/Linux) 설계 고려사항

1. **경로 구분자 정규화**:
   - Windows의 백슬래시(`\`)가 마크다운 이미지/링크 구문에 들어가지 않도록, Rust/TS 경계에서 마크다운에 삽입되는 모든 상대경로는 항상 POSIX 스타일(`/`)로 정규화(`assets/image.png`).
2. **줄바꿈(EOL) 보존**:
   - 파일 로드 시 `CRLF(\r\n)`인지 `LF(\n)`인지 감지하여 탭 메타데이터에 저장하고, 저장 시 원래 EOL 형식을 유지하여 Git diff 오염 방지(상태바에서 수동 전환 가능).
3. **단축키 및 OS 관용구 추상화**:
   - 프론트엔드 키맵은 플랫폼을 감지해 `Mod` 키를 macOS에서는 `Cmd(⌘)`, Windows/Linux에서는 `Ctrl`로 매핑하고 메뉴/툴팁 표시 문자열도 자동 분기.
4. **웹뷰 엔진 차이 및 한글 폰트 폴백**:
   - Windows(WebView2), macOS(WKWebView), Linux(WebKitGTK) 간 스크롤바 스타일·CJK 줄바꿈·인쇄 동작 차이를 공통 CSS 리셋 및 OS별 분기 테스트로 검증.
   - 기본 폰트 스택에 OS별 한글 시스템 폰트(`Malgun Gothic`, `Apple SD Gothic Neo`, `Noto Sans CJK KR`) 폴백 포함.
5. **OS별 배포 번들 타깃**:
   - Windows: `.msi` / `.exe` (NSIS)
   - macOS: `.dmg` / `.app` (Universal Binary: Apple Silicon + Intel)
   - Linux: `.AppImage` / `.deb`

---

## 7. 단계별 구현 로드맵 (Milestones)

구현은 검증 가능한 단위로 다음 6단계 마일스톤을 따라 점진적으로 진행하는 것을 권장합니다.

| 마일스톤 | 핵심 구현 범위 | 완료 기준 (Definition of Done) |
| :--- | :--- | :--- |
| **M1. 기반 구축 & 3-모드 코어** | Tauri v2 + React/TS/Tailwind 프로젝트 생성, 레이아웃 셸, CodeMirror 6 에디터, 3-모드 전환(View/Split/Source), 기본 GFM·코드 하이라이팅·스크롤 동기화 | `.md` 파일을 열어 3개 모드로 전환하고 스크롤이 동기화되며 `Ctrl/Cmd+S`로 저장 가능 |
| **M2. 확장 마크다운 & 뷰어 고도화** | Mermaid v11, KaTeX, GitHub 콜아웃, Frontmatter 카드, 코드 복사 버튼, 아웃라인(TOC)+스크롤 스파이, 문서 내 검색, 인터랙티브 체크박스 토글, 라이트박스 | 기술문서 샘플(수식·Mermaid·표·체크박스·콜아웃 포함)이 깨짐 없이 렌더링되고 체크박스/라이트박스가 동작 |
| **M3. 파워 에디터 기능 완성** | 서식 툴바, 슬래시(`/`) 빠른 삽입 메뉴, 표(Table) 시각적 생성/편집 도우미, 정규식 찾기/바꾸기, 스마트 리스트 | 툴바·`/` 메뉴·표 편집 모달만으로 모든 마크다운 요소를 빠르게 작성·수정 가능 |
| **M4. 파일/폴더 워크스페이스 & 에셋** | 사이드바 파일 트리, 파일/폴더 CRUD, 워크스페이스 전체 검색, 멀티 탭(미저장 보호·복원), 이미지 붙여넣기/D&D → `assets/` 자동 저장 | 폴더를 열어 여러 탭으로 편집하고 이미지를 붙여넣으면 `./assets/`에 저장되며 즉시 프리뷰에 표시 |
| **M5. 리더/발표 모드, 테마 & 내보내기** | 집중 읽기 모드, 타이포그래피 커스터마이징, Light/Dark/Sepia 테마, 슬라이드 프레젠테이션 모드, 외부 변경 감지(`notify`), HTML/PDF 내보내기 | 슬라이드 발표, 테마 전환, 외부 수정 충돌 배너, 단일 HTML 및 인쇄 PDF 출력 정상 동작 |
| **M6. 다국어(i18n), OS 통합 & 패키징** | 한/영 전환 완성, CLI 인자/OS 파일 연결, Draft 복구, Windows/macOS/Linux 빌드 검증(선택 시 GitHub Actions CI 추가) | 3대 OS용 설치/실행 번들 빌드 성공 및 핵심 시나리오 E2E 검증 완료 |

---

## 8. 구현 전 검토 포인트

설계 명세 검토 시 아래 세부 사항을 최종 확인하시면 바로 M1 구현에 착수할 수 있습니다.

1. **코드 신택스 하이라이터 선택**: 정밀한 테마 일관성을 위해 **Shiki**를 권장하지만, 초기 번들 크기와 속도를 최우선으로 두고 싶다면 **highlight.js (`rehype-highlight`)**로 시작하는 것도 가능합니다.
2. **PDF 내보내기 방식**: 1차 버전에서는 OS 웹뷰의 네이티브 인쇄(`window.print()` + `@media print` CSS)를 통한 "PDF로 저장"이 가장 가볍고 크로스플랫폼 의존성이 없습니다. 완전 무인(Headless) 자동 PDF 파일 생성이 꼭 필요한지 여부는 M5 단계에서 결정할 수 있습니다.
3. **CI/CD 자동 빌드 포함 여부**: 현재 PC(Windows) 외에 macOS(`.dmg`)와 Linux(`.AppImage`/`.deb`) 빌드를 위해 M6 시점에 GitHub Actions 크로스플랫폼 빌드 워크플로를 함께 추가할지 여부입니다.
