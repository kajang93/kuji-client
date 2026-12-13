// 키오스크처럼 왼쪽 화살표를 밀면 겉장이 벗겨지고 안쪽 상명이 드러나는 쿠폰입니다.
import type { FC } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useTransform, type MotionValue } from 'framer-motion';

type KujiKioskTicketProps = {
  peel: MotionValue<number>;
  number: number;
  rank: string;
  name: string;
  last: boolean;
  opened: boolean;
  idle: boolean;
  reducedMotion: boolean;
};

const WINDOW_SHAPE = 'polygon(6% 0,94% 0,94% 8%,100% 17%,100% 83%,94% 92%,94% 100%,6% 100%,6% 92%,0 83%,0 17%,6% 8%)';

const KujiKioskTicket: FC<KujiKioskTicketProps> = ({ peel, number, rank, name, last, opened, idle, reducedMotion }) => {
  const coverClip = useTransform(peel, value => `inset(0 0 0 ${Math.min(100, value / 250 * 100)}%)`);
  const edgeLeft = useTransform(peel, [0, 250], ['0%', '100%']);
  const edgeOpacity = useTransform(peel, [0, 5, 237, 250], [0, 1, 1, 0]);
  const curlWidth = useTransform(peel, value => reducedMotion ? 2 : 5 + Math.sin(value / 250 * Math.PI) * 15);
  // 시작 손잡이를 화면 가장자리에서 떨어뜨려 iOS의 뒤로가기 영역과 겹치지 않게 한다.
  const handleLeft = useTransform(peel, [0, 250], ['16%', '94%']);
  const handleOpacity = useTransform(peel, [0, 200, 250], [1, 1, 0]);
  const serial = String(number).padStart(4, '0');

  return (
    <div aria-hidden="true" className="kuji-coupon pointer-events-none absolute inset-0 rounded-[7px] border border-amber-100/70 bg-[#df9c43] p-[9px] shadow-[0_18px_38px_-10px_#020d31,0_0_28px_-14px_#ffcd70]" data-opened={opened} data-idle={idle && !reducedMotion}>
      <div className="absolute inset-[4px] rounded-[3px] border border-[#fff5d9]/55" />
      <div className="relative h-full w-full bg-[#fff6da] p-[2px]" style={{ clipPath: WINDOW_SHAPE }}>
        <div className="relative h-full w-full overflow-hidden bg-[#101c36]" style={{ clipPath: WINDOW_SHAPE }}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#495031_0%,#18253c_62%,#111a2c_100%)]" />
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#f5e9cc 0.6px,transparent 0.8px)', backgroundSize: '4px 4px' }} />
          {opened && !reducedMotion && <div className="kuji-prize-aura"><div className="kuji-prize-ring" /><div className="kuji-prize-rays" /></div>}
          <div className="kuji-coupon-result absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span className="text-[9px] font-bold tracking-[0.3em] text-amber-100/60">OSHIKUJI</span>
            <div className="my-1 flex items-baseline justify-center gap-2 font-black text-[#fff3c4] [text-shadow:0_2px_0_#091325]">
              <span className={last ? 'kuji-rank-letter kuji-rank-last' : 'kuji-rank-letter'}>{last ? 'LAST' : rank}</span>
              <span className="kuji-rank-suffix leading-none">상</span>
            </div>
            <span className="kuji-coupon-name mt-2 line-clamp-2 max-w-[230px] text-[11px] font-semibold leading-4 text-amber-50">{name}</span>
          </div>

          {/* 겉면 인쇄는 고정하고 절취 경계만 손끝을 따라 움직인다. */}
          <motion.div className="absolute inset-0 bg-[#e6a34b]" style={{ clipPath: coverClip }}>
            <div className="absolute inset-0 bg-[linear-gradient(125deg,#f4c06c_0%,#e7a34b_50%,#cf7d30_100%)]" />
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg,transparent 0 4px,#fff4cf22 4px 5px)' }} />
            <div className="absolute inset-[9px] border border-[#fff3d3]/65" />
            <div className="kuji-coupon-print relative flex h-full flex-col items-center justify-center gap-2 px-8 text-[#263652]">
              <div className="kuji-coupon-logo flex h-11 w-11 rotate-45 items-center justify-center rounded-[3px] border-2 border-[#fff4d8] bg-[#173a70] shadow-sm">
                <span className="-rotate-45 text-center text-[12px] font-black leading-[13px] tracking-tight text-[#fff3c4]">오시<br />쿠지</span>
              </div>
              <span className="kuji-coupon-title mt-1 text-[13px] font-black tracking-[0.06em]">오늘, 나에게 온 한 장</span>
              <div className="kuji-coupon-barcode rounded-[2px] bg-[#fff7e3] px-2 py-1">
                <div className="h-[16px] w-[110px]" style={{ backgroundImage: 'repeating-linear-gradient(90deg,#23314a 0 2px,transparent 2px 4px,#23314a 4px 5px,transparent 5px 8px,#23314a 8px 12px,transparent 12px 14px,#23314a 14px 15px,transparent 15px 19px)' }} />
                <div className="mt-0.5 text-center font-mono text-[7px] tracking-[0.24em]">OSHIKUJI · {serial}</div>
              </div>
            </div>
          </motion.div>

          {/* 찢긴 종이의 얇은 뒷면과 그림자가 벗겨지는 경계를 만든다. */}
          <motion.div className="absolute inset-y-0 bg-gradient-to-r from-[#fff8e5] via-[#e8dcc0] to-[#5c361866] shadow-[4px_0_7px_#0005]" style={{ left: edgeLeft, width: curlWidth, opacity: edgeOpacity, clipPath: 'polygon(12% 0,100% 0,100% 100%,0 100%,15% 92%,0 84%,20% 76%,0 68%,15% 60%,0 52%,20% 44%,0 36%,15% 28%,0 20%,20% 12%)' }} />
          {opened && !reducedMotion && <motion.div key={number} className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#ffe5a6aa,transparent_68%)]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.8, 0] }} transition={{ duration: 0.9, times: [0, 0.25, 1] }} />}
        </div>
      </div>

      <motion.div className="kuji-pull-handle absolute top-1/2 z-10 flex items-center justify-center" style={{ left: handleLeft, opacity: handleOpacity }}>
        <span className="kuji-pull-ring" />
        <span className="kuji-pull-core"><ArrowRight className="kuji-pull-arrow" strokeWidth={3} /></span>
        <span className="kuji-pull-trail"><ArrowRight /><ArrowRight /><ArrowRight /></span>
      </motion.div>
    </div>
  );
};

export default KujiKioskTicket;
