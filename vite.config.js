import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf-8')
);

function injectFontDisplaySwap() {
  return {
    name: 'inject-font-display-swap',
    enforce: 'post',
    transform(code, id) {
      if (!id.includes('LXGWNeoZhiSong/result.css')) return null;
      if (code.includes('font-display')) return null;
      return code.replace(/(@font-face\s*\{)/g, '$1\n  font-display: swap;');
    },
  };
}

function kebabCase(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([a-z])(\d)/g, '$1-$2')
    .toLowerCase();
}

function flattenVars(obj, prefix = '') {
  const vars = [];
  for (const [key, value] of Object.entries(obj)) {
    const cssKey = prefix ? `${prefix}-${kebabCase(key)}` : kebabCase(key);
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      vars.push(...flattenVars(value, cssKey));
    } else if (!Array.isArray(value) && value != null) {
      // 只把标量值（字符串、数字）转成 CSS 变量；数组由组件直接 import 使用；
      // null/undefined 跳过，避免生成 `--key: null;` 这种非法 CSS
      vars.push(`  --${cssKey}: ${value};`);
    }
  }
  return vars;
}

function loadThemeConfig() {
  const filePath = path.resolve('src/config/theme.config.js');
  const code = readFileSync(filePath, 'utf-8');
  // 去掉 ESM 导出标记后整体求值，支持文件顶部的共享常量（如主题色）
  const body = code.replace(/export\s+const\s+/g, 'const ');
  const fn = new Function(`${body}\nreturn themeConfig;`);
  return fn();
}

function generateThemeCSS() {
  const config = loadThemeConfig();
  const lightVars = flattenVars(config.colors.light);
  const darkVars = flattenVars(config.colors.dark);
  const homeVars = config.home ? flattenVars(config.home, 'home') : [];
  const effectsVars = config.effects ? flattenVars(config.effects, 'effects') : [];

  return [
    '/* 由 src/config/theme.config.js 自动生成，请勿直接编辑 */',
    ':root {',
    ...lightVars,
    ...homeVars,
    ...effectsVars,
    `  --font-title: ${config.fonts.title.join(', ')};`,
    `  --font-body: ${config.fonts.body.join(', ')};`,
    '}',
    '',
    '.dark {',
    ...darkVars,
    '}',
  ].join('\n');
}

function injectThemeVariables() {
  const cssPath = path.resolve('src/index.css').replace(/\\/g, '/');
  const cssFsPath = path.resolve('src/index.css');
  const themeFsPath = path.resolve('src/config/theme.config.js');
  return {
    name: 'inject-theme-variables',
    enforce: 'pre',
    // dev 模式下监听 theme.config.js：改配置后使 index.css 模块失效并整页刷新，
    // 重新生成注入的 CSS 变量（否则必须手动重启 dev server）
    configureServer(server) {
      server.watcher.add(themeFsPath);
      server.watcher.on('change', (changed) => {
        if (path.resolve(changed) !== themeFsPath) return;
        const mods = server.moduleGraph.getModulesByFile(cssFsPath);
        if (mods) {
          for (const mod of mods) server.moduleGraph.invalidateModule(mod);
        }
        server.hot.send({ type: 'full-reload' });
      });
    },
    transform(code, id) {
      const normalizedId = id.split('?')[0].replace(/\\/g, '/');
      if (normalizedId !== cssPath) return null;
      const themeCSS = generateThemeCSS();
      // 将生成的变量插入到 @import 之后、@tailwind 之前，避免 @import 失效
      const tailwindIdx = code.indexOf('@tailwind base');
      if (tailwindIdx === -1) {
        return `${themeCSS}\n\n${code}`;
      }
      return `${code.slice(0, tailwindIdx)}${themeCSS}\n\n${code.slice(tailwindIdx)}`;
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    injectThemeVariables(),
    injectFontDisplaySwap(),
  ],
  // 只向前端注入版本号字符串，避免组件直接 import package.json 把
  // scripts / devDependencies 打进 bundle
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    // Vite 8 默认用 Lightning CSS 压缩，它会将有相同值的
    // backdrop-filter 与 -webkit-backdrop-filter 误判为重复声明并删除标准前缀，
    // 导致生产构建毛玻璃失效。改用 esbuild 压缩保留两者。
    cssMinify: 'esbuild',
  },
  base: '/',
  server: {
    watch: {
      ignored: ['**/*.zip', 'public/music/**', '**/node_modules/**', '**/dist/**'],
    },
  },
});
