// 메인 화면의 브랜드와 주요 동작을 화면 높이에 맞춰 균형 있게 배치한다.
import { useState, useEffect, type FC } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { motion, AnimatePresence } from './motion';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { Ticket, ChevronRight } from './icons';
import { SidebarServiceInfo } from './PolicyContent';
import AppButton from './AppButton';
import { trackFunnelEvent } from '../utils/funnelAnalytics';
import type { Banner } from '../shared-types';

type MainScreenProps = {
  onStart: () => void;
  onExperience: () => void;
  banners: Banner[];
};

const MainScreen: FC<MainScreenProps> = ({ onStart, onExperience, banners }) => {
  const activeBanners = banners.filter(banner => banner.isActive).sort((a, b) => a.order - b.order);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useReducedMotion() ?? false;
  const bannerIndex = currentIndex % Math.max(activeBanners.length, 1);
  useEffect(() => { trackFunnelEvent('LANDING_VIEW'); }, []);

  useEffect(() => {
    if (activeBanners.length <= 1 || paused || reducedMotion) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) setCurrentIndex(previous => (previous + 1) % activeBanners.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [activeBanners.length, paused, reducedMotion]);

  const currentBanner = activeBanners[bannerIndex] || {
    title: '오시쿠지',
    subtitle: '推しクジ',
    imageUrl: 'https://images.unsplash.com/photo-1761129386720-82a53e04d9b7?w=1920',
  };

  return (
    <section aria-label="오시쿠지 시작" className="home-screen aurora-bg">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.div key={currentBanner.imageUrl} initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.5 }} className="absolute inset-0 mix-blend-screen">
            <ImageWithFallback src={currentBanner.imageUrl} alt="" className="h-full w-full object-cover opacity-50" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1d4391] via-[#1d4391]/30 to-transparent" />
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="home-stage">
        <div className="home-content">
          <motion.div initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="home-brand glass-panel">
            <p className="home-brand-subtitle">{currentBanner.subtitle}</p>
            <h1>{currentBanner.title}</h1>
            <div aria-hidden="true" className="home-brand-line" />
          </motion.div>

          <div className="home-actions">
            <AppButton onClick={onExperience} className="home-start">
              <Ticket aria-hidden="true" className="h-6 w-6 text-cyan-300" />
              <span>무료 쿠지 체험</span>
              <ChevronRight aria-hidden="true" className="h-5 w-5 text-blue-200" />
            </AppButton>
          </div>
          <p className="home-description">회원가입 없이, 마음껏 뜯어보세요.<small>가상 구매부터 개봉까지 · 결제·포인트 차감 없음</small></p>
          <AppButton variant="secondary" onClick={onStart} className="w-full">기존 상품 둘러보기</AppButton>
          <a href="/brochure.html" className="home-partner-link">판매자 입점 안내</a>

          {activeBanners.length > 1 && <div className="home-banner-controls" aria-label="메인 배너 선택">
            {activeBanners.map((banner, index) => <button key={banner.id} type="button" className="home-banner-dot" aria-label={`${index + 1}번째 배너 보기`} aria-current={index === bannerIndex ? 'true' : undefined} onClick={() => { setCurrentIndex(index); setPaused(true); }}><span aria-hidden="true" /></button>)}
            {!reducedMotion && <AppButton variant="quiet" className="app-icon-button" aria-label={paused ? '배너 자동 넘김 재생' : '배너 자동 넘김 일시정지'} onClick={() => setPaused(value => !value)}>{paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}</AppButton>}
          </div>}
        </div>
      </div>
      <footer className="home-footer"><SidebarServiceInfo /></footer>
    </section>
  );
};

export default MainScreen;
