// 실물 티켓을 당겨 개봉하는 연출과 당첨 상품 확인을 제공한다.
import { useState, useEffect, useRef, useCallback, type FC, type CSSProperties } from 'react';
import { motion, animate, AnimatePresence, useMotionValue, useTransform, useReducedMotion, type PanInfo } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Hand, LoaderCircle, Package, RotateCcw, Sparkles, Ticket, Volume2, VolumeX } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import KujiKioskTicket from './KujiKioskTicket';
import '../styles/kujiReveal.css';
import { toast } from 'sonner';
import type { Prize } from '@/shared-types';
import { isLastPrize } from '../utils/kujiMappers';
import confetti from 'canvas-confetti';
import { playDrawHaptic, playRevealHaptic, playTearTick, stopDrawHaptics } from '../utils/drawHaptics';

type KujiRevealProps = {
  prizes: Prize[];
  onComplete: (destination?: "winning" | "detail") => void;
  experience?: boolean;
};

type RevealStage = 'ready' | 'tearing' | 'unsealed' | 'revealed';
type OpeningBeat = 'sealed' | 'dimming' | 'tension' | 'split' | 'burst';
const DRAG_THRESHOLD = 180;
const FULL_PEEL = 250;
const ownTicketTouch = (event: TouchEvent) => {
  if (event.cancelable && event.touches.length === 1) event.preventDefault();
};
const RANK_TONES: Record<string, { color: string; soft: string; particles: number }> = {
  LAST: { color: '#ffe3a3', soft: '#c9862c', particles: 40 },
  S: { color: '#f5cf83', soft: '#bc842e', particles: 32 },
  A: { color: '#f5cf83', soft: '#bc842e', particles: 28 },
  B: { color: '#9ac7ff', soft: '#477ace', particles: 20 },
  C: { color: '#fdba74', soft: '#ea580c', particles: 16 },
  D: { color: '#8fddca', soft: '#368d81', particles: 14 },
  E: { color: '#f1abc9', soft: '#ae5c80', particles: 12 },
};

