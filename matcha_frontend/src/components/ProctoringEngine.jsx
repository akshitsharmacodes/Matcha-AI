import { useEffect, useRef } from 'react';

const LOOK_AWAY_MS = 5000;

/** Calls onWarning when the candidate leaves the page, and with a `videoRef`, when the camera sees a phone or nobody. */
export default function ProctoringEngine({ videoRef, onWarning }) {
  const warn = useRef(onWarning);
  useEffect(() => { warn.current = onWarning; }, [onWarning]);

  useEffect(() => {
    // Clicking inside the interview frame also blurs the window, but the document keeps focus.
    const onBlur = () => setTimeout(() => { if (!document.hasFocus()) warn.current(); }, 0);
    const onHidden = () => { if (document.hidden) warn.current(); };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  useEffect(() => {
    if (!videoRef) return;
    let timer;
    let stopped = false;
    let lastSeen = Date.now();

    const watch = async () => {
      // Over 1 MB, so it is only downloaded when a camera is in use.
      const [tf, cocoSsd] = await Promise.all([import('@tensorflow/tfjs'), import('@tensorflow-models/coco-ssd')]);
      await tf.ready();
      const model = await cocoSsd.load();
      const check = async () => {
        if (stopped) return;
        if (videoRef.current?.readyState >= 2) {
          const seen = await model.detect(videoRef.current);
          if (seen.some((p) => p.class === 'cell phone' && p.score > 0.6)) warn.current('A phone is in view. Please put it away.');
          if (seen.some((p) => p.class === 'person' && p.score > 0.5)) lastSeen = Date.now();
          else if (Date.now() - lastSeen > LOOK_AWAY_MS) {
            warn.current('Please stay in front of the camera.');
            lastSeen = Date.now();
          }
        }
        timer = setTimeout(check, 1000);
      };
      check();
    };
    watch().catch((err) => console.error('Camera checks could not start', err));
    return () => { stopped = true; clearTimeout(timer); };
  }, [videoRef]);

  return null;
}
