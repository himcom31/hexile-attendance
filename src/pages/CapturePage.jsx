import { useEffect, useRef, useState } from 'react';
import { loadFaceModels, captureDescriptor } from '../utils/faceApi.js';

const SAMPLES = 3;
const COUNTDOWN_SECONDS = 3;
const SAMPLE_GAP_MS = 500;
const SCAN_TIMEOUT_MS = 60000;
const MAX_DISTANCE_BETWEEN_SAMPLES = 0.4;

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f3f6f5; color: #152b2a; }
  .capture-page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 12px; box-sizing: border-box; }
  .capture-page video { width: 100%; max-width: 480px; border-radius: 12px; background: #111; transform: scaleX(-1); }
  .capture-page .countdown { font-size: 3rem; font-weight: 700; margin: 0; color: #123c3a; }
  .capture-page .msg { margin: 0; text-align: center; font-size: 1.05rem; font-weight: 600; }
  .capture-page .sub { margin: 0; text-align: center; font-size: 0.9rem; color: #6b7d7b; }
  .capture-page .error { color: #b3261e; text-align: center; }
  .capture-page .ok { color: #1d6b3a; text-align: center; font-weight: 600; }
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// All samples must belong to the same face
function samplesConsistent(samples) {
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      if (distance(samples[i], samples[j]) > MAX_DISTANCE_BETWEEN_SAMPLES) return false;
    }
  }
  return true;
}

// Sends a message to the React Native app (WebView). In a normal browser this does nothing.
function sendToApp(payload) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(payload));
}

export default function CapturePage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [message, setMessage] = useState('Starting camera…');
  const [countdown, setCountdown] = useState(0);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function fail(text) {
    stopCamera();
    setError(text);
    sendToApp({ type: 'error', message: text });
  }

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        setMessage('Loading face models…');
        await loadFaceModels();
        if (cancelled) return;

        for (let s = COUNTDOWN_SECONDS; s > 0; s--) {
          if (cancelled) return;
          setCountdown(s);
          setMessage('Look straight at the camera');
          await sleep(1000);
        }
        setCountdown(0);

        const startedAt = Date.now();
        let samples = [];

        while (!cancelled) {
          if (Date.now() - startedAt > SCAN_TIMEOUT_MS) {
            return fail('Face not detected. Improve the lighting and try again.');
          }

          const d = await captureDescriptor(videoRef.current).catch(() => null);
          if (d) {
            samples.push(d);
            setProgress(samples.length);
            setMessage(`Capturing ${samples.length} of ${SAMPLES}…`);
          }

          if (samples.length >= SAMPLES) {
            if (samplesConsistent(samples)) {
              const average = samples[0].map(
                (_, i) => samples.reduce((sum, s) => sum + s[i], 0) / samples.length
              );
              stopCamera();
              setDone(true);
              setMessage('Face scan complete');
              sendToApp({ type: 'descriptor', descriptor: average });
              return;
            }
            samples = [];
            setProgress(0);
            setMessage('Samples did not match. Hold still and try again…');
          }

          await sleep(SAMPLE_GAP_MS);
        }
      } catch (err) {
        fail(err.name === 'NotAllowedError' ? 'Please allow camera permission' : 'Could not start the camera or load face models');
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, []);

  return (
    <div className="capture-page">
      <style>{styles}</style>
      <video ref={videoRef} muted playsInline />
      {countdown > 0 && <p className="countdown">{countdown}</p>}
      <p className="msg">{message}</p>
      {countdown === 0 && !done && !error && <p className="sub">Samples: {progress} / {SAMPLES}</p>}
      {done && <p className="ok">Face scan complete. Return to the app.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}