// 영역보다 긴 문구만 흐르게 표시하고 초점·동작 줄이기 설정에서는 직접 읽을 수 있게 합니다.
import { useLayoutEffect, useRef, useState, type CSSProperties, type FC, type ReactNode } from 'react';

interface OverflowMarqueeProps {
  children: ReactNode;
  className?: string;
  label?: string;
  paused?: boolean;
  speed?: number;
}

const OverflowMarquee: FC<OverflowMarqueeProps> = ({ children, className = '', label, paused = false, speed = 28 }) => {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState(0);

  useLayoutEffect(() => {
    const outer = viewport.current;
    const inner = content.current;
    if (!outer || !inner) return;
    const measure = () => {
      const width = inner.getBoundingClientRect().width;
      setDistance(width > outer.clientWidth + 1 ? Math.ceil(width) + 32 : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [children]);

  const style = {
    '--marquee-distance': `${distance}px`,
    '--marquee-duration': `${Math.max(12, distance / speed)}s`,
  } as CSSProperties;

  return (
    <div ref={viewport} className={`overflow-marquee ${className}`} data-moving={distance > 0} data-paused={paused}
      style={style} tabIndex={distance > 0 ? 0 : undefined} role={label ? 'group' : undefined} aria-label={label}>
      <div className="overflow-marquee-track">
        <span className="overflow-marquee-copy"><span ref={content} className="inline-block whitespace-nowrap">{children}</span></span>
        {distance > 0 && <span className="overflow-marquee-copy overflow-marquee-duplicate" aria-hidden="true">{children}</span>}
      </div>
    </div>
  );
};

export default OverflowMarquee;
