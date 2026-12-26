// localStorage 安全读写：无痕模式、禁用 Cookie、部分 WebView 下
// 访问 localStorage 会抛 SecurityError，直接调用会导致整页白屏。

export function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 存储不可用时静默降级，功能照常（只是不记住偏好）
  }
}
