import { useState, useEffect } from 'react';
import { Pause, Play } from 'lucide-react';
import OverflowMarquee from './OverflowMarquee';
import { Zap } from './icons';
import { fetchRecentDrawHistory } from '../api/kuji';
import { BASE_URL } from '../api/axiosInstance';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

interface RecentDraw {
  maskedNickname: string;
  boardTitle: string;
  grade: string;
  itemName: string;
  createdAt: string;
}

export default function LiveTicker() {
  const [winnings, setWinnings] = useState<RecentDraw[]>([]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // 초기 로드
    loadWinnings();

    // 운영에서는 현재 도메인(BASE_URL) 기준으로 /ws 프록시에 연결 (localhost 고정 시 모바일에서 연결 불가)
    const socketUrl = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8080' : BASE_URL);
    
    const client = new Client({
      webSocketFactory: () => new SockJS(`${socketUrl}/ws`),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      onConnect: () => {
        console.log('Connected to WebSocket Ticker');
        client.subscribe('/topic/draw-ticker', (message) => {
          if (message.body) {
            const newDraw = JSON.parse(message.body) as RecentDraw;
            setWinnings(prev => {
              const newWinnings = [newDraw, ...prev].slice(0, 20); // 최대 20개 유지
              return newWinnings;
            });
          }
        });
      },
      onStompError: (frame) => {
        console.error('Broker reported error: ' + frame.headers['message']);
      },
    });

    client.activate();

    return () => {
      client.deactivate();
    };
  }, []);

  const loadWinnings = async () => {
    try {
      const data = await fetchRecentDrawHistory();
      // 실제 당첨 내역만 표시 (가상 목데이터 없음 → 없으면 안내 문구 노출)
      setWinnings(data && data.length > 0 ? data : []);
    } catch (error) {
      console.error('Failed to load winnings:', error);
    }
  };

  return (
    <div className="h-12 bg-slate-900/80 backdrop-blur-md border-b border-white/5 flex items-center px-3 relative w-full min-w-0 z-20">
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 shrink-0 mr-3">
        <Zap className="w-3.5 h-3.5 fill-amber-400" />
        <span className="hidden sm:inline uppercase tracking-wider">LIVE WINNINGS</span>
      </div>

      <OverflowMarquee className="flex-1 text-xs text-slate-300 leading-6" label="실시간 당첨 소식" paused={paused} speed={32}>
        {winnings.length === 0 ? (
          <span className="text-slate-400">아직 당첨 소식이 없어요. 첫 번째 주인공이 되어보세요! 🎉</span>
        ) : (
          <span className="inline-flex items-center gap-8">
            {winnings.map((winning, index) => (
              <span key={`${winning.createdAt}-${index}`}>
                <span className="text-white font-medium">{winning.maskedNickname}</span>님
                <span className="mx-2 text-rose-400 font-bold">{winning.grade}</span> 당첨!
                <span className="mx-1 text-slate-500">·</span>
                <span className="text-indigo-300">{winning.boardTitle}</span>
                <span className="ml-1 text-slate-400">({winning.itemName})</span>
              </span>
            ))}
          </span>
        )}
      </OverflowMarquee>

      <button type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? '당첨 소식 흐르기 재생' : '당첨 소식 흐르기 일시정지'}
        className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-300">
        {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
