import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { Menu, X, Music, Play, Pause } from 'lucide-react';
import { useMusic } from '../context/useMusic';
import MusicPlayerCard from './MusicPlayerCard';
import LiquidGlass from './LiquidGlass';
import OptimizedImage from './OptimizedImage';
import BilibiliIcon from './icons/BilibiliIcon';
import GithubIcon from './icons/GithubIcon';

const HERO_BOTTOM_THRESHOLD = 80;

const navLinks = [
  { id: 'home', label: '首页', to: '/' },
  { id: 'recruit', label: '招募信息', to: '/#recruit' },
  { id: 'contact', label: '联系方式', to: '/#contact' },
];

const rightNavLinks = [
  { id: 'contributors', label: '贡献者', to: '/contributors' },
];

// 右侧外链，后续可直接添加
const externalLinks = [
  {
    label: 'B站',
    href: 'https://space.bilibili.com/3632305880959347?spm_id_from=333.1387.follow.user_card.click',
    icon: BilibiliIcon,
  },
  {
    label: 'GitHub',
    href: 'https://github.com/keqing-birthday/keqing1120',
    icon: GithubIcon,
  },
];

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMusicCardOpen, setIsMusicCardOpen] = useState(false);
  // 音乐弹层首次打开前不加载封面图（弹层常驻 DOM，关闭时也挂着 <img>）
  const [musicCardEverOpened, setMusicCardEverOpened] = useState(false);
  const [isOverHero, setIsOverHero] = useState(true);
  const [isDark, setIsDark] = useState(false);
  // 首页内当前浏览到的锚点区块（home/recruit/contact），驱动左侧导航高亮
  const [activeSection, setActiveSection] = useState('home');
  const { isPlaying, currentTrack } = useMusic();
  const musicButtonRef = useRef(null);
  const musicPopupRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  // 归一化路径：/contributors 与 /contributors/ 视为同一路由
  const pathname = location.pathname.replace(/\/+$/, '') || '/';

  // 浅色模式位于封面区时，导航栏切为深色外观。
  // 依赖 location.pathname：从其它页面跳回首页后 #home 才挂载，需要重查
  useEffect(() => {
    const checkHero = () => {
      const hero = document.getElementById('home');
      if (!hero) {
        setIsOverHero(false);
        return;
      }
      setIsOverHero(hero.getBoundingClientRect().bottom > HERO_BOTTOM_THRESHOLD);
    };

    checkHero();
    window.addEventListener('scroll', checkHero, { passive: true });
    window.addEventListener('resize', checkHero);
    return () => {
      window.removeEventListener('scroll', checkHero);
      window.removeEventListener('resize', checkHero);
    };
  }, [location.pathname]);

  // 锚点导航高亮：左侧导航都是首页内区块（/#recruit、/#contact），
  // 路径恒为 /，必须按滚动位置判断当前区块，否则高亮永远停在"首页"
  useEffect(() => {
    if (pathname !== '/') return;
    const sectionIds = navLinks.map(({ id }) => id);
    const NAV_OFFSET = 120;

    const update = () => {
      const pos = window.scrollY + NAV_OFFSET;
      let current = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        // 用矩形位置而非 offsetTop：后者相对 offsetParent，
        // 区块若有定位祖先（含 transform 的容器）会量错
        if (el && el.getBoundingClientRect().top + window.scrollY <= pos) current = id;
      }
      setActiveSection(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [pathname]);

  // 监听主题变化（含系统主题）
  useEffect(() => {
    const updateDark = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    updateDark();
    const observer = new MutationObserver(updateDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const heroMode = isOverHero && !isDark;

  // 点击外部关闭音乐卡片
  useEffect(() => {
    const handleClickOutside = (e) => {
      const insideButton = musicButtonRef.current && musicButtonRef.current.contains(e.target);
      const insidePopup = musicPopupRef.current && musicPopupRef.current.contains(e.target);
      if (!insideButton && !insidePopup) {
        setIsMusicCardOpen(false);
      }
    };
    if (isMusicCardOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isMusicCardOpen]);

  const scrollToSection = (id) => {
    setIsMobileMenuOpen(false);

    if (id === 'home') {
      if (location.pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate('/');
      }
      return;
    }

    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: id } });
      return;
    }

    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className={heroMode ? 'dark hero-mode' : ''}>
      <nav className="fixed top-3 left-3 right-3 md:top-4 md:left-6 md:right-6 z-50">
        <LiquidGlass className="w-full" cornerRadius={16}>
          <div className="max-w-7xl mx-auto px-3 md:px-6">
            <div className="flex items-center justify-between h-14 min-w-0">
              {/* 左侧：Logo + 目录导航 */}
              <div className="flex items-center gap-2 md:gap-6 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <OptimizedImage
                    src="/favicon.png"
                    alt="刻晴生日会"
                    className="w-8 h-8 object-contain flex-shrink-0 rounded-md"
                    loading="eager"
                    width={32}
                    height={32}
                  />
                  <span className="font-title text-xl gradient-text whitespace-nowrap truncate hidden [@media(min-width:380px)]:inline">刻晴生日会</span>
                  {isPlaying && (
                    <span className="text-xs text-keqing-purple animate-pulse flex-shrink-0">
                      <Music size={12} className="inline" />
                    </span>
                  )}
                </div>

                {/* Desktop Nav */}
                <div className="hidden md:flex items-center gap-1">
                  {navLinks.map(({ id, label, to }) => {
                    // home 走 scrollToSection（Link 导航到同一路径是无操作，页面不会回顶）
                    const isRoute = to && !to.startsWith('/#') && id !== 'home';
                    const active = pathname === '/' && id === activeSection;
                    const className = `px-3 py-1.5 text-sm rounded-lg transition-colors ease-apple duration-300 ${
                      active
                        ? 'text-keqing-purple bg-keqing-purple/10'
                        : 'text-gray-700 dark:text-gray-300 hover:text-keqing-purple dark:hover:text-keqing-purple hover:bg-black/5 dark:hover:bg-white/5'
                    }`;

                    return isRoute ? (
                      <Link key={id} to={to} className={className}>
                        {label}
                      </Link>
                    ) : (
                      <button key={id} onClick={() => scrollToSection(id)} className={className}>
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 右侧：外链 + 主题切换 + 音乐 + 移动端菜单 */}
              <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
                {/* 外链预留区 */}
                {externalLinks.length > 0 && (
                  <div className="hidden md:flex items-center gap-1 pr-2 border-r border-gray-300/50 dark:border-gray-700/50">
                    {externalLinks.map(({ label, href, icon: Icon }) => (
                      <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={label}
                        className="flex items-center justify-center w-9 h-9 text-gray-700 dark:text-gray-300 hover:text-keqing-purple dark:hover:text-keqing-purple transition-colors ease-apple duration-300 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        {Icon && <Icon size={20} />}
                      </a>
                    ))}
                  </div>
                )}

                {/* 右侧页面导航 */}
                <div className="hidden md:flex items-center gap-1 pr-2 border-r border-gray-300/50 dark:border-gray-700/50">
                  {rightNavLinks.map(({ id, label, to }) => {
                    const active = pathname === to;
                    return (
                      <Link
                        key={id}
                        to={to}
                        className={`px-3 py-1.5 text-sm rounded-lg transition-colors ease-apple duration-300 ${
                          active
                            ? 'text-keqing-purple bg-keqing-purple/10'
                            : 'text-gray-700 dark:text-gray-300 hover:text-keqing-purple dark:hover:text-keqing-purple hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {label}
                      </Link>
                    );
                  })}
                </div>

                <ThemeToggle />

                {/* 音乐按钮 */}
                {currentTrack && (
                  <div className="2xl:hidden">
                    <button
                      ref={musicButtonRef}
                      onClick={() => {
                        setIsMusicCardOpen(!isMusicCardOpen);
                        setMusicCardEverOpened(true);
                      }}
                      aria-label="音乐播放器"
                      aria-expanded={isMusicCardOpen}
                      className={`p-2 rounded-full transition-colors ease-apple duration-300 ${
                        isMusicCardOpen
                          ? 'bg-keqing-purple text-white'
                          : 'bg-keqing-purple/10 hover:bg-keqing-purple/20 text-keqing-purple dark:bg-white/10 dark:hover:bg-white/20 dark:text-white'
                      }`}
                    >
                      {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
                    </button>
                  </div>
                )}

                {/* 移动端菜单按钮 */}
                <button
                  className="md:hidden p-2 relative w-9 h-9 flex items-center justify-center text-gray-800 dark:text-gray-200"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                  aria-label={isMobileMenuOpen ? '关闭菜单' : '打开菜单'}
                  aria-expanded={isMobileMenuOpen}
                >
                  <span
                    className={`absolute inset-0 flex items-center justify-center transition-all ease-apple duration-200 ${
                      isMobileMenuOpen
                        ? 'opacity-0 rotate-90 scale-50'
                        : 'opacity-100 rotate-0 scale-100'
                    }`}
                  >
                    <Menu size={24} />
                  </span>
                  <span
                    className={`absolute inset-0 flex items-center justify-center transition-all ease-apple duration-200 ${
                      isMobileMenuOpen
                        ? 'opacity-100 rotate-0 scale-100'
                        : 'opacity-0 -rotate-90 scale-50'
                    }`}
                  >
                    <X size={24} />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </LiquidGlass>

        {/* 音乐播放器弹出卡片：关闭时 inert，内部控件不可被 Tab 聚焦 */}
        {currentTrack && (
          <div
            ref={musicPopupRef}
            inert={!isMusicCardOpen}
            className={`absolute right-3 md:right-6 top-full mt-2 z-50 origin-top-right transition-all duration-200 ease-apple ${
              isMusicCardOpen
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 scale-95 -translate-y-1 pointer-events-none'
            }`}
          >
            <MusicPlayerCard compact deferCover={!musicCardEverOpened} />
          </div>
        )}
      </nav>

      {/* Mobile Menu：关闭时 inert，内部链接不可被 Tab 聚焦 */}
      <div
        inert={!isMobileMenuOpen}
        className={`md:hidden fixed top-[72px] left-3 right-3 z-40 transition-all duration-200 ease-apple origin-top ${
          isMobileMenuOpen
            ? 'opacity-100 pointer-events-auto'
            : 'invisible opacity-0 scale-95 -translate-y-2 pointer-events-none'
        }`}
        aria-hidden={!isMobileMenuOpen}
      >
        <LiquidGlass className="w-full" cornerRadius={16}>
          <div className="px-4 py-4 space-y-3">
            {rightNavLinks.map(({ id, label, to }, i) => (
              <Link
                key={id}
                to={to}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`block w-full text-left py-2 px-4 rounded-lg transition-all ease-apple duration-200 transform text-gray-800 dark:text-gray-200 ${
                  isMobileMenuOpen
                    ? 'opacity-100 translate-x-0'
                    : 'opacity-0 -translate-x-2'
                }`}
                style={{ transitionDelay: `${i * 25}ms` }}
              >
                {label}
              </Link>
            ))}

            {navLinks.map(({ id, label, to }, i) => {
              // home 走 scrollToSection，原因同桌面端导航
              const isRoute = to && !to.startsWith('/#') && id !== 'home';
              const baseClass = `block w-full text-left py-2 px-4 rounded-lg transition-all ease-apple duration-200 transform text-gray-800 dark:text-gray-200 ${
                isMobileMenuOpen
                  ? 'opacity-100 translate-x-0'
                  : 'opacity-0 -translate-x-2'
              }`;

              return isRoute ? (
                <Link
                  key={id}
                  to={to}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={baseClass}
                  style={{ transitionDelay: `${(rightNavLinks.length + i) * 25}ms` }}
                >
                  {label}
                </Link>
              ) : (
                <button
                  key={id}
                  onClick={() => scrollToSection(id)}
                  className={baseClass}
                  style={{ transitionDelay: `${(rightNavLinks.length + i) * 25}ms` }}
                >
                  {label}
                </button>
              );
            })}

            {externalLinks.length > 0 && (
              <div className="pt-3 mt-2 border-t border-gray-300/30 dark:border-gray-700/30 space-y-2">
                {externalLinks.map(({ label, href, icon: Icon }, i) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-center w-full py-2 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 transition-all ease-apple duration-200 transform ${
                      isMobileMenuOpen
                        ? 'opacity-100 translate-x-0'
                        : 'opacity-0 -translate-x-2'
                    }`}
                    style={{ transitionDelay: `${(rightNavLinks.length + navLinks.length + i) * 25}ms` }}
                  >
                    {Icon && <Icon size={22} />}
                    <span className="sr-only">{label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </LiquidGlass>
      </div>
    </header>
  );
}
