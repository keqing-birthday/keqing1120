/** @type {import('tailwindcss').Config} */
import { themeConfig } from './src/config/theme.config.js';

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        keqing: themeConfig.brand,
      },
      fontFamily: {
        title: themeConfig.fonts.title,
        body: themeConfig.fonts.body,
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
      },
      // Apple 风格非线性缓动
      transitionTimingFunction: {
        // 标准缓出：快进慢收，用于绝大多数过渡（类似 Apple 的 ease-out）
        apple: 'cubic-bezier(0.22, 1, 0.36, 1)',
        // 带回弹的弹簧曲线：用于弹入、展开类动画
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
