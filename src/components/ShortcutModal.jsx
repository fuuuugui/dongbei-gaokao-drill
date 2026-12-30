import React, { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

const SHORTCUTS = [
  { keys: ['←', '→'], desc: '切换到上一题 / 下一题（单题跳转）' },
  { keys: ['H'], desc: '渐进式解锁下一步思路提示' },
  { keys: ['Space'], desc: '展开或收起参考答案与完整解析' },
  { keys: ['1', '2', '3'], desc: '快速标记：1 已掌握 / 2 模糊 / 3 不会（自动进错题本）' },
  { keys: ['Esc'], desc: '关闭图片放大预览或当前弹窗' },
];

export default function ShortcutModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="快捷键与刷题说明"
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5" style={{ color: 'var(--accent-math)' }} />
            <h2 className="text-base font-bold">键盘快捷键 · 专注刷题</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
            aria-label="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="space-y-3">
          {SHORTCUTS.map((item) => (
            <li
              key={item.desc}
              className="flex items-center justify-between gap-3 text-sm pb-2.5 border-b last:border-b-0 last:pb-0"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>{item.desc}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd key={k} className="kbd-badge">
                    {k}
                  </kbd>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <div
          className="rounded-xl p-3.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          提示：<strong>📐 数学</strong> 与 <strong>⚡ 物理</strong> 的刷题进度、筛选条件和错题本均保存在本地浏览器{' '}
          <code>localStorage</code> 中并完全隔离。点击题目中的受力分析图或电路图可直接放大拖拽查看。
        </div>
      </div>
    </div>
  );
}
