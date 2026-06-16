// ============================================================
// 聊天滚动控制 Hook — 自动滚底 + 手动滚顶/滚底按钮
// ============================================================
import { useRef, useEffect, useState, useCallback } from 'react';

export function useChatScroll(dep: unknown) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [atTop, setAtTop] = useState(true);

  const checkPosition = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const threshold = 60;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < threshold);
    setAtTop(el.scrollTop < threshold);
  }, []);

  // 自动滚底
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const shouldScroll = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (shouldScroll || atBottom) {
      el.scrollTop = el.scrollHeight;
    }
    checkPosition();
  }, [dep]); // eslint-disable-line react-hooks/exhaustive-deps

  // 监听用户滚动
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkPosition, { passive: true });
    return () => el.removeEventListener('scroll', checkPosition);
  }, [checkPosition]);

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  const scrollToTop = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return { containerRef, atBottom, atTop, scrollToBottom, scrollToTop };
}
