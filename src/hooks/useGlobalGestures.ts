import { useEffect } from 'react';
import type { ScreenType } from '../shared-types';

/**
 * Global gesture handling for PWA mode.
 * - 오른쪽 스와이프(좌측 가장자리에서 시작) → 뒤로가기
 * - Pull-to-Refresh는 PullToRefresh 컴포넌트가 담당
 */

// 화면별 뒤로가기 목적지 (없으면 스와이프 백 미동작)
const BACK_TARGETS: Partial<Record<ScreenType, ScreenType>> = {
  // 고객 화면
  list: 'main',
  detail: 'list',
  selection: 'detail',
  community: 'main',
  communityWrite: 'community',
  communityDetail: 'community',
  profile: 'main',
  profileEdit: 'profile',
  purchase: 'main',
  winning: 'main',
  wishlist: 'main',
  settings: 'main',
  support: 'main',
  notice: 'main',
  events: 'main',
  pointCharge: 'main',
  // 사업자 화면
  businessProfile: 'businessDashboard',
  businessProducts: 'businessDashboard',
  businessProductEdit: 'businessProducts',
  businessRegister: 'businessDashboard',
  businessShipping: 'businessDashboard',
  businessInquiries: 'businessDashboard',
  // 관리자 화면
  adminNoticeManagement: 'adminDashboard',
  adminEventManagement: 'adminDashboard',
  adminInquiryManagement: 'adminDashboard',
  adminMainBannerManagement: 'adminDashboard',
  adminUserManagement: 'adminDashboard',
  adminPromotionManagement: 'adminDashboard',
  adminStatistics: 'adminDashboard',
};

export const useGlobalGestures = (
  screen: ScreenType,
  setScreen: (s: ScreenType) => void,
  returnToScreen: ScreenType | null,
) => {
  useEffect(() => {
    let start: { x: number; y: number; id: number } | null = null;

    const handleBack = () => {
      if (screen === 'login') {
        setScreen(returnToScreen || 'main');
        return;
      }
      // reveal(뽑기 연출) 등 매핑에 없는 화면은 스와이프 백 미동작
      const target = BACK_TARGETS[screen];
      if (target) {
        setScreen(target);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      start = null;
      if (e.defaultPrevented || e.touches.length !== 1 || screen === 'reveal') return;
      // 쿠폰·슬라이더·입력창에서 시작한 손동작은 전역 뒤로가기가 가져가지 않는다.
      if (e.target instanceof Element && e.target.closest('[data-gesture-owner], input, textarea, select, [contenteditable="true"], [role="slider"]')) return;
      const touch = e.touches[0];
      start = { x: touch.clientX, y: touch.clientY, id: touch.identifier };
    };
    const onTouchEnd = (e: TouchEvent) => {
      const origin = start;
      start = null;
      if (!origin || e.defaultPrevented || e.touches.length) return;
      const touch = Array.from(e.changedTouches).find(t => t.identifier === origin.id);
      if (!touch) return;
      const diffX = touch.clientX - origin.x;
      const diffY = Math.abs(touch.clientY - origin.y);

      // 왼쪽 가장자리(50px)에서 시작해 오른쪽으로 70px 이상, 수직 움직임은 50px 이하일 때 뒤로가기
      if (origin.x < 50 && diffX > 70 && diffY < 50) {
        handleBack();
      }
    };
    const onTouchCancel = () => { start = null; };

    const attach = () => {
      window.addEventListener('touchstart', onTouchStart, { passive: true });
      window.addEventListener('touchend', onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    };
    const detach = () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
    };

    attach();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        detach();
        attach();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      detach();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [screen, returnToScreen, setScreen]);
};
