import React, { useEffect, useState, useCallback, useRef } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

function getTouchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

/**
 * 图片点击放大预览灯箱（用于物理受力分析图、电路图、立体几何图等高清查看）
 * 桌面端支持滚轮缩放/鼠标拖拽/Esc；手机端支持双指捏合缩放/单指拖拽/双击缩放
 */
export default function ImageLightbox({ image, onClose }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0 });
  const pinchRef = useRef({ active: false, startDist: 0, startScale: 1 });
  const lastTapRef = useRef(0);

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

  // 桌面鼠标拖拽
  const handleMouseDown = (e) => {
    if (scale <= 1) return;
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handleMouseMove = (e) => {
    if (!dragging) return;
    setOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    setDragging(false);
  };

  // 手机触控：双指捏合缩放 + 单指平移 + 双击放大还原
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchRef.current = {
        active: true,
        startDist: getTouchDistance(e.touches),
        startScale: scale,
      };
      setDragging(false);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        if (scale > 1.05) resetView();
        else setScale(2);
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1) {
        setDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX - offset.x,
          y: e.touches[0].clientY - offset.y,
        };
      }
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const dist = getTouchDistance(e.touches);
      if (pinchRef.current.startDist > 0) {
        const nextScale = Math.min(
          3.5,
          Math.max(0.75, Number(((dist / pinchRef.current.startDist) * pinchRef.current.startScale).toFixed(2)))
        );
        setScale(nextScale);
        if (nextScale <= 1) setOffset({ x: 0, y: 0 });
      }
    } else if (e.touches.length === 1 && dragging && scale > 1) {
      setOffset({
        x: e.touches[0].clientX - dragStartRef.current.x,
        y: e.touches[0].clientY - dragStartRef.current.y,
      });
    }
  };

  const handleTouchEnd = (e) => {
    if (e.touches.length < 2) {
      pinchRef.current.active = false;
    }
    if (e.touches.length === 0) {
      setDragging(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/88 backdrop-blur-sm select-none"
      role="dialog"
      aria-modal="true"
      aria-label={image.alt || '配图放大预览'}
      onClick={onClose}
    >
      {/* 顶部工具栏 */}
      <div
        className="flex items-center justify-between px-3 sm:px-6 py-3 bg-slate-900/85 border-b border-slate-700/60 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs sm:text-sm font-medium truncate pr-3">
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
          <span className="text-xs font-mono w-11 text-center text-slate-300">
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
            className="ml-0.5 p-2 rounded-lg bg-slate-800 hover:bg-rose-600/90 transition"
            title="关闭预览 (Esc)"
            aria-label="关闭预览"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 图片交互舞台 */}
      <div
        className="flex-1 flex items-center justify-center overflow-hidden p-3 sm:p-8 touch-none"
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={handleMouseDown}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: dragging || pinchRef.current.active ? 'none' : 'transform 0.15s ease-out',
            cursor: scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          }}
          onDoubleClick={() => {
            if (scale > 1.05) resetView();
            else setScale(1.85);
          }}
          className="rounded-2xl bg-[#FCFBF8] p-2.5 sm:p-5 shadow-2xl max-w-[94vw] max-h-[78vh] flex items-center justify-center"
        >
          <img
            src={image.src}
            alt={image.alt || '题目配图'}
            draggable={false}
            className="max-w-full max-h-[72vh] object-contain rounded-lg"
          />
        </div>
      </div>

      {/* 底部提示 */}
      <div className="py-2.5 px-4 text-center text-xs text-slate-400 safe-bottom">
        <span className="sm:hidden">双指捏合或双击缩放 · 放大后单指拖动 · 点空白关闭</span>
        <span className="hidden sm:inline">滚轮或双击可缩放 · 放大后支持拖拽细节 · 按 Esc 或点击空白处关闭</span>
      </div>
    </div>
  );
}
