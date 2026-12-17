import { useCallback, useRef, useState, type ReactNode } from 'react';

interface SplitPaneProps {
  ratio: number;
  onRatioChange: (ratio: number) => void;
  left: ReactNode;
  right: ReactNode;
}

export function SplitPane({
  ratio,
  onRatioChange,
  left,
  right,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateRatioFromClientX = useCallback(
    (clientX: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const raw = (clientX - rect.left) / rect.width;
      const clamped = Math.min(0.8, Math.max(0.2, raw));
      onRatioChange(clamped);
    },
    [onRatioChange],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateRatioFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateRatioFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const leftPct = `${(ratio * 100).toFixed(2)}%`;

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full overflow-hidden select-none"
    >
      <div
        className="no-print h-full min-w-0 overflow-hidden select-text"
        style={{ width: leftPct }}
      >
        {left}
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="no-print group relative flex h-full w-1.5 shrink-0 cursor-col-resize items-center justify-center transition-colors"
        style={{
          backgroundColor: dragging
            ? 'var(--accent)'
            : 'var(--border-subtle)',
        }}
      >
        <div
          className="h-8 w-0.5 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </div>

      <div className="h-full min-w-0 flex-1 overflow-hidden select-text">
        {right}
      </div>
    </div>
  );
}
