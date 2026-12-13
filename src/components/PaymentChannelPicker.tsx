// 결제창을 띄울 결제대행사(PG)를 고르는 선택 버튼. 채널이 하나뿐이면 표시하지 않는다.
import React from 'react';
import { PAYMENT_CHANNELS, type PaymentChannelId } from '../utils/portonePay';

type PaymentChannelPickerProps = {
  value: PaymentChannelId;
  onChange: (value: PaymentChannelId) => void;
  disabled?: boolean;
};

export const PaymentChannelPicker: React.FC<PaymentChannelPickerProps> = ({ value, onChange, disabled = false }) => {
  if (PAYMENT_CHANNELS.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="결제대행사 선택" className="mb-3 grid grid-cols-2 gap-2">
      {PAYMENT_CHANNELS.map((channel) => {
        const selected = channel.id === value;
        return (
          <button
            key={channel.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(channel.id)}
            className={`rounded-xl border px-3 py-2 text-left transition-colors disabled:opacity-60 ${selected
              ? 'border-amber-300 bg-amber-300/15 text-white'
              : 'border-white/15 bg-slate-900/80 text-white/70'}`}
          >
            <span className="block text-[11px] text-white/50">카드 결제</span>
            <span className="block text-sm font-bold">{channel.name}</span>
          </button>
        );
      })}
    </div>
  );
};

export default PaymentChannelPicker;
