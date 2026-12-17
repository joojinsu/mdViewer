import { create } from 'zustand';
import {
  isTauriRuntime,
  openMarkdownViaDialog,
  readMarkdownFile,
  saveMarkdownViaDialog,
  writeMarkdownFile,
  type EolType,
} from '../lib/tauriApi';
import type { DraftSnapshot } from '../lib/draftRecovery';
import { isSamePath } from '../lib/pathUtils';
import { useSettingsStore } from './useSettingsStore';

export interface DocumentTab {
  id: string;
  title: string;
  filePath: string | null;
  content: string;
  savedContent: string;
  eol: EolType;
  isDirty: boolean;
  externalChanged?: boolean;
  cursorLine: number;
  cursorCol: number;
}

export const WELCOME_MARKDOWN = `---
title: mdViewer 시작 가이드
version: 0.4.0
tags:
  - markdown
  - tauri
  - cross-platform
---

# mdViewer에 오신 것을 환영합니다

**mdViewer**는 Windows · macOS · Linux에서 동일하게 동작하는 크로스플랫폼 마크다운 뷰어 & 에디터입니다.

> [!NOTE]
> 좌측 사이드바(\`Ctrl/Cmd+\\\`)에서 **파일 탐색기 · 문서 목차 · 워크스페이스 전체 검색**을 한 번에 전환하며 작업할 수 있습니다.

---

## 1. 3-모드 전환과 양방향 스크롤 동기화

상단 모드 전환 버튼을 클릭하거나 단축키로 즉시 전환할 수 있습니다.

- **보기 (View)**: \`Ctrl/Cmd+1\` — 읽기에 최적화된 렌더링 뷰어 (\`Ctrl/Cmd+F\` 문서 내 검색 지원)
- **분할 (Split)**: \`Ctrl/Cmd+2\` — 좌측 원문 편집 + 우측 실시간 프리뷰
- **원문 (Source)**: \`Ctrl/Cmd+3\` — CodeMirror 6 기반 집중 편집기
- **순환 전환**: \`Ctrl/Cmd+E\`

> [!TIP] 팁: 인터랙티브 뷰어
> 아래 체크박스를 보기 화면에서 직접 클릭하면 원문 마크다운의 \`- [ ]\` ↔ \`- [x]\` 상태가 즉시 반영됩니다!

---

## 2. 확장 마크다운 렌더링 미리보기

### 체크리스트 (클릭해 보세요!)
- [x] M1: Tauri v2 + 3-모드 + 양방향 스크롤 동기화
- [x] M2: Mermaid v11 · KaTeX 수식 · GitHub 콜아웃 · Frontmatter · 목차
- [x] M2: 인터랙티브 체크박스 토글 · 이미지/다이어그램 라이트박스
- [x] M3: 서식 툴바 · 슬래시(\`/\`) 메뉴 · 시각적 표 편집 도우미 · 스마트 리스트
- [x] M4: 폴더 탐색기 · 전체 검색 · 닫은 탭 복원 · 이미지 \`assets/\` 자동 저장
- [x] M5: 집중 읽기 모드 · 타이포그래피 설정 · 슬라이드 발표 · 외부 변경 감지 · HTML/PDF 내보내기

> [!TIP] 편집 파워 기능 팁
> 에디터에서 \`/\` 를 입력하면 제목·표·코드·수식·콜아웃·Mermaid 블록을 빠르게 삽입할 수 있고, 이미지를 붙여넣기(\`Ctrl/Cmd+V\`)하거나 드래그&드롭하면 현재 문서 옆 \`assets/\` 폴더에 자동 저장됩니다. 상단 **슬라이드** 버튼(\`F5\`)으로 이 문서를 바로 발표 화면으로 전환해 볼 수도 있습니다!

### KaTeX 수학 수식
인라인 수식 예: 오일러 등식 $e^{i\\pi} + 1 = 0$ 및 질량-에너지 등가성 $E = mc^2$.

블록 수식:
$$
\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

### Mermaid v11 다이어그램 (클릭 시 확대 라이트박스)
\`\`\`mermaid
flowchart LR
    Edit["CodeMirror 6 원문"] -->|"unified 파이프라인"| Preview["실시간 뷰어"]
    Preview -->|"체크박스 토글 / 목차 점프"| Edit
    Preview -->|"클릭 확대"| Lightbox["라이트박스 (Zoom/SVG 저장)"]
\`\`\`

> [!IMPORTANT]
> Mermaid 다이어그램이나 본문 이미지를 클릭하면 확대/축소, 드래그 이동, SVG 다운로드가 가능한 라이트박스가 열립니다.

### 단축키 요약표

| 기능 | Windows / Linux | macOS | 비고 |
| :--- | :--- | :--- | :--- |
| 새 문서 / 열기 | \`Ctrl+N\` / \`Ctrl+O\` | \`Cmd+N\` / \`Cmd+O\` | 새 탭 · 파일 선택 |
| 폴더 열기 / 전체 검색 | \`Ctrl+Shift+O\` / \`Ctrl+Shift+G\` | \`Cmd+Shift+O\` / \`Cmd+Shift+G\` | 워크스페이스 탐색 |
| 닫은 탭 다시 열기 | \`Ctrl+Shift+T\` | \`Cmd+Shift+T\` | 최근 닫은 탭 복원 |
| 저장 / 다른 이름으로 | \`Ctrl+S\` / \`Ctrl+Shift+S\` | \`Cmd+S\` / \`Cmd+Shift+S\` | LF/CRLF 보존 |
| 사이드바 토글 | \`Ctrl+\\\` | \`Cmd+\\\` | 파일/목차/검색 패널 |

---

## 3. 코드 구문 강조 & 원클릭 복사

### TypeScript 예시
\`\`\`typescript
interface ScrollAnchor {
  line: number;
  offsetTop: number;
}

export function interpolateScroll(line: number, anchors: ScrollAnchor[]): number {
  if (anchors.length === 0) return 0;
  const hit = anchors.find((a) => a.line >= line);
  return hit ? hit.offsetTop : anchors[anchors.length - 1].offsetTop;
}
\`\`\`

### Rust 예시
\`\`\`rust
pub fn detect_eol(raw: &str) -> &'static str {
    if raw.contains("\\r\\n") {
        "CRLF"
    } else {
        "LF"
    }
}
\`\`\`

> [!WARNING]
> 미저장 변경사항이 있는 탭을 닫을 때는 데이터 유실 방지를 위해 확인 창을 표시합니다.

---

## 4. 스크롤 동기화 테스트 섹션

1. 첫 번째 단락: 상단 툴바에서 라이트 / 다크 / 세피아 테마를 전환하면 Mermaid 다이어그램도 테마에 맞춰 다시 렌더링됩니다.
2. 두 번째 단락: 분할선 중앙을 드래그하면 좌우 너비 비율(\`20% ~ 80%\`)을 자유롭게 조절할 수 있습니다.
3. 세 번째 단락: 상태바의 \`LF\` / \`CRLF\` 버튼으로 저장 시 줄바꿈 형식을 전환할 수 있습니다.
4. 네 번째 단락: 상태바 우측 \`KO\` / \`EN\` 버튼으로 한국어와 영어 UI를 즉시 전환할 수 있습니다.
`;

