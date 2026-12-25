import { useEffect, useRef, useState } from 'react';
import { loadFaceModels, captureDescriptor } from '../utils/faceApi.js';

const SAMPLES = 3;
const COUNTDOWN_SECONDS = 3;
const SAMPLE_GAP_MS = 800;
const SCAN_TIMEOUT_MS = 60000;
const MAX_DISTANCE_BETWEEN_SAMPLES = 0.4;

// TEMPORARY: liveness (blink/head-turn) is not implemented yet.
// Remove this override before production and add real liveness logic.
const TEMP_LIVENESS_PASSED = true;

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f3f6f5; color: #152b2a; }
  .capture-page { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 12px; box-sizing: border-box; }
  .capture-page video { width: 100%; max-width: 480px; border-radius: 12px; background: #111; transform: scaleX(-1); }
  .capture-page .countdown { font-size: 3rem; font-weight: 700; margin: 0; color: #123c3a; }
  .capture-page .msg { margin: 0; text-align: center; font-size: 1rem; }
  .capture-page .error { color: #b3261e; text-align: center; }
  .capture-page .ok { color: #1d6b3a; text-align: center; font-weight: 600; }
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

// All samples must belong to the same face: every pair must be close enough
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
          setStatus('Hold your face in front of the camera and look straight ahead.');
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
            setStatus(`Capture ${samples.length} of ${SAMPLES}`);
          }

          if (samples.length >= SAMPLES) {
            if (samplesConsistent(samples)) {
              const average = samples[0].map(
                (_, i) => samples.reduce((sum, s) => sum + s[i], 0) / samples.length
              );
              stopCamera();
              setDone(true);
              setStatus('Face scan complete.');
              sendToApp({ type: 'descriptor', descriptor: average, livenessPassed: TEMP_LIVENESS_PASSED });
              return;
            }
            samples = [];
            setProgress(0);
            setStatus('Keep your face steady. Scanning again…');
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
      {countdown === 0 && !done && !error && <p className="msg">Samples: {progress} / {SAMPLES}</p>}
      <p className="msg">{status}</p>
      {done && <p className="ok">Face scan complete. Return to the app.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}