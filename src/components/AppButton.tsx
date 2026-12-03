// 주요·보조 동작의 크기와 눌림·비활성 상태를 공통 규격으로 표시한다.
import type { ButtonHTMLAttributes, FC } from 'react';

type AppButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet';
};

const AppButton: FC<AppButtonProps> = ({ variant = 'primary', type = 'button', className = '', ...props }) => (
  <button {...props} type={type} className={`app-button app-button--${variant} ${className}`} />
);

export default AppButton;
