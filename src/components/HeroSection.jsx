import CountdownTimer from './CountdownTimer';
import Starfield from './Starfield';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import Glass from './Glass';
import LiquidGlass from './LiquidGlass';
import { themeConfig } from '../config/theme.config';

const swiperConfig = themeConfig.effects.swiper;

// 「减少动态效果」时关闭轮播自动播放
const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function HeroSection({
  titleImage,
  description,
  primaryButton,
  secondaryButton,
  slides = [],
}) {
  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="home" className="min-h-screen relative overflow-hidden flex items-center">
      {/* 流动星云星空背景 */}
      <Starfield />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-20 pt-24 min-w-0">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-10 items-center lg:items-start min-w-0 transition-all duration-300 ease-apple">
          {/* 左侧文字 */}
          <div className="text-center lg:text-left min-w-0">
            <h1 className="mb-4 lg:mt-[5px]">
              {titleImage && (
                <img
                  src={titleImage.src}
                  alt={titleImage.alt}
                  className="w-full max-w-lg mx-auto lg:mx-0 h-auto transition-all duration-300 ease-apple"
                  width={1600}
                  height={759}
                  loading="eager"
                  decoding="async"
                  fetchpriority="high"
                />
              )}
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-[var(--text-secondary)] mb-8 max-w-lg mx-auto lg:mx-0 break-words transition-all duration-300 ease-apple">
              {description}
            </p>
            <div className="flex flex-col [@media(min-width:375px)]:flex-row flex-wrap gap-3 [@media(min-width:375px)]:gap-4 justify-center lg:justify-start transition-all duration-300 ease-apple">
              <Glass className="inline-block w-full [@media(min-width:375px)]:w-auto" cornerRadius={999}>
                <button
                  onClick={() => scrollTo(primaryButton.targetId)}
                  className="w-full [@media(min-width:375px)]:w-auto px-8 py-3 rounded-full font-bold btn-glow transition-colors ease-apple duration-300"
                  style={{
                    backgroundColor: 'var(--home-hero-primary-button-bg)',
                    color: 'var(--home-hero-primary-button-text)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--home-hero-primary-button-hover-bg)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--home-hero-primary-button-bg)';
                  }}
                >
                  {primaryButton.text}
                </button>
              </Glass>
              <Glass className="inline-block w-full [@media(min-width:375px)]:w-auto" cornerRadius={999}>
                <button
                  onClick={() => scrollTo(secondaryButton.targetId)}
                  className="w-full [@media(min-width:375px)]:w-auto px-8 py-3 rounded-full font-bold btn-glow transition-colors ease-apple duration-300"
                  style={{
                    color: 'var(--home-hero-secondary-button-text)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'var(--home-hero-secondary-button-hover-text)';
                    e.currentTarget.style.backgroundColor = 'var(--home-hero-secondary-button-hover-bg)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'var(--home-hero-secondary-button-text)';
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  {secondaryButton.text}
                </button>
              </Glass>
            </div>
          </div>

          {/* 右侧轮播 */}
          <div className="relative w-full max-w-full min-w-0 aspect-[4/5] md:aspect-square transition-all duration-300 ease-apple">
            <LiquidGlass className="absolute inset-0 p-1 max-w-full max-h-full" cornerRadius={24}>
              <div className="w-full h-full rounded-[20px] overflow-hidden">
                <Swiper
                  modules={[Autoplay, Navigation]}
                  autoplay={
                    prefersReducedMotion
                      ? false
                      : { delay: swiperConfig.autoplayDelay, disableOnInteraction: false }
                  }
                  navigation
                  loop
                  className="w-full h-full max-w-full max-h-full"
                >
                  {slides.map(({ src, alt }, i) => {
                    // 优化后的轮播图（/images/opt/*-768.webp）自动生成 480w 备选
                    const optimized = src.endsWith('-768.webp');
                    return (
                      <SwiperSlide key={i}>
                        <img
                          src={src}
                          srcSet={optimized ? `${src.replace('-768.webp', '-480.webp')} 480w, ${src} 768w` : undefined}
                          sizes={optimized ? '(max-width: 1024px) 100vw, 40vw' : undefined}
                          alt={alt}
                          className="w-full h-full object-cover"
                          width={768}
                          height={768}
                          loading={i === 0 ? 'eager' : 'lazy'}
                          decoding="async"
                        />
                      </SwiperSlide>
                    );
                  })}
                </Swiper>
              </div>
            </LiquidGlass>
          </div>
        </div>

        {/* 倒计时 */}
        <div className="mt-16 md:mt-24">
          <CountdownTimer />
        </div>
      </div>
    </section>
  );
}
