import { useEffect, useRef, useState } from 'react';
import { loadFaceModels, captureSample } from '../utils/faceApi.js';

const SAMPLES = 3;
const COUNTDOWN_SECONDS = 3;
const POLL_MS = 150;               // how often a camera frame is checked
const SAMPLE_GAP_MS = 800;         // minimum gap between descriptor samples
const SCAN_TIMEOUT_MS = 60000;
const MAX_DISTANCE_BETWEEN_SAMPLES = 0.4;

// Blink detection uses a baseline measured from your own open eyes.
// closed when EAR < baseline * CLOSE_RATIO, reopened when EAR > baseline * OPEN_RATIO.
const CLOSE_RATIO = 0.75;
const OPEN_RATIO = 0.9;
const WARMUP_FRAMES = 5;           // frames used to learn the open-eye baseline

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f3f6f5; color: #152b2a; }
  .capture-page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 12px; box-sizing: border-box; }
  .capture-page video { width: 100%; max-width: 480px; border-radius: 12px; background: #111; transform: scaleX(-1); }
  .capture-page .countdown { font-size: 3rem; font-weight: 700; margin: 0; color: #123c3a; }
  .capture-page .msg { margin: 0; text-align: center; font-size: 1rem; }
  .capture-page .debug { margin: 0; text-align: center; font-size: 0.85rem; color: #6b7d7b; font-family: monospace; }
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
  const [status, setStatus] = useState('Starting camera…');
  const [countdown, setCountdown] = useState(0);
  const [progress, setProgress] = useState(0);
  const [debug, setDebug] = useState('');
  const [blinked, setBlinked] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  function fail(message) {
    stopCamera();
    setError(message);
    sendToApp({ type: 'error', message });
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

        setStatus('Loading face models…');
        await loadFaceModels();
        if (cancelled) return;

        for (let s = COUNTDOWN_SECONDS; s > 0; s--) {
          if (cancelled) return;
          setCountdown(s);
          setStatus('Look straight at the camera.');
          await sleep(1000);
        }
        setCountdown(0);
        setStatus('Blink once to confirm you are live.');

        const startedAt = Date.now();
        const samples = [];
        let lastSampleAt = 0;
        let frames = 0;
        let baseline = null;       // open-eye EAR (running average)
        let closedSeen = false;
        let blinkDetected = false;

        while (!cancelled) {
          if (Date.now() - startedAt > SCAN_TIMEOUT_MS) {
            return fail(
              blinkDetected
                ? 'Face not detected consistently. Improve the lighting and try again.'
                : 'No blink detected. Blink once clearly and try again.'
            );
          }

          const sample = await captureSample(videoRef.current).catch(() => null);

          if (sample) {
            const ear = sample.ear;
            frames++;

            // Learn the open-eye baseline during warm-up and while eyes are open
            if (baseline === null) {
              baseline = ear;
            } else if (!closedSeen && ear >= baseline * CLOSE_RATIO) {
              baseline = baseline * 0.9 + ear * 0.1;
            }

            if (frames > WARMUP_FRAMES && baseline !== null) {
              if (!closedSeen && ear < baseline * CLOSE_RATIO) {
                closedSeen = true;               // eyes closed
              } else if (closedSeen && ear > baseline * OPEN_RATIO) {
                closedSeen = false;              // eyes open again = one blink
                if (!blinkDetected) {
                  blinkDetected = true;
                  setBlinked(true);
                  setStatus('Blink detected. Keep your face steady.');
                }
              }
            }

            setDebug(`EAR ${ear.toFixed(3)} · open ${baseline ? baseline.toFixed(3) : '-'}`);

            // Descriptor samples at a slower pace, so frames are spread out
            const now = Date.now();
            if (samples.length < SAMPLES && now - lastSampleAt >= SAMPLE_GAP_MS) {
              samples.push(sample.descriptor);
              lastSampleAt = now;
              setProgress(samples.length);
            }
          }

          if (samples.length >= SAMPLES && blinkDetected) {
            if (samplesConsistent(samples)) {
              const average = samples[0].map(
                (_, i) => samples.reduce((sum, s) => sum + s[i], 0) / samples.length
              );
              stopCamera();
              setDone(true);
              setStatus('Face scan complete.');
              sendToApp({ type: 'descriptor', descriptor: average, livenessPassed: true });
              return;
            }
            // Samples do not match (different face or movement): start again
            samples.length = 0;
            setProgress(0);
            setStatus('Keep your face steady. Scanning again…');
          }

          await sleep(POLL_MS);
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
      {countdown === 0 && !done && !error && (
        <p className="msg">Samples: {progress} / {SAMPLES} · Blink: {blinked ? 'OK' : 'pending'}</p>
      )}
      {countdown === 0 && !done && !error && <p className="debug">{debug}</p>}
      <p className="msg">{status}</p>
      {done && <p className="ok">Face scan complete. Return to the app.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}