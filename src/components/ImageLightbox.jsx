import React, { useEffect, useState, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

/**
 * 图片点击放大预览灯箱（用于物理受力分析图、电路图、立体几何图等高清查看）
 * 支持按钮缩放、鼠标滚轮缩放、拖拽平移、Esc / 点击遮罩关闭
 */
export default function ImageLightbox({ image, onClose }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!image) return;
    resetView();
  }, [image, resetView]);

  useEffect(() => {
    if (!image) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setScale((s) => Math.min(3.5, Number((s + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        e.preventDefault();
        setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))));
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [image, onClose, resetView]);

  if (!image) return null;

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setScale((prev) => {
      const next = Math.min(3.5, Math.max(0.5, Number((prev + delta).toFixed(2))));
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e) => {
    if (scale <= 1) return;
    setDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    setOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/85 backdrop-blur-sm select-none"
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || '配图放大预览'}
      onClick={onClose}
    >
      {/* 顶部工具栏 */}
      <div
        className="flex items-center justify-between px-4 sm:px-6 py-3 bg-slate-900/80 border-b border-slate-700/60 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-sm font-medium truncate pr-4">
          {image.alt || '题目配图预览'}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition"
            title="缩小 (-)"
            aria-label="缩小"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono w-12 text-center text-slate-300">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(3.5, Number((s + 0.25).toFixed(2))))}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition"
            title="放大 (+)"
            aria-label="放大"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition"
            title="重置缩放 (0)"
            aria-label="重置缩放"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-1 p-2 rounded-lg bg-slate-800 hover:bg-rose-600/90 transition"
            title="关闭预览 (Esc)"
            aria-label="关闭预览"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 图片交互舞台 */}
      <div
        className="flex-1 flex items-center justify-center overflow-hidden p-4 sm:p-8"
        onWheel={handleWheel}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={handlePointerDown}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: dragging ? 'none' : 'transform 0.15s ease-out',
            cursor: scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          }}
          onDoubleClick={() => {
            if (scale > 1) resetView();
            else setScale(1.75);
          }}
          className="rounded-2xl bg-[#FCFBF8] p-3 sm:p-5 shadow-2xl max-w-[92vw] max-h-[80vh] flex items-center justify-center"
        >
          <img
            src={image.src}
            alt={image.alt || '题目配图'}
            draggable={false}
            className="max-w-full max-h-[74vh] object-contain rounded-lg"
          />
        </div>
      </div>

      {/* 底部提示 */}
      <div className="py-2.5 text-center text-xs text-slate-400">
        滚轮或双击可缩放 · 放大后支持拖拽细节 · 按 Esc 或点击空白处关闭
      </div>
    </div>
  );
}
