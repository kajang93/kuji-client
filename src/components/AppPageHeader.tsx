// 목록·체험·설정 화면에 같은 뒤로가기 위치와 제목 정렬을 제공한다.
import type { FC } from 'react';
import { ChevronLeft } from 'lucide-react';
import AppButton from './AppButton';

type AppPageHeaderProps = { title: string; onBack: () => void; backLabel?: string };

const AppPageHeader: FC<AppPageHeaderProps> = ({ title, onBack, backLabel = '뒤로가기' }) => (
  <header className="app-page-header">
    <AppButton variant="quiet" className="app-icon-button" onClick={onBack} aria-label={backLabel}>
      <ChevronLeft aria-hidden="true" className="h-6 w-6" />
    </AppButton>
    <h1>{title}</h1>
    <span aria-hidden="true" />
  </header>
);

export default AppPageHeader;
