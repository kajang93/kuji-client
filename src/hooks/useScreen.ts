import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ScreenType } from '../shared-types';

const SCREEN_PATHS: Record<ScreenType, string> = {
  main: '/',
  list: '/list',
  detail: '/detail',
  login: '/login',
  selection: '/selection',
  reveal: '/reveal',
  paymentReturn: '/payment/return',
  profile: '/profile',
  profileEdit: '/profile/edit',
  purchase: '/profile/purchase',
  winning: '/profile/winning',
  wishlist: '/wishlist',
  settings: '/settings',
  support: '/support',
  terms: '/terms',
  privacy: '/privacy',
  experience: '/experience',
  prizeSelection: '/prize-selection',
  businessDashboard: '/biz',
  businessProfile: '/biz/profile',
  businessProducts: '/biz/products',
  businessProductEdit: '/biz/products/edit',
  businessRegister: '/biz/register',
  businessShipping: '/biz/shipping',
  businessInquiries: '/biz/inquiries',
  businessPending: '/biz/pending',
  community: '/community',
  communityDetail: '/community/detail',
  communityWrite: '/community/write',
  notice: '/notice',
  events: '/events',
  adminDashboard: '/admin',
  adminNoticeManagement: '/admin/notice',
  adminEventManagement: '/admin/events',
  adminInquiryManagement: '/admin/inquiries',
  adminMainBannerManagement: '/admin/banners',
  adminUserManagement: '/admin/users',
  adminPromotionManagement: '/admin/promotions',
  adminStatistics: '/admin/statistics',
  adminRefunds: '/admin/refunds',
  adminSettlements: '/admin/settlements',
  adminSignupFunnel: '/admin/signup-funnel',
  pointCharge: '/point-charge',
  kakaoCallback: '/oauth/kakao',
  naverCallback: '/oauth/naver',
  googleCallback: '/oauth/google',
};

/** 화면 이름으로 주소를 얻는다 (권한 가드가 기록을 남기지 않고 이동할 때 사용). */
export const screenPath = (screen: ScreenType) => SCREEN_PATHS[screen] || '/';

const PATH_TO_SCREEN = Object.fromEntries(
  Object.entries(SCREEN_PATHS).map(([k, v]) => [v, k as ScreenType])
);
PATH_TO_SCREEN['/preview'] = 'experience';
PATH_TO_SCREEN['/auth/kakao/callback'] = 'kakaoCallback';
PATH_TO_SCREEN['/auth/naver/callback'] = 'naverCallback';
PATH_TO_SCREEN['/auth/google/callback'] = 'googleCallback';

export function useScreen(): [ScreenType, (newScreenOrUpdater: ScreenType | ((prev: ScreenType) => ScreenType)) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const isLegacyRefundPath = ['/refunds', '/profile/refunds'].includes(location.pathname.replace(/\/+$/, ''));

  useEffect(() => {
    if (isLegacyRefundPath) navigate(SCREEN_PATHS.support, { replace: true });
  }, [isLegacyRefundPath, navigate]);
  
  // URL에서 screen 타입 파싱. 매칭되지 않으면 'main'으로 기본값
  let currentScreen: ScreenType = isLegacyRefundPath ? 'support' : 'main';
  for (const [path, screenVal] of Object.entries(PATH_TO_SCREEN)) {
    if (location.pathname === path) {
      currentScreen = screenVal as ScreenType;
      break;
    }
  }

  const setScreen = (newScreenOrUpdater: ScreenType | ((prev: ScreenType) => ScreenType)) => {
    let targetScreen: ScreenType;
    if (typeof newScreenOrUpdater === 'function') {
      targetScreen = newScreenOrUpdater(currentScreen);
    } else {
      targetScreen = newScreenOrUpdater;
    }
    const path = SCREEN_PATHS[targetScreen] || '/';
    navigate(path);
  };
  
  return [currentScreen, setScreen];
}
