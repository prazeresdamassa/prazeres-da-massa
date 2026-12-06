import { useEffect, useRef, useState } from 'react';

export function useOrderSound(logged: boolean, paused: boolean, orders: readonly {id:number}[]) {
  const context = useRef<AudioContext | null>(null);
  const lastId = useRef<number | null>(null);
  const nextTone = useRef(0);
  const [enabled,setEnabled] = useState(false);
  const [error,setError] = useState('');

  function stop() {
    const audio = context.current;
    context.current = null;
    if (audio) {
      audio.onstatechange = null;
      void audio.close().catch(()=>{});
    }
    nextTone.current = 0;
  }

  async function toggle() {
    if (context.current) { stop(); setEnabled(false); return; }
    setError('');
    try {
      const audio = new AudioContext();
      context.current = audio;
      audio.onstatechange = () => {
        if (context.current === audio) setEnabled(audio.state === 'running');
        if (audio.state !== 'running' && context.current === audio) stop();
      };
      await audio.resume();
      if (context.current === audio) setEnabled(audio.state === 'running');
    } catch {
      stop(); setEnabled(false);
      setError('Não foi possível ativar o som neste navegador.');
    }
  }

  useEffect(() => {
    if (!logged) { lastId.current=null; stop(); setEnabled(false); setError(''); }
    return stop;
  }, [logged]);

  useEffect(() => {
    if (!logged) return;
    function notify() {
      const newest = orders[0]?.id ?? 0;
      if (lastId.current === null) { lastId.current=newest; return; }
      if (paused || document.visibilityState !== 'visible' || newest <= lastId.current) return;
      const count = orders.filter(order=>order.id>lastId.current!).length;
      lastId.current = newest;
      const audio = context.current;
      if (audio?.state !== 'running') return;
      for (let i=0;i<count;i++) {
        const start=Math.max(audio.currentTime,nextTone.current);
        const tone=audio.createOscillator();
        const gain=audio.createGain();
        tone.frequency.setValueAtTime(660,start);
        tone.frequency.setValueAtTime(880,start+.12);
        gain.gain.setValueAtTime(.001,start);
        gain.gain.exponentialRampToValueAtTime(.14,start+.02);
        gain.gain.exponentialRampToValueAtTime(.001,start+.32);
        tone.connect(gain); gain.connect(audio.destination);
        tone.onended=()=>{tone.disconnect();gain.disconnect();};
        tone.start(start);tone.stop(start+.33);
        nextTone.current=start+.45;
      }
    }
    notify();
    document.addEventListener('visibilitychange',notify);
    return ()=>document.removeEventListener('visibilitychange',notify);
  },[logged,paused,orders]);
  return {enabled,error,toggle};
}
