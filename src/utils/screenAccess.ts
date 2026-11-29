// 화면별 접근 권한을 한곳에서 관리한다.
// 서버 API가 역할을 최종 검사하지만, 주소만 알고 들어온 사용자에게 관리자·판매자 화면 자체를 보여주지 않도록
// 화면을 그리기 전에 이 표로 먼저 막는다. 새 화면을 추가하면 이 표에도 반드시 권한을 적어야 한다(타입으로 강제).
import type { ScreenType } from '../shared-types';

export type ScreenAccess =
  | 'public'            // 누구나
  | 'member'            // 로그인한 모든 회원
  | 'customer'          // 일반 회원(구매자)
  | 'business'          // 판매자 (심사 중 포함)
  | 'businessApproved'  // 심사 승인된 판매자
  | 'admin';            // 관리자

export const SCREEN_ACCESS: Record<ScreenType, ScreenAccess> = {
  main: 'public', list: 'public', detail: 'public', login: 'public', terms: 'public', privacy: 'public',
  experience: 'public', support: 'public', community: 'public', communityDetail: 'public', notice: 'public', events: 'public',
  // 결제 복귀·개봉 화면은 자체적으로 로그인과 결제 주인을 확인하며 복구 흐름을 진행한다.
  paymentReturn: 'public', reveal: 'public', settings: 'public',
  kakaoCallback: 'public', naverCallback: 'public', googleCallback: 'public',

  selection: 'member', pointCharge: 'member', wishlist: 'member', prizeSelection: 'member',
  winning: 'member', purchase: 'member', profile: 'member', profileEdit: 'member', communityWrite: 'member',

  businessPending: 'business',
  businessDashboard: 'businessApproved', businessProfile: 'businessApproved', businessProducts: 'businessApproved',
  businessProductEdit: 'businessApproved', businessRegister: 'businessApproved', businessShipping: 'businessApproved',
  businessInquiries: 'businessApproved',

  adminDashboard: 'admin', adminNoticeManagement: 'admin', adminEventManagement: 'admin', adminInquiryManagement: 'admin',
  adminMainBannerManagement: 'admin', adminUserManagement: 'admin', adminPromotionManagement: 'admin', adminStatistics: 'admin',
  adminRefunds: 'admin', adminSettlements: 'admin', adminSignupFunnel: 'admin',
};

export type AccessUser = { type: 'social' | 'customer' | 'business' | 'admin'; isActive?: boolean; businessStatus?: string | null } | null;

/** ok: 보여줌 / checking: 로그인 정보를 불러오는 중 / login: 로그인 필요 / forbidden: 권한 없음 */
export type AccessDecision = 'ok' | 'checking' | 'login' | 'forbidden';

export function decideAccess(screen: ScreenType, user: AccessUser, hasToken: boolean): AccessDecision {
  const access = SCREEN_ACCESS[screen] ?? 'admin'; // 표에 없는 화면은 가장 엄격하게 막는다
  if (access === 'public') return 'ok';
  if (!user) return hasToken ? 'checking' : 'login';
  const isBusiness = user.type === 'business';
  const approved = isBusiness && (user.businessStatus === 'APPROVED' || (user.businessStatus == null && user.isActive === true));
  switch (access) {
    case 'member': return 'ok';
    case 'customer': return user.type === 'social' || user.type === 'customer' ? 'ok' : 'forbidden';
    case 'business': return isBusiness ? 'ok' : 'forbidden';
    case 'businessApproved': return approved ? 'ok' : 'forbidden';
    case 'admin': return user.type === 'admin' ? 'ok' : 'forbidden';
  }
}

/** 권한이 없는 화면에 들어왔을 때 보낼 역할별 첫 화면 */
export function homeScreenFor(user: AccessUser): ScreenType {
  if (!user) return 'login';
  if (user.type === 'admin') return 'adminDashboard';
  if (user.type === 'business') return user.businessStatus === 'APPROVED' || (user.businessStatus == null && user.isActive) ? 'businessDashboard' : 'businessPending';
  return 'main';
}
