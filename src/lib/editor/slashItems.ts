import type { EditorView } from '@codemirror/view';
import {
  insertCallout,
  insertCodeBlock,
  insertHorizontalRule,
  insertMathBlock,
  insertMermaid,
  insertTodayDate,
  setHeadingLevel,
  toggleLinePrefix,
} from './markdownCommands';

export interface SlashCommandItem {
  id: string;
  labelKo: string;
  labelEn: string;
  descKo: string;
  descEn: string;
  keywords: string[];
  category: 'heading' | 'list' | 'block' | 'callout';
  action: (view: EditorView, openTableModal: () => void) => void;
}

export const SLASH_ITEMS: SlashCommandItem[] = [
  {
    id: 'h1',
    labelKo: '제목 1 (H1)',
    labelEn: 'Heading 1',
    descKo: '가장 큰 문서 제목',
    descEn: 'Large section heading',
    keywords: ['h1', 'heading', '제목', '대제목', '#'],
    category: 'heading',
    action: (view) => setHeadingLevel(view, 1),
  },
  {
    id: 'h2',
    labelKo: '제목 2 (H2)',
    labelEn: 'Heading 2',
    descKo: '중간 크기 섹션 제목',
    descEn: 'Medium section heading',
    keywords: ['h2', 'heading', '제목', '소제목', '##'],
    category: 'heading',
    action: (view) => setHeadingLevel(view, 2),
  },
  {
    id: 'h3',
    labelKo: '제목 3 (H3)',
    labelEn: 'Heading 3',
    descKo: '작은 하위 제목',
    descEn: 'Small subsection heading',
    keywords: ['h3', 'heading', '제목', '###'],
    category: 'heading',
    action: (view) => setHeadingLevel(view, 3),
  },
  {
    id: 'bullet',
    labelKo: '글머리 목록',
    labelEn: 'Bullet List',
    descKo: '기호로 시작하는 목록 (- )',
    descEn: 'Unordered bulleted list',
    keywords: ['ul', 'bullet', 'list', '목록', '글머리'],
    category: 'list',
    action: (view) => toggleLinePrefix(view, '- '),
  },
  {
    id: 'ordered',
    labelKo: '번호 목록',
    labelEn: 'Numbered List',
    descKo: '숫자 순서 목록 (1. )',
    descEn: 'Ordered numbered list',
    keywords: ['ol', 'ordered', 'number', '번호', '목록'],
    category: 'list',
    action: (view) => toggleLinePrefix(view, '1. '),
  },
  {
    id: 'task',
    labelKo: '체크리스트',
    labelEn: 'Task Checklist',
    descKo: '할 일 체크박스 (- [ ] )',
    descEn: 'Trackable GFM task item',
    keywords: ['task', 'todo', 'checkbox', '체크', '할일'],
    category: 'list',
    action: (view) => toggleLinePrefix(view, '- [ ] '),
  },
  {
    id: 'table',
    labelKo: '표 삽입 (Table)',
    labelEn: 'Insert Table',
    descKo: '시각적 도우미로 마크다운 표 생성',
    descEn: 'Create a GFM table visually',
    keywords: ['table', 'grid', '표', '테이블'],
    category: 'block',
    action: (_view, openTableModal) => openTableModal(),
  },
  {
    id: 'code',
    labelKo: '코드 블록',
    labelEn: 'Code Block',
    descKo: '구문 강조 코드 펜스 삽입',
    descEn: 'Fenced code block with syntax highlighting',
    keywords: ['code', 'fence', 'snippet', '코드', '블록'],
    category: 'block',
    action: (view) => insertCodeBlock(view, 'ts'),
  },
  {
    id: 'math',
    labelKo: '수식 블록 (KaTeX)',
    labelEn: 'Math Block (KaTeX)',
    descKo: '블록 수학 수식 ($$...$$)',
    descEn: 'Display LaTeX formula block',
    keywords: ['math', 'katex', 'latex', 'formula', '수식'],
    category: 'block',
    action: (view) => insertMathBlock(view),
  },
  {
    id: 'mermaid-flow',
    labelKo: 'Mermaid 순서도',
    labelEn: 'Mermaid Flowchart',
    descKo: '흐름도 다이어그램 템플릿',
    descEn: 'Flowchart diagram template',
    keywords: ['mermaid', 'flowchart', 'diagram', '다이어그램', '순서도'],
    category: 'block',
    action: (view) => insertMermaid(view, 'flowchart'),
  },
  {
    id: 'mermaid-seq',
    labelKo: 'Mermaid 시퀀스',
    labelEn: 'Mermaid Sequence',
    descKo: '시퀀스 다이어그램 템플릿',
    descEn: 'Sequence diagram template',
    keywords: ['mermaid', 'sequence', 'diagram', '시퀀스'],
    category: 'block',
    action: (view) => insertMermaid(view, 'sequence'),
  },
  {
    id: 'callout-note',
    labelKo: '콜아웃: 참고 (NOTE)',
    labelEn: 'Callout: Note',
    descKo: '파란색 참고 안내 박스',
    descEn: 'Highlight helpful information',
    keywords: ['callout', 'note', 'info', '콜아웃', '참고'],
    category: 'callout',
    action: (view) => insertCallout(view, 'note'),
  },
  {
    id: 'callout-tip',
    labelKo: '콜아웃: 팁 (TIP)',
    labelEn: 'Callout: Tip',
    descKo: '초록색 팁 안내 박스',
    descEn: 'Helpful advice or best practice',
    keywords: ['callout', 'tip', '콜아웃', '팁'],
    category: 'callout',
    action: (view) => insertCallout(view, 'tip'),
  },
  {
    id: 'callout-warning',
    labelKo: '콜아웃: 주의 (WARNING)',
    labelEn: 'Callout: Warning',
    descKo: '노란색 주의 안내 박스',
    descEn: 'Urgent attention warning',
    keywords: ['callout', 'warning', 'warn', '콜아웃', '주의'],
    category: 'callout',
    action: (view) => insertCallout(view, 'warning'),
  },
  {
    id: 'callout-caution',
    labelKo: '콜아웃: 경고 (CAUTION)',
    labelEn: 'Callout: Caution',
    descKo: '빨간색 위험 경고 박스',
    descEn: 'Critical danger notice',
    keywords: ['callout', 'caution', 'danger', '콜아웃', '경고'],
    category: 'callout',
    action: (view) => insertCallout(view, 'caution'),
  },
  {
    id: 'quote',
    labelKo: '인용문',
    labelEn: 'Blockquote',
    descKo: '인용 블록 (> )',
    descEn: 'Indented quotation block',
    keywords: ['quote', 'blockquote', '인용'],
    category: 'block',
    action: (view) => toggleLinePrefix(view, '> '),
  },
  {
    id: 'hr',
    labelKo: '구분선',
    labelEn: 'Divider (---)',
    descKo: '가로 구분선 삽입',
    descEn: 'Horizontal rule divider',
    keywords: ['hr', 'divider', 'line', '구분선'],
    category: 'block',
    action: (view) => insertHorizontalRule(view),
  },
  {
    id: 'date',
    labelKo: '오늘 날짜',
    labelEn: 'Today Date',
    descKo: 'YYYY-MM-DD 형식 날짜 삽입',
    descEn: 'Insert current YYYY-MM-DD date',
    keywords: ['date', 'today', '날짜', '오늘'],
    category: 'block',
    action: (view) => insertTodayDate(view),
  },
];

export function filterSlashItems(query: string): SlashCommandItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return SLASH_ITEMS;

  return SLASH_ITEMS.filter(
    (item) =>
      item.labelKo.toLowerCase().includes(needle) ||
      item.labelEn.toLowerCase().includes(needle) ||
      item.descKo.toLowerCase().includes(needle) ||
      item.descEn.toLowerCase().includes(needle) ||
      item.keywords.some((kw) => kw.toLowerCase().includes(needle)),
  );
}
