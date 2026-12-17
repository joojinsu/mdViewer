import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { CalloutType } from '../../lib/markdown/remarkCallout';

interface CalloutBlockProps {
  type: CalloutType;
  title?: string;
  sourceLine?: number;
  sourceEnd?: number;
  children?: ReactNode;
}

const CALLOUT_ICONS: Record<CalloutType, ReactNode> = {
  note: <Info className="h-4 w-4 shrink-0" />,
  tip: <Lightbulb className="h-4 w-4 shrink-0" />,
  important: <MessageSquareWarning className="h-4 w-4 shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0" />,
  caution: <OctagonAlert className="h-4 w-4 shrink-0" />,
};

export function CalloutBlock({
  type,
  title,
  sourceLine,
  sourceEnd,
  children,
}: CalloutBlockProps) {
  const { t } = useI18n();
  const displayTitle = title?.trim() || t(`callout.${type}`);

  return (
    <div
      className={`md-callout md-callout-${type}`}
      data-callout={type}
      data-source-line={sourceLine}
      data-source-end={sourceEnd}
      role="note"
    >
      <div className="md-callout-title">
        {CALLOUT_ICONS[type]}
        <span>{displayTitle}</span>
      </div>
      <div className="md-callout-body">{children}</div>
    </div>
  );
}