let nextTabSeq = 1;
function createTabId(): string {
  nextTabSeq += 1;
  return `tab-${Date.now()}-${nextTabSeq}`;
}

export function createWelcomeTab(): DocumentTab {
  return {
    id: 'tab-welcome',
    title: 'Welcome.md',
    filePath: null,
    content: WELCOME_MARKDOWN,
    savedContent: WELCOME_MARKDOWN,
    eol: 'LF',
    isDirty: false,
    cursorLine: 1,
    cursorCol: 1,
  };
}

interface TabsState {
  tabs: DocumentTab[];
  activeTabId: string;
  closedTabs: DocumentTab[];
  newTab: (untitledTitle?: string) => string;
  openFromDialog: () => Promise<string | null>;
  openFromPath: (path: string) => Promise<string | null>;
  updateContent: (id: string, content: string) => void;
  saveTab: (id: string) => Promise<boolean>;
  saveTabAs: (id: string) => Promise<boolean>;
  closeTab: (id: string, confirmMessage?: (tab: DocumentTab) => boolean) => void;
  reopenLastClosedTab: () => boolean;
  updateTabPath: (oldPath: string, newPath: string, newName: string) => void;
  closeTabByPath: (path: string) => void;
  markExternalChanged: (path: string) => void;
  dismissExternalChange: (id: string) => void;
  reloadTabFromDisk: (id: string) => Promise<void>;
  restoreDrafts: (drafts: DraftSnapshot[]) => void;
  openDroppedBrowserFile: (name: string, rawText: string) => void;
  setActiveTab: (id: string) => void;
  setCursor: (id: string, line: number, col: number) => void;
  toggleEol: (id: string) => void;
}

