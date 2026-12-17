import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useI18n } from '../../i18n';

export type LightboxPayload =
  | { kind: 'image'; src: string; alt?: string }
  | { kind: 'mermaid'; svg: string; code: string };

interface LightboxModalProps {
  payload: LightboxPayload | null;
  onClose: () => void;
}

export function LightboxModal({ payload, onClose }: LightboxModalProps) {
  const { t } = useI18n();
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [copiedSvg, setCopiedSvg] = useState(false);

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, [payload]);

  useEffect(() => {
    if (!payload) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(4, Number((s + 0.2).toFixed(2))));
      } else if (e.key === '-') {
        setScale((s) => Math.max(0.25, Number((s - 0.2).toFixed(2))));
      } else if (e.key === '0') {
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, payload]);

  if (!payload) return null;

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setScale((s) => Math.min(4, Math.max(0.25, Number((s + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setDragOrigin({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setOffset({
      x: e.clientX - dragOrigin.x,
      y: e.clientY - dragOrigin.y,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleDownloadSvg = () => {
    if (payload.kind !== 'mermaid') return;
    const blob = new Blob([payload.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diagram.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySvg = async () => {
    if (payload.kind !== 'mermaid') return;
    try {
      await navigator.clipboard.writeText(payload.svg);
      setCopiedSvg(true);
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      {/* Top toolbar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-4 py-2.5 text-white">
        <div className="truncate text-sm font-medium">
          {payload.kind === 'image'
            ? payload.alt || payload.src
            : 'Mermaid Diagram'}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.25, Number((s - 0.25).toFixed(2))))}
            title={t('lightbox.zoomOut')}
            className="rounded p-1.5 hover:bg-white/15"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[48px] text-center text-xs tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))))}
            title={t('lightbox.zoomIn')}
            className="rounded p-1.5 hover:bg-white/15"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }}
            title={t('lightbox.resetZoom')}
            className="rounded p-1.5 hover:bg-white/15"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {payload.kind === 'mermaid' && (
            <>
              <div className="mx-1 h-4 w-px bg-white/20" />
              <button
                type="button"
                onClick={() => void handleCopySvg()}
                title={t('lightbox.copySvg')}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-white/15"
              >
                {copiedSvg ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedSvg ? t('viewer.copied') : 'SVG'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                title={t('lightbox.downloadSvg')}
                className="flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-white/15"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t('lightbox.download')}</span>
              </button>
            </>
          )}

          <div className="mx-1 h-4 w-px bg-white/20" />
          <button
            type="button"
            onClick={onClose}
            title={t('lightbox.close')}
            className="rounded p-1.5 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="flex flex-1 cursor-grab items-center justify-center overflow-hidden active:cursor-grabbing"
      >
        <div
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: dragging ? 'none' : 'transform 120ms ease-out',
          }}
          className="select-none"
        >
          {payload.kind === 'image' ? (
            <img
              src={payload.src}
              alt={payload.alt ?? ''}
              draggable={false}
              className="max-h-[85vh] max-w-[90vw] rounded-lg bg-white object-contain shadow-2xl"
            />
          ) : (
            <div
              className="max-h-[85vh] max-w-[90vw] rounded-xl bg-white p-6 shadow-2xl"
              dangerouslySetInnerHTML={{ __html: payload.svg }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
