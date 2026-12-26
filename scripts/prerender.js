import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seoRoutes, siteUrl } from '../src/config/seo.config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const port = 4321;
const baseUrl = `http://localhost:${port}`;

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.xml': 'application/xml',
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = new URL(req.url, baseUrl).pathname;
      let filePath = path.join(distDir, urlPath);

      try {
        const stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }
      } catch {
        // 客户端路由回退：未命中文件时返回 index.html
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = mimeTypes[ext] || 'application/octet-stream';

      try {
        const content = await fs.readFile(filePath);
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    // 端口被占用时明确报错退出，而不是让构建永久挂起
    server.on('error', (err) => {
      reject(new Error(`预渲染服务器启动失败（端口 ${port}）：${err.message}`));
    });
    server.listen(port, () => resolve(server));
  });
}

// 把路由 meta 写入页面：title / canonical / og / twitter，
// 并按路由注入首屏资源 preload（与 App.jsx 的 RouteMeta 同源，seo.config.js）
async function applyRouteMeta(page, route) {
  await page.evaluate(
    (route) => {
      document.title = route.title;
      const url = `${route.siteUrl}${route.path}`;
      const setAttr = (selector, attr, value) => {
        const el = document.querySelector(selector);
        if (el) el.setAttribute(attr, value);
      };
      setAttr('meta[name="description"]', 'content', route.description);
      setAttr('link[rel="canonical"]', 'href', url);
      setAttr('meta[property="og:url"]', 'content', url);
      setAttr('meta[property="og:title"]', 'content', route.title);
      setAttr('meta[property="og:description"]', 'content', route.description);
      setAttr('meta[property="og:image"]', 'content', route.ogImage);
      setAttr('meta[name="twitter:title"]', 'content', route.title);
      setAttr('meta[name="twitter:description"]', 'content', route.description);
      setAttr('meta[name="twitter:image"]', 'content', route.ogImage);

      // 先清掉基底 HTML 可能带有的图片 preload（SPA 回退时基底是首页快照），
      // 再按本路由需要注入，保证每个路由的预加载精确
      document
        .querySelectorAll('link[rel="preload"][as="image"]')
        .forEach((el) => el.remove());
      if (route.preloadImage) {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = route.preloadImage;
        document.head.appendChild(link);
      }
    },
    { ...route, siteUrl },
  );
}

// 用路由表生成 sitemap.xml，lastmod 取构建当天
async function writeSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = seoRoutes
    .map(
      (r) => `  <url>
    <loc>${siteUrl}${r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${r.path === '/' ? '1.0' : '0.8'}</priority>
  </url>`,
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  await fs.writeFile(path.join(distDir, 'sitemap.xml'), xml, 'utf-8');
  console.log(`✓ sitemap.xml 已生成（lastmod ${today}）`);
}

async function prerender() {
  const server = await startServer();
  let browser;

  try {
    try {
      browser = await chromium.launch();
    } catch (launchErr) {
      // 未安装 Playwright 浏览器（如全新克隆的环境 npm ci 后）时跳过预渲染，
      // 只影响 SEO 快照，不影响构建产物本身
      console.warn(`⚠ 预渲染已跳过：${launchErr.message.split('\n')[0]}`);
      console.warn('  如需启用 SEO 预渲染，请运行 npx playwright install chromium');
      return;
    }

    for (const route of seoRoutes) {
      const page = await browser.newPage();
      await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'networkidle' });

      // 等待 React 渲染完成
      await page.waitForSelector('#root', { state: 'attached' });

      await applyRouteMeta(page, route);

      const html = await page.content();

      const outputPath =
        route.path === '/'
          ? path.join(distDir, 'index.html')
          : path.join(distDir, route.path, 'index.html');

      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, html, 'utf-8');

      console.log(`✓ 预渲染 ${route.path} -> ${outputPath}`);
      await page.close();
    }

    await writeSitemap();
  } catch (err) {
    console.error('预渲染失败：', err.message);
    console.error('提示：如果尚未安装 Playwright 浏览器，请运行 npx playwright install chromium');
    process.exit(1);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

prerender();
