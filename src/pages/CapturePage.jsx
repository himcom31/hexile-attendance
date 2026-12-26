import { useEffect, useRef, useState } from 'react';
import { loadFaceModels, captureDescriptor } from '../utils/faceApi.js';

const SAMPLES = 3;
const SAMPLE_GAP_MS = 250;
const MAX_DISTANCE_BETWEEN_SAMPLES = 0.4;
const SCAN_TIMEOUT_MS = 20000;

const styles = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0d2624; color: #f3f6f5; }
  .cp { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 20px; }
  .cp-ring { position: relative; width: min(280px, 72vw); aspect-ratio: 1; border-radius: 50%; padding: 6px;
    background: conic-gradient(#f0b44c var(--progress, 0%), rgba(255,255,255,0.12) 0);
    transition: background 0.4s ease; }
  .cp-ring.found { background: conic-gradient(#2fbf71 var(--progress, 0%), rgba(255,255,255,0.12) 0); }
  .cp-ring.done { background: #2fbf71; }
  .cp-face { width: 100%; height: 100%; border-radius: 50%; overflow: hidden; background: #000; }
  .cp-face video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
  .cp-title { margin: 0; font-size: 1.15rem; font-weight: 700; text-align: center; }
  .cp-sub { margin: 0; font-size: 0.92rem; color: #a9c2be; text-align: center; min-height: 1.2em; }
  .cp-dots { display: flex; gap: 10px; }
  .cp-dot { width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,0.18); transition: background 0.3s ease, transform 0.3s ease; }
  .cp-dot.on { background: #f0b44c; transform: scale(1.15); }
  .cp-dot.ok { background: #2fbf71; }
  .cp-error { color: #ffb4ab; text-align: center; margin: 0; font-weight: 600; }
  .cp-btn { padding: 12px 22px; border: 0; border-radius: 999px; background: #f0b44c; color: #0d2624; font-weight: 700; font-size: 1rem; cursor: pointer; }
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// Every pair of samples must be close, so all samples come from the same face
function samplesConsistent(samples) {
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      if (distance(samples[i], samples[j]) > MAX_DISTANCE_BETWEEN_SAMPLES) return false;
    }
  }
  return true;
}

function averageOf(samples) {
  return samples[0].map((_, i) => samples.reduce((sum, s) => sum + s[i], 0) / samples.length);
}

// Sends a message to the React Native app (WebView). Does nothing in a normal browser.
function sendToApp(payload) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(payload));
}

export default function CapturePage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState('Starting camera…');
  const [hint, setHint] = useState('Position your face inside the circle');
  const [found, setFound] = useState(false);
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

    // Camera and models load in parallel to save time
    const cameraReady = navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } } })
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      });

    (async () => {
      try {
        await Promise.all([cameraReady, loadFaceModels()]);
        if (cancelled) return;

        setStatus('Look at the camera');

        // Collect samples, then check consistency. Restart if they differ.
        while (!cancelled) {
          const samples = [];
          const deadline = Date.now() + SCAN_TIMEOUT_MS;

          while (samples.length < SAMPLES && !cancelled) {
            if (Date.now() > deadline) {
              throw new Error('Face not detected. Improve the lighting and try again.');
            }

            const d = await captureDescriptor(videoRef.current).catch(() => null);
            if (!d) {
              setFound(false);
              setHint('Move your face into the circle');
              continue;
            }

            setFound(true);
            setHint('Hold still');
            samples.push(d);
            setProgress(samples.length);
            await sleep(SAMPLE_GAP_MS);
          }

          if (cancelled) return;

          if (samplesConsistent(samples)) {
            const average = averageOf(samples);
            stopCamera();
            setDone(true);
            setStatus('Verified');
            setHint('You can return to the app');
            sendToApp({ type: 'descriptor', descriptor: average });
            return;
          }

          setProgress(0);
          setHint('Movement detected. Hold still and try again');
        }
      } catch (err) {
        fail(
          err.name === 'NotAllowedError'
            ? 'Please allow camera permission'
            : err.message || 'Could not start the camera'
        );
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, []);

  const ringClass = done ? 'cp-ring done' : found ? 'cp-ring found' : 'cp-ring';
  const percent = Math.round((progress / SAMPLES) * 100);

  return (
    <div className="cp">
      <style>{styles}</style>

      <div className={ringClass} style={{ '--progress': `${done ? 100 : percent}%` }}>
        <div className="cp-face">
          <video ref={videoRef} muted playsInline />
        </div>
      </div>

      <p className="cp-title">{done ? 'Face verified' : status}</p>
      <p className="cp-sub">{error ? '' : hint}</p>

      <div className="cp-dots" aria-label={`Progress ${progress} of ${SAMPLES}`}>
        {Array.from({ length: SAMPLES }).map((_, i) => (
          <span
            key={i}
            className={`cp-dot ${done || i < progress ? (done ? 'ok' : 'on') : ''}`}
          />
        ))}
      </div>

      {error && (
        <>
          <p className="cp-error" role="alert">{error}</p>
          <button className="cp-btn" onClick={() => window.location.reload()}>Try again</button>
        </>
      )}
    </div>
  );
}