import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { themeConfig } from '../config/theme.config';

const toastConfig = themeConfig.effects.toast;
const DURATION = toastConfig.duration;
const EXIT_DURATION = toastConfig.exitDuration;

export default function Toast({ message, type = 'success', visible, onClose }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!visible) return;

    // 双 rAF 确保先完成一帧隐藏态绘制，再切到显示态，过渡才有起点。
    // 单次 setTimeout(0) 不保证经过渲染帧，重挂载快速触发时会丢失进场动画。
    let raf2;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShow(true));
    });
    const dismiss = setTimeout(() => setShow(false), DURATION);
    const close = setTimeout(() => onClose(), DURATION + EXIT_DURATION);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(dismiss);
      clearTimeout(close);
    };
  }, [visible, onClose]);

  if (!visible || typeof document === 'undefined') return null;

  const isSuccess = type === 'success';
  const title = isSuccess ? '复制成功' : '复制失败';

  const handleClose = () => {
    setShow(false);
    setTimeout(onClose, EXIT_DURATION);
  };

  return createPortal(
    <div
      className="fixed top-4 right-4 z-[9999] w-80 max-w-[calc(100vw-2rem)]"
      style={{
        // 过渡时长跟随 theme.config.js 的 effects.toast.exitDuration
        // 缓动用 Apple 风格 ease-out（与 tailwind 的 ease-apple 曲线一致）
        transition: `opacity ${EXIT_DURATION}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${EXIT_DURATION}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        opacity: show ? 1 : 0,
        // 显示态用 none 而不是 translateX(0)：常驻 transform 会让该元素成为
        // iOS Safari 上 backdrop-filter 的采样边界，导致玻璃底失效（同全站毛玻璃修复）
        transform: show ? 'none' : 'translateX(100%)',
        pointerEvents: show ? 'auto' : 'none',
      }}
      role="status"
      aria-live="polite"
    >
      <div
        className={[
          'relative overflow-hidden rounded-2xl p-4',
          'border border-[var(--border-color)]',
          'bg-[var(--card-bg)] text-[var(--text-primary)]',
          'shadow-2xl backdrop-blur-xl',
          'flex items-start gap-3',
        ].join(' ')}
      >
        {/* 左侧主题色图标 */}
        <div
          className={[
            'shrink-0 p-2 rounded-full',
            isSuccess
              ? 'bg-[var(--accent-purple)]/15 text-[var(--accent-purple)]'
              : 'bg-red-500/15 text-red-500',
          ].join(' ')}
        >
          {isSuccess ? <Check size={18} strokeWidth={2.5} /> : <X size={18} strokeWidth={2.5} />}
        </div>

        {/* 标题 + 内容 */}
        <div className="flex-1 min-w-0 pt-0.5">
          <h4 className="text-sm font-semibold leading-tight">{title}</h4>
          {/* 文案与标题重复（如"复制成功"）时不再渲染第二行 */}
          {message && message !== title && (
            <p className="mt-0.5 text-sm opacity-85 leading-snug">{message}</p>
          )}
        </div>

        {/* 关闭按钮 */}
        <button
          onClick={handleClose}
          className="shrink-0 p-1 rounded-full text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors ease-apple duration-300"
          aria-label="关闭通知"
        >
          <X size={14} />
        </button>

        {/* 底部自动消失进度条 */}
        <div className="absolute bottom-0 left-0 h-0.5 bg-current opacity-20">
          <div
            className="h-full bg-current origin-left"
            style={{
              animation: `toast-progress ${DURATION}ms linear forwards`,
            }}
          />
        </div>
      </div>

      <style>{`
        @keyframes toast-progress {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
      `}</style>
    </div>,
    document.body
  );
}
