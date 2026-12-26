// 路由级 SEO 元信息的单一来源。
// scripts/prerender.js（构建期快照）和 App.jsx 的 RouteMeta（客户端导航）
// 都从这里读取，保证两处永不同步漂移。
// 文案不带年份：倒计时自动滚到下一年，文案不应每年手动改。

export const siteUrl = 'https://keqing1120.cn';

const defaultDescription = '刻晴生日会筹备中，璃月七星玉衡星刻晴的生日庆典，欢迎创作者加入！';

export const seoRoutes = [
  {
    path: '/',
    title: '刻晴生日会 - 璃月七星玉衡星',
    description: defaultDescription,
    ogImage: `${siteUrl}/images/hero-title.png`,
    // 首页首屏真正会用到的大图，构建期注入 preload
    preloadImage: '/images/hero-title.png',
  },
  {
    path: '/contributors/',
    title: '全部贡献者名单 - 刻晴生日会',
    description: '刻晴生日会全部贡献者名单，感谢每一位创作者的努力。',
    ogImage: `${siteUrl}/images/hero-title.png`,
  },
];

// 按路径匹配（容忍尾部斜杠差异），未命中返回 null
export function matchSeoRoute(pathname) {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (
    seoRoutes.find((r) => (r.path.replace(/\/+$/, '') || '/') === normalized) ||
    null
  );
}