const KujiReveal: FC<KujiRevealProps> = ({ prizes, onComplete, experience = false }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stage, setStage] = useState<RevealStage>('ready');
  const [openingBeat, setOpeningBeat] = useState<OpeningBeat>('sealed');
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const reducedMotion = useReducedMotion() ?? false;
  const x = useMotionValue(0);
  const progressScale = useTransform(x, [0, FULL_PEEL], [0, 1]);
  const ticketRef = useRef<HTMLDivElement | null>(null);
  const bindTicket = useCallback((ticket: HTMLDivElement | null) => {
    // 다음 장이 애니메이션 뒤에 붙어도 실제 DOM 교체 시점에 제스처 보호를 연결한다.
    ticketRef.current?.removeEventListener('touchstart', ownTicketTouch);
    ticketRef.current?.removeEventListener('touchmove', ownTicketTouch);
    ticketRef.current = ticket;
    ticket?.addEventListener('touchstart', ownTicketTouch, { passive: false });
    ticket?.addEventListener('touchmove', ownTicketTouch, { passive: false });
  }, []);
  const ticketWidthRef = useRef(320);
  const currentPrize = prizes[currentIndex];
  const isLastBonus = isLastPrize(currentPrize.rank);
  const hasLastBonus = prizes.some(prize => isLastPrize(prize.rank));
  const tone = RANK_TONES[isLastBonus ? 'LAST' : currentPrize.rank] || { color: '#aebdd7', soft: '#64748b', particles: 10 };

  const mountedRef = useRef(true);
  const stageRef = useRef<RevealStage>('ready');
  const currentIndexRef = useRef(0);
  const autoRef = useRef(false);
  const completedRef = useRef(false);
  const runRef = useRef(0);
  const timersRef = useRef(new Map<number, (active: boolean) => void>());
  const pullSegmentRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const celebrationRef = useRef<ReturnType<typeof confetti.create> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const lastTearSoundRef = useRef(0);
  const soundEnabledRef = useRef(true);
  const panStartRef = useRef(0);
  const panDirectionRef = useRef<'horizontal' | 'vertical' | null>(null);

  const isActive = (run: number) => mountedRef.current && !completedRef.current && runRef.current === run;

  const pause = (duration: number, run: number): Promise<boolean> => new Promise(resolve => {
    if (!isActive(run)) {
      resolve(false);
      return;
    }
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      resolve(isActive(run));
    }, duration);
    timersRef.current.set(timer, resolve);
  });

  const cancelRun = () => {
    runRef.current += 1;
    timersRef.current.forEach((resolve, timer) => {
      window.clearTimeout(timer);
      resolve(false);
    });
    timersRef.current.clear();
    x.stop();
    stopDrawHaptics();
    celebrationRef.current?.reset();
    audioSourcesRef.current.forEach(source => {
      try { source.stop(); } catch { /* 이미 끝난 소리는 다시 중지하지 않는다. */ }
    });
    audioSourcesRef.current.clear();
  };

  useEffect(() => {
    mountedRef.current = true;
    window.scrollTo(0, 0);
    return () => {
      mountedRef.current = false;
      cancelRun();
      const context = audioContextRef.current;
      audioContextRef.current = null;
      if (context && context.state !== 'closed') void context.close().catch(() => undefined);
    };
  }, [x]);

  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) return;
      cancelRun();
      autoRef.current = false;
      setIsAutoMode(false);
      if (stageRef.current !== 'revealed' && stageRef.current !== 'unsealed') resetTicket(currentIndexRef.current);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [x]);

  useEffect(() => {
    if (!reducedMotion) return;
    stopDrawHaptics();
    if (stageRef.current === 'tearing') {
      cancelRun();
      autoRef.current = false;
      setIsAutoMode(false);
      resetTicket(currentIndexRef.current);
    }
  }, [reducedMotion]);

  useEffect(() => {
    if (stage === 'revealed') headingRef.current?.focus({ preventScroll: true });
  }, [stage]);

  useEffect(() => {
    if (stage !== 'unsealed') return;
    if (reducedMotion || document.hidden || !canvasRef.current) return;
    const celebration = confetti.create(canvasRef.current, { resize: true, useWorker: false });
    celebrationRef.current = celebration;
    void celebration({
      particleCount: tone.particles + 28,
      spread: 115,
      startVelocity: 27,
      gravity: 0.85,
      ticks: 100,
      origin: { x: 0.5, y: 0.58 },
      colors: ['#ffcf55', '#b9ff72', '#7dd3fc', '#f9a8d4', '#ffffff'],
      scalar: 0.7,
      disableForReducedMotion: true,
    });
    return () => {
      celebration.reset();
      if (celebrationRef.current === celebration) celebrationRef.current = null;
    };
  }, [stage, currentIndex, reducedMotion, tone.color, tone.soft, tone.particles]);

  const preparePaperAudio = () => {
    if (!soundEnabledRef.current || document.hidden || reducedMotion) return;
    try {
      if (!audioContextRef.current) {
        const Context = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Context) return;
        audioContextRef.current = new Context();
      }
      const context = audioContextRef.current;
      if (context.state === 'suspended') void context.resume().catch(() => undefined);
      return context;
    } catch {
      return;
    }
  };

  const toggleSound = () => {
    soundEnabledRef.current = !soundEnabledRef.current;
    setSoundEnabled(soundEnabledRef.current);
    if (soundEnabledRef.current) preparePaperAudio();
    else {
      audioSourcesRef.current.forEach(source => { try { source.stop(); } catch { /* 이미 끝난 소리 */ } });
      audioSourcesRef.current.clear();
    }
  };

  const playTearSound = (snap = false) => {
    if (!soundEnabledRef.current || document.hidden || reducedMotion) return;
    const now = Date.now();
    if (!snap && now - lastTearSoundRef.current < 65) return;
    lastTearSoundRef.current = now;
    try {
      const context = preparePaperAudio();
      if (!context) return;
      const duration = snap ? 0.14 : 0.055;
      const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
      const noise = buffer.getChannelData(0);
      for (let i = 0; i < noise.length; i++) {
        const grain = 0.35 + 0.65 * Math.pow(Math.sin(i / context.sampleRate * (snap ? 120 : 190) * Math.PI), 2);
        noise[i] = (Math.random() * 2 - 1) * grain * Math.exp(-i / (noise.length * 0.42));
      }
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = snap ? 1900 : 2600;
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(snap ? 0.13 : 0.085, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      audioSourcesRef.current.add(source);
      source.onended = () => {
        audioSourcesRef.current.delete(source);
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      };
      source.start();
      source.stop(context.currentTime + duration);
    } catch {
      // 소리를 재생할 수 없는 환경에서도 개봉 동작은 계속한다.
    }
  };

  const resetTicket = (index: number) => {
    currentIndexRef.current = index;
    stageRef.current = 'ready';
    pullSegmentRef.current = 0;
    setCurrentIndex(index);
    setStage('ready');
    setOpeningBeat('sealed');
    setPullProgress(0);
    x.set(0);
    panDirectionRef.current = null;
  };

  const openTicket = async (run: number): Promise<boolean> => {
    if (!isActive(run) || document.hidden || stageRef.current !== 'ready') return false;
    stageRef.current = 'tearing';
    setStage('tearing');
    setPullProgress(100);
    setOpeningBeat('dimming');
    if (!reducedMotion) {
      playDrawHaptic('select');
      if (!await pause(90, run)) return false;
      setOpeningBeat('tension');
      playDrawHaptic('pull');
      const pullFrom = Math.max(x.get(), 0);
      // 직접 밀어서 온 위치를 되감지 않고, 버튼 개봉도 같은 절취 동작을 거친다.
      if (pullFrom < DRAG_THRESHOLD) {
        playTearSound();
        void animate(x, Math.max(pullFrom, 78), { duration: 0.3, ease: [0.2, 0.7, 0.4, 1] });
        if (!await pause(300, run)) return false;
      }
    }
    setOpeningBeat('split');
    playDrawHaptic('open');
    playTearSound(true);
    void animate(x, FULL_PEEL, { duration: reducedMotion ? 0.1 : 0.38, ease: [0.18, 0.6, 0.28, 1] });
    if (!await pause(reducedMotion ? 120 : 400, run)) return false;
    setOpeningBeat('burst');
    stageRef.current = 'unsealed';
    setStage('unsealed');
    const opened = prizes[currentIndexRef.current];
    playRevealHaptic(opened && isLastPrize(opened.rank) ? 'LAST' : opened?.rank ?? '');
    return true;
  };

  const showPrize = (index: number, run: number) => {
    if (!isActive(run) || stageRef.current !== 'unsealed') return;
    stageRef.current = 'revealed';
    setStage('revealed');
    toast.success((experience ? '체험 결과 · ' : '') + (isLastPrize(prizes[index].rank) ? '라스트상' : prizes[index].rank + '상') + ' · ' + prizes[index].name, { id: 'kuji-reveal', duration: 1800 });
  };

  const finish = (destination: 'winning' | 'detail') => {
    if (completedRef.current) return;
    completedRef.current = true;
    cancelRun();
    onComplete(destination);
  };

  const handleDragStart = () => {
    if (stageRef.current !== 'ready' || autoRef.current) return;
    x.stop();
    panStartRef.current = x.get();
    ticketWidthRef.current = ticketRef.current?.getBoundingClientRect().width || 320;
    panDirectionRef.current = null;
    pullSegmentRef.current = 0;
    preparePaperAudio();
    playDrawHaptic('select');
  };

  const handleDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (stageRef.current !== 'ready' || autoRef.current) return;
    if (!panDirectionRef.current) {
      panDirectionRef.current = Math.abs(info.offset.x) >= Math.abs(info.offset.y) ? 'horizontal' : 'vertical';
    }
    if (panDirectionRef.current !== 'horizontal') return;
    const distance = Math.max(info.offset.x, 0);
    // 화면 폭에 맞춰 손끝과 절취 경계를 일치시킨다. 세로 스크롤은 개봉으로 취급하지 않는다.
    x.set(Math.min(panStartRef.current + distance / ticketWidthRef.current * FULL_PEEL, FULL_PEEL));
    const progress = Math.min(Math.max(x.get(), 0) / FULL_PEEL, 1);
    setPullProgress(Math.round(Math.min(x.get() / DRAG_THRESHOLD, 1) * 100));
    // 절취선 구멍 16개를 하나씩 뜯는 느낌: 처음엔 약하게, 끝으로 갈수록 강하게
    const segment = Math.floor(progress * 16);
    if (segment > pullSegmentRef.current) {
      pullSegmentRef.current = segment;
      playTearTick(progress < 0.4 ? 1 : progress < 0.8 ? 2 : 3);
      playTearSound();
    }
  };

  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent) => {
    if (stageRef.current !== 'ready' || autoRef.current) return;
    const distance = Math.max(x.get(), 0);
    if (event.type !== 'pointercancel' && event.type !== 'touchcancel' && panDirectionRef.current === 'horizontal' && distance >= DRAG_THRESHOLD) {
      void openTicket(runRef.current);
    } else {
      stopDrawHaptics();
      setPullProgress(0);
      pullSegmentRef.current = 0;
      void animate(x, 0, reducedMotion ? { duration: 0.1 } : { type: 'spring', stiffness: 300, damping: 24 });
    }
  };

  const handleManualOpen = () => {
    if (autoRef.current || stageRef.current !== 'ready') return;
    preparePaperAudio();
    void openTicket(runRef.current);
  };

  const handleNext = () => {
    if (autoRef.current || stageRef.current !== 'revealed') return;
    if (currentIndexRef.current < prizes.length - 1) {
      cancelRun();
      resetTicket(currentIndexRef.current + 1);
      playDrawHaptic('select');
    } else {
      finish('detail');
    }
  };

  const handleStopAutoOpen = () => {
    if (!autoRef.current) return;
    autoRef.current = false;
    setIsAutoMode(false);
    cancelRun();
    if (stageRef.current !== 'revealed' && stageRef.current !== 'unsealed') resetTicket(currentIndexRef.current);
  };

  const handleAutoOpen = async () => {
    if (document.hidden || autoRef.current || stageRef.current !== 'ready' || completedRef.current) return;
    preparePaperAudio();
    autoRef.current = true;
    setIsAutoMode(true);
    playDrawHaptic('select');
    const run = ++runRef.current;
    const startIndex = currentIndexRef.current;
    for (let index = startIndex; index < prizes.length; index++) {
      if (!isActive(run)) return;
      if (index > startIndex) {
        resetTicket(index);
        if (!await pause(reducedMotion ? 160 : 280, run)) return;
      }
      if (!await openTicket(run)) return;
      if (!await pause(650, run)) return;
      showPrize(index, run);
      if (!await pause(1050, run)) return;
    }
    if (!isActive(run)) return;
    autoRef.current = false;
    setIsAutoMode(false);
    finish('winning');
  };

  return (
    <section aria-label={experience ? '무료 쿠지 개봉 체험' : '쿠지 개봉'} data-gesture-owner="kuji" className="kuji-reveal isolate bg-[#173a86] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,#3b6fe0_0%,transparent_65%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.035]" style={{ backgroundImage: 'repeating-linear-gradient(0deg,transparent,transparent 2px,#fff 3px,transparent 4px)', backgroundSize: '100% 4px' }} />
      {!reducedMotion && <div aria-hidden="true" className="kuji-sparkle-field">
        {Array.from({ length: 18 }, (_, index) => <span key={index} style={{ left: `${(index * 37 + 9) % 100}%`, top: `${(index * 23 + 7) % 100}%`, '--delay': `${-index * 0.43}s`, '--duration': `${4 + index % 4}s` } as CSSProperties}>{index % 3 === 0 ? '✦' : '·'}</span>)}
      </div>}
      <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-[#02040b]" initial={false} animate={{ opacity: stage === 'tearing' && !reducedMotion ? 0.3 : 0 }} transition={{ duration: 0.18 }} />
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 h-full w-full" />

      <div className="kuji-reveal-shell relative mx-auto flex w-full max-w-lg flex-col">
        {experience && <p className="kuji-experience-note rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-center text-xs text-cyan-100">무료 가상 구매 체험 · 실제 상품·결제 없음</p>}
        <header className="kuji-reveal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/15 bg-amber-200/[0.06]">
              <Ticket className="h-[18px] w-[18px] -rotate-12 text-amber-200" />
            </div>
            <div>
              <p className="whitespace-nowrap text-[10px] font-semibold tracking-[0.2em] text-amber-100/75">OSHIKUJI</p>
              <p className="mt-0.5 whitespace-nowrap text-[10px] text-slate-400">오시쿠지 · 행운을 여는 순간</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={toggleSound} aria-label={soundEnabled ? '종이 소리 끄기' : '종이 소리 켜기'} aria-pressed={soundEnabled} className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/10 text-slate-400 hover:text-amber-100">{soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
          <div className="rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-1.5 text-xs tabular-nums text-slate-400">
            <span className="font-semibold text-white">{currentIndex + 1}</span><span className="mx-1.5 text-slate-600">/</span>{prizes.length}
          </div>
          </div>
        </header>

        {hasLastBonus && (
          <div role="status" className="kuji-last-notice rounded-2xl border border-amber-200/25 bg-amber-200/[0.07] px-4 py-3 text-center text-sm text-amber-100">
            마지막 일반 쿠지를 뽑았어요. 라스트상 1개도 함께 개봉해요.
          </div>
        )}

        <main className="kuji-reveal-main relative z-20">
          <AnimatePresence mode="wait" initial={false}>
            {stage !== 'revealed' ? (
              <motion.div className="kuji-ticket-scene" key={'ticket-' + currentIndex} initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0.12 : 0.22 }}>
                <motion.div className="kuji-reveal-intro text-center" animate={{ opacity: stage === 'tearing' && !reducedMotion ? 0.5 : 1 }} transition={{ duration: 0.18 }}>
                  <p className="mb-3 text-[10px] font-semibold tracking-[0.24em] text-amber-200/70">OPEN YOUR TICKET</p>
                  <h1 className="break-keep text-[25px] font-bold leading-[1.4] tracking-tight">{stage === 'unsealed' ? <>내가 고른 한 장의 <span className="text-amber-100">행운.</span></> : <>화살표를 잡고<br />{' '}<span className="text-amber-100">오른쪽으로 쭉—</span></>}</h1>
                  <p className="mt-3 text-[13px] text-blue-100/70">{stage === 'unsealed' ? '쿠폰 안에 적힌 상을 확인해 보세요.' : '겉장을 밀어 안쪽에 적힌 상을 확인하세요.'}</p>
                </motion.div>

                <div className="kuji-ticket-area">
                  <div className="kuji-ticket-slot">
                  <motion.div
                    ref={bindTicket}
                    role="button"
                    tabIndex={stage === 'ready' && !isAutoMode ? 0 : -1}
                    aria-label="왼쪽 화살표를 잡고 오른쪽으로 밀어 쿠지 개봉. 엔터 키로도 개봉할 수 있습니다."
                    aria-disabled={stage !== 'ready' || isAutoMode}
                    onPointerDown={preparePaperAudio}
                    onPanStart={handleDragStart}
                    onPan={handleDrag}
                    onPanEnd={handleDragEnd}
                    onContextMenu={event => event.preventDefault()}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleManualOpen();
                      }
                    }}
                    className="kuji-ticket-touch cursor-grab select-none rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-8 focus-visible:ring-offset-slate-950 active:cursor-grabbing"
                    data-gesture-owner="kuji-ticket"
                    style={{ touchAction: 'none', WebkitUserSelect: 'none' }}
                  >
                    <KujiKioskTicket peel={x} number={currentIndex + 1} rank={currentPrize.rank} name={currentPrize.name} last={isLastBonus} opened={stage === 'unsealed'} idle={stage === 'ready' && pullProgress === 0 && !isAutoMode} reducedMotion={reducedMotion} />
                  </motion.div>

                  </div>
                  <div className="kuji-peel-help mx-auto w-full max-w-[280px]">
                    <div aria-hidden="true" className="h-[3px] overflow-hidden rounded-full bg-white/[0.07]">
                      <motion.div className="h-full origin-left rounded-full bg-gradient-to-r from-amber-400/60 to-amber-100" style={{ scaleX: progressScale }} />
                    </div>
                    <div className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-400">
                      <Hand aria-hidden="true" className="h-3.5 w-3.5 text-amber-100/70" />
                      <span>{stage === 'unsealed' ? '내 손으로 연 오늘의 쿠지' : stage === 'tearing' ? openingBeat === 'dimming' ? '고른 쿠폰을 열고 있어요' : openingBeat === 'tension' ? '절취선을 따라 겉장을 밀고 있어요' : openingBeat === 'split' ? '안쪽의 상이 드러나고 있어요' : '이제, 당신의 행운을 만나요' : pullProgress >= 100 ? '지금 손을 놓으면 열려요' : pullProgress > 0 ? '오른쪽으로 조금만 더 밀어보세요' : '왼쪽 화살표를 오른쪽 끝으로 밀어주세요'}</span>
                      {stage === 'ready' && <motion.span aria-hidden="true" animate={reducedMotion ? {} : { x: [0, 4, 0] }} transition={{ duration: 1.5, repeat: Infinity }}><ArrowRight className="h-3.5 w-3.5 text-amber-100/70" /></motion.span>}
                    </div>
                  </div>
                  {stage === 'unsealed' && <p role="status" className="sr-only">{isLastBonus ? '라스트상' : `${currentPrize.rank}상`} · {currentPrize.name}</p>}
                </div>
              </motion.div>
            ) : (
              <motion.div className="kuji-result-scene" key={'result-' + currentIndex} initial={{ opacity: 0, y: reducedMotion ? 0 : 18, scale: reducedMotion ? 1 : 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: reducedMotion ? 0.12 : 0.35 }} onAnimationComplete={() => headingRef.current?.focus({ preventScroll: true })}>
                <div className="kuji-result-intro text-center">
                  <div className="mx-auto mb-2 flex items-center justify-center gap-1.5 text-[10px] font-medium tracking-[0.22em]" style={{ color: tone.color }}><Sparkles aria-hidden="true" className="h-3 w-3" />YOUR LUCKY MOMENT</div>
                  <p className="text-sm text-slate-400">{isLastBonus ? '마지막 한 장의 주인공에게 드리는 보너스예요.' : '기다리던 행운이 도착했어요.'}</p>
                </div>
                <div className="kuji-result-card relative overflow-hidden rounded-[26px] border bg-gradient-to-b from-slate-800/80 to-slate-900/95 p-3.5 shadow-2xl" style={{ borderColor: tone.color + '40', boxShadow: '0 0 70px -25px ' + tone.soft + '65' }}>
                  <div aria-hidden="true" className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full opacity-15 blur-3xl" style={{ backgroundColor: tone.color }} />
                  <div className="kuji-result-image relative flex items-center justify-center overflow-hidden rounded-[17px] bg-[#f3f3f1]">
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#fff_20%,#e7e8e6_100%)]" />
                    <ImageWithFallback src={currentPrize.image} alt={currentPrize.name} className="relative h-full w-full object-contain p-5" />
                    <div className="absolute left-3 top-3 rounded-full border border-white/70 bg-slate-950/90 px-3 py-1.5 text-[11px] font-bold shadow-lg" style={{ color: tone.color }}>{isLastBonus ? '라스트상 보너스' : `${currentPrize.rank}상`}</div>
                  </div>
                  <div className="kuji-result-details relative px-2 pb-3 pt-5 text-center">
                    <p className="mb-1 text-[10px] font-medium tracking-[0.18em]" style={{ color: tone.color }}>{isLastBonus ? '라스트상 추가 지급' : `${currentPrize.rank}상 당첨`}</p>
                    <h2 ref={headingRef} tabIndex={-1} className="break-keep text-xl font-semibold leading-relaxed tracking-tight text-white outline-none sm:text-2xl">{currentPrize.name}</h2>
                    <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400"><Package aria-hidden="true" className="h-3 w-3" />{experience ? '무료 체험 결과예요. 실제 상품·배송은 없어요.' : '보관함에 안전하게 담았어요.'}</div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="kuji-reveal-footer relative z-40">
          <div aria-hidden="true" className="kuji-round-progress h-px overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div initial={false} animate={{ width: ((currentIndex + (stage === 'revealed' ? 1 : 0)) / prizes.length) * 100 + '%' }} transition={{ duration: reducedMotion ? 0 : 0.3 }} className="h-full rounded-full bg-amber-100/40" />
          </div>
          {isAutoMode ? (
            <div className="space-y-2">
              <div role="status" aria-live="polite" className="flex min-h-12 items-center justify-center gap-2 text-sm text-slate-300"><LoaderCircle aria-hidden="true" className={'h-4 w-4 text-amber-200 ' + (reducedMotion ? '' : 'animate-spin')} />{currentIndex + 1} / {prizes.length} · 한 장씩 개봉하고 있어요.</div>
              <button type="button" onClick={handleStopAutoOpen} className="flex min-h-11 w-full items-center justify-center rounded-xl border border-white/15 text-sm text-slate-300 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">자동 오픈 멈추기</button>
            </div>
          ) : stage === 'ready' ? (
            <div className="flex gap-2.5">
              <button type="button" onClick={handleManualOpen} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.045] px-4 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">바로 뜯기<ArrowUpRight aria-hidden="true" className="h-4 w-4 text-slate-400" /></button>
              {prizes.length > 1 && <button type="button" onClick={() => void handleAutoOpen()} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-amber-200/20 bg-amber-100/[0.08] px-4 text-sm font-medium text-amber-100 transition-colors hover:bg-amber-100/[0.14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">모두 자동 오픈<Sparkles aria-hidden="true" className="h-4 w-4" /></button>}
            </div>
          ) : stage === 'unsealed' ? (
            <button type="button" onClick={() => showPrize(currentIndexRef.current, runRef.current)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-100 px-5 font-semibold text-slate-950 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">당첨 상품 자세히 보기<ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" /></button>
          ) : stage === 'revealed' ? (
            currentIndex < prizes.length - 1 ? (
              <button type="button" onClick={handleNext} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-100 px-5 font-semibold text-slate-950 shadow-[0_4px_25px_-8px_#f5d18b50] transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">다음 쿠지 뜯기<ArrowRight aria-hidden="true" className="h-[18px] w-[18px]" /></button>
            ) : (
              <div className="space-y-2.5">
                <button type="button" onClick={() => finish('winning')} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-100 px-5 font-semibold text-slate-950 shadow-[0_4px_25px_-8px_#f5d18b50] transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"><Package aria-hidden="true" className="h-[18px] w-[18px]" />{experience ? '체험 결과 보기' : '보관함으로 바로 이동'}</button>
                <button type="button" onClick={() => finish('detail')} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"><RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />{experience ? '남은 티켓 보기' : '다시 뽑기'}</button>
              </div>
            )
          ) : <div role="status" className="flex min-h-12 items-center justify-center text-sm text-slate-400">봉인된 행운을 열고 있어요.</div>}
          <p className="kuji-reveal-caption text-center text-[10px] tracking-wide text-slate-400">오늘의 작은 설렘, 오래 남을 순간.</p>
        </footer>
      </div>
    </section>
  );
};

export default KujiReveal;
