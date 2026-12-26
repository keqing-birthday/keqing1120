// 审查修复端到端回归（对 python http.server 托管的 dist 跑）
import { chromium } from 'playwright';

const BASE = 'http://localhost:8090';
const results = [];
const check = (name, pass, detail = '') =>
  results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);

// WCAG 相对亮度对比度
function contrast(fg, bg) {
  const lum = (r, g, b) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const p = (s) => s.match(/\d+/g).map(Number);
  const [r1, g1, b1] = p(fg);
  const [r2, g2, b2] = p(bg);
  const l1 = lum(r1, g1, b1), l2 = lum(r2, g2, b2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const browser = await chromium.launch();

// ---- 1. 浅色模式 Hero 次按钮对比度 ----
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('#home button')];
    const sec = btns.find((b) => b.textContent.includes('了解更多')) || btns[1];
    const cs = getComputedStyle(sec);
    const glass = sec.closest('.glass-card');
    return {
      color: cs.color,
      text: sec.textContent,
      glassBg: glass ? getComputedStyle(glass).backgroundColor : 'none',
    };
  });
  // 文字压星空（深色渐变底）：用玻璃底与星空的近似混合值估算，直接对近黑底计算（最差情况）
  const c = contrast(m.color, 'rgb(30, 20, 45)');
  check('浅色 Hero 次按钮对比度(近似最差底)', c >= 3, `${m.color} ratio=${c.toFixed(2)}:1 glass=${m.glassBg}`);
  await page.close();
}

// ---- 2. /contributors/ 导航高亮 + 预渲染 meta ----
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const resp = await page.goto(BASE + '/contributors/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const active = await page.evaluate(() => {
    const link = [...document.querySelectorAll('header nav a')].find((a) => a.textContent.trim() === '贡献者');
    return { cls: link?.className || 'NOT FOUND', active: link?.className.includes('text-keqing-purple') };
  });
  check('/contributors/ 导航「贡献者」高亮', active.active, active.cls.slice(0, 80));
  const meta = await page.evaluate(() => ({
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.href,
    desc: document.querySelector('meta[name="description"]')?.content,
    ogDesc: document.querySelector('meta[property="og:description"]')?.content,
    preloadHero: !!document.querySelector('link[rel="preload"][href*="hero-title"]'),
  }));
  check('贡献者页 title', meta.title.includes('贡献者'), meta.title);
  check('贡献者页 canonical 带斜杠', meta.canonical === 'https://keqing1120.cn/contributors/', meta.canonical);
  check('贡献者页 description 非首页文案', meta.desc.includes('感谢'), meta.desc);
  check('贡献者页 og:description 已更新', meta.ogDesc.includes('感谢'), meta.ogDesc);
  check('贡献者页不再 preload hero-title', !meta.preloadHero);
  check('贡献者页 HTTP 200', resp.status() === 200, `status=${resp.status()}`);

  // ---- 3. 客户端导航回首页：title/canonical 更新 + header hero-mode ----
  await page.evaluate(() => {
    [...document.querySelectorAll('header nav a, header nav button')].find((a) => a.textContent.trim() === '首页')?.click();
  });
  await page.waitForTimeout(800);
  const back = await page.evaluate(() => ({
    title: document.title,
    canonical: document.querySelector('link[rel="canonical"]')?.href,
    headerCls: document.querySelector('header')?.className,
  }));
  check('回首页 title 还原', back.title === '刻晴生日会 - 璃月七星玉衡星', back.title);
  check('回首页 canonical 还原', back.canonical === 'https://keqing1120.cn/', back.canonical);
  check('回首页 header 带 dark hero-mode', back.headerCls.includes('hero-mode'), `"${back.headerCls}"`);
  await page.close();

  // 首页 preload 是构建期静态注入，直接查 dist HTML 源码
  const homeHtml = await (await fetch(BASE + '/')).text();
  check('首页 preload hero-title 已注入', homeHtml.includes('rel="preload" as="image" href="/images/hero-title.png"'));
}

// ---- 4. localStorage 禁用不白屏 ----
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('denied', 'SecurityError'); },
      set() { throw new DOMException('denied', 'SecurityError'); },
    });
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const childCount = await page.evaluate(() => document.getElementById('root').childElementCount);
  check('localStorage 禁用页面正常渲染', childCount > 0 && errors.length === 0, `root children=${childCount} errors=${errors.length}`);
  await page.close();
}

// ---- 5. 关闭态菜单/弹层不可聚焦 ----
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const menuTabbable = await page.evaluate(() => {
    const menu = document.querySelector('header .fixed.top-\\[72px\\]') || [...document.querySelectorAll('header .fixed')].pop();
    if (!menu) return 'menu not found';
    return menu.inert;
  });
  check('移动端菜单关闭时 inert', menuTabbable === true, String(menuTabbable));
  await page.close();
}

// ---- 6. 音乐卡片（展开版播放器带 slider，目前站点用 compact 版，验证紧凑版渲染正常） ----
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const widget = await page.evaluate(() => {
    const w = document.querySelector('.fixed.right-4');
    return w ? w.textContent.slice(0, 30) : null;
  });
  check('2xl 音乐挂件渲染', !!widget, JSON.stringify(widget));
  await page.close();
}

// ---- 7. 软 404 ----
{
  const page = await browser.newPage();
  const resp = await page.goto(BASE + '/nope-xyz', { waitUntil: 'domcontentloaded' });
  check('不存在路径返回 404 状态', resp.status() === 404, `status=${resp.status()}`);
  const page404 = await page.evaluate(() => document.body.textContent.includes('404'));
  check('404 页面有品牌内容', page404);
  await page.close();
}

await browser.close();
console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);
