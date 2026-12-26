import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { MusicProvider } from './context/MusicContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import AllContributorsPage from './pages/AllContributorsPage';
import MusicPlayerWidget from './components/MusicPlayerWidget';
import { siteUrl, matchSeoRoute } from './config/seo.config';

// 路由切换时回到顶部（React Router 不会自动重置滚动位置）
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// 客户端导航后同步路由级 meta（title / canonical / og / twitter），
// 与 scripts/prerender.js 共用 seo.config.js 的同一份数据。
function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const route = matchSeoRoute(pathname);
    if (!route) return;

    document.title = route.title;

    const setContent = (selector, attr, value) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    const url = `${siteUrl}${route.path}`;
    setContent('meta[name="description"]', 'content', route.description);
    setContent('link[rel="canonical"]', 'href', url);
    setContent('meta[property="og:url"]', 'content', url);
    setContent('meta[property="og:title"]', 'content', route.title);
    setContent('meta[property="og:description"]', 'content', route.description);
    setContent('meta[property="og:image"]', 'content', route.ogImage);
    setContent('meta[name="twitter:title"]', 'content', route.title);
    setContent('meta[name="twitter:description"]', 'content', route.description);
    setContent('meta[name="twitter:image"]', 'content', route.ogImage);
  }, [pathname]);

  return null;
}

function NotFound() {
  return (
    <main className="min-h-[70vh] flex flex-col items-center justify-center gap-4 px-4">
      <h1 className="text-6xl font-title gradient-text">404</h1>
      <p className="text-[var(--text-secondary)]">页面不存在或已被移动</p>
      <Link
        to="/"
        className="px-4 py-2 rounded-lg text-keqing-purple bg-keqing-purple/10 hover:bg-keqing-purple/20 transition-colors ease-apple duration-300"
      >
        返回首页
      </Link>
    </main>
  );
}

function App() {
  return (
    <ThemeProvider>
      <MusicProvider>
        <BrowserRouter>
          <ScrollToTop />
          <RouteMeta />
          <div className="min-h-screen bg-[var(--page-bg)] text-[var(--text-primary)] transition-colors ease-apple duration-300">
            <Navbar />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/contributors" element={<AllContributorsPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <MusicPlayerWidget />
          </div>
        </BrowserRouter>
      </MusicProvider>
    </ThemeProvider>
  );
}

export default App;