const initialWelcome = createWelcomeTab();

export const useTabsStore = create<TabsState>((set, get) => ({
  tabs: [initialWelcome],
  activeTabId: initialWelcome.id,
  closedTabs: [],

  newTab: (untitledTitle = '제목 없음.md') => {
    const id = createTabId();
    const fresh: DocumentTab = {
      id,
      title: untitledTitle,
      filePath: null,
      content: '',
      savedContent: '',
      eol: 'LF',
      isDirty: false,
      cursorLine: 1,
      cursorCol: 1,
    };
    set((state) => ({
      tabs: [...state.tabs, fresh],
      activeTabId: id,
    }));
    return id;
  },

  openFromDialog: async () => {
    const result = await openMarkdownViaDialog();
    if (!result) return null;

    const existing = get().tabs.find(
      (t) => t.filePath !== null && isSamePath(t.filePath, result.path),
    );
    if (existing) {
      set({ activeTabId: existing.id });
      return existing.filePath;
    }

    if (isTauriRuntime()) {
      useSettingsStore.getState().addRecentFile(result.path);
    }

    const id = createTabId();
    const opened: DocumentTab = {
      id,
      title: result.name,
      filePath: result.path,
      content: result.content,
      savedContent: result.content,
      eol: result.eol,
      isDirty: false,
      cursorLine: 1,
      cursorCol: 1,
    };
    set((state) => {
      const replaceDefaultWelcome =
        state.tabs.length === 1 &&
        state.tabs[0].id === 'tab-welcome' &&
        state.tabs[0].filePath === null &&
        !state.tabs[0].isDirty;
      return {
        tabs: replaceDefaultWelcome ? [opened] : [...state.tabs, opened],
        activeTabId: id,
      };
    });
    return result.path;
  },

  openFromPath: async (path: string) => {
    const existing = get().tabs.find(
      (t) => t.filePath !== null && isSamePath(t.filePath, path),
    );
    if (existing) {
      set({ activeTabId: existing.id });
      return existing.filePath;
    }

    const result = await readMarkdownFile(path);
    if (isTauriRuntime()) {
      useSettingsStore.getState().addRecentFile(result.path);
    }

    const id = createTabId();
    const opened: DocumentTab = {
      id,
      title: result.name,
      filePath: result.path,
      content: result.content,
      savedContent: result.content,
      eol: result.eol,
      isDirty: false,
      cursorLine: 1,
      cursorCol: 1,
    };
    set((state) => {
      const replaceDefaultWelcome =
        state.tabs.length === 1 &&
        state.tabs[0].id === 'tab-welcome' &&
        state.tabs[0].filePath === null &&
        !state.tabs[0].isDirty;
      return {
        tabs: replaceDefaultWelcome ? [opened] : [...state.tabs, opened],
        activeTabId: id,
      };
    });
    return result.path;
  },

  updateContent: (id, content) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id
          ? {
              ...tab,
              content,
              isDirty: content !== tab.savedContent,
            }
          : tab,
      ),
    }));
  },

  saveTab: async (id) => {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab) return false;

    if (!tab.filePath) {
      return get().saveTabAs(id);
    }

    await writeMarkdownFile(tab.filePath, tab.content, tab.eol);
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? {
              ...t,
              savedContent: t.content,
              isDirty: false,
            }
          : t,
      ),
    }));
    return true;
  },

  saveTabAs: async (id) => {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab) return false;

    const saved = await saveMarkdownViaDialog(tab.title, tab.content, tab.eol);
    if (!saved) return false;

    if (isTauriRuntime()) {
      useSettingsStore.getState().addRecentFile(saved.path);
    }

    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? {
              ...t,
              title: saved.name,
              filePath: saved.path,
              savedContent: t.content,
              isDirty: false,
            }
          : t,
      ),
    }));
    return true;
  },

  closeTab: (id, confirmMessage) => {
    const state = get();
    const targetIndex = state.tabs.findIndex((t) => t.id === id);
    if (targetIndex === -1) return;

    const target = state.tabs[targetIndex];
    if (target.isDirty && confirmMessage && !confirmMessage(target)) {
      return;
    }

    const nextClosed = [target, ...state.closedTabs].slice(0, 15);
    const remaining = state.tabs.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      const fallback = createWelcomeTab();
      set({
        tabs: [fallback],
        activeTabId: fallback.id,
        closedTabs: nextClosed,
      });
      return;
    }

    let nextActive = state.activeTabId;
    if (state.activeTabId === id) {
      const nextIdx = Math.min(targetIndex, remaining.length - 1);
      nextActive = remaining[nextIdx].id;
    }

    set({
      tabs: remaining,
      activeTabId: nextActive,
      closedTabs: nextClosed,
    });
  },

  reopenLastClosedTab: () => {
    const state = get();
    if (state.closedTabs.length === 0) return false;

    const [last, ...restClosed] = state.closedTabs;
    const restoredId = createTabId();
    const restored: DocumentTab = {
      ...last,
      id: restoredId,
    };

    set({
      tabs: [...state.tabs, restored],
      activeTabId: restoredId,
      closedTabs: restClosed,
    });
    return true;
  },

  updateTabPath: (oldPath, newPath, newName) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.filePath === oldPath
          ? { ...tab, filePath: newPath, title: newName }
          : tab,
      ),
    }));
  },

  closeTabByPath: (path) => {
    const match = get().tabs.find((tab) => tab.filePath === path);
    if (match) {
      get().closeTab(match.id);
    }
  },

  markExternalChanged: (path) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.filePath === path ? { ...tab, externalChanged: true } : tab,
      ),
    }));
  },

  dismissExternalChange: (id) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id ? { ...tab, externalChanged: false } : tab,
      ),
    }));
  },

  reloadTabFromDisk: async (id) => {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab?.filePath) return;

    const fresh = await readMarkdownFile(tab.filePath);
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? {
              ...t,
              title: fresh.name,
              content: fresh.content,
              savedContent: fresh.content,
              eol: fresh.eol,
              isDirty: false,
              externalChanged: false,
            }
          : t,
      ),
    }));
  },

  restoreDrafts: (drafts) => {
    if (drafts.length === 0) return;
    const restoredTabs: DocumentTab[] = drafts.map((d) => ({
      id: createTabId(),
      title: d.title,
      filePath: d.filePath,
      content: d.content,
      savedContent: '',
      eol: d.eol,
      isDirty: true,
      cursorLine: 1,
      cursorCol: 1,
    }));

    set((state) => ({
      tabs: [...state.tabs, ...restoredTabs],
      activeTabId: restoredTabs[0].id,
    }));
  },

  openDroppedBrowserFile: (name, rawText) => {
    const eol: EolType = rawText.includes('\r\n') ? 'CRLF' : 'LF';
    const content = rawText.replace(/\r\n/g, '\n');
    const id = createTabId();
    const opened: DocumentTab = {
      id,
      title: name,
      filePath: null,
      content,
      savedContent: content,
      eol,
      isDirty: false,
      cursorLine: 1,
      cursorCol: 1,
    };
    set((state) => ({
      tabs: [...state.tabs, opened],
      activeTabId: id,
    }));
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  setCursor: (id, line, col) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id
          ? { ...tab, cursorLine: line, cursorCol: col }
          : tab,
      ),
    }));
  },

  toggleEol: (id) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id
          ? {
              ...tab,
              eol: tab.eol === 'LF' ? 'CRLF' : 'LF',
              isDirty: true,
            }
          : tab,
      ),
    }));
  },
}));
