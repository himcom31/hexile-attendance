import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loadFaceModels, captureSample } from '../utils/faceApi.js';

const API_URL = import.meta.env.VITE_API_URL;
const SAMPLES = 3;
const COUNTDOWN_SECONDS = 3;
const POLL_MS = 200;
const SAMPLE_GAP_MS = 800;
const SCAN_TIMEOUT_MS = 60000;
const MAX_DISTANCE_BETWEEN_SAMPLES = 0.4;

// Blink thresholds (Eye Aspect Ratio). Tune on real devices.
const EAR_CLOSED = 0.21;
const EAR_OPEN = 0.26;

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f3f6f5; color: #152b2a; }
  .enroll-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; box-sizing: border-box; }
  .enroll-card { background: #fff; border-radius: 12px; padding: 22px; width: min(420px, 100%); display: grid; gap: 14px; border-top: 6px solid #123c3a; }
  .enroll-card h1 { margin: 0; font-size: 1.3rem; }
  .enroll-card label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .enroll-card input { padding: 12px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .enroll-card button { padding: 12px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .enroll-card button:disabled { opacity: 0.6; cursor: default; }
  .enroll-card video { width: 100%; border-radius: 8px; background: #000; transform: scaleX(-1); }
  .enroll-card .countdown { font-size: 2.5rem; font-weight: 700; color: #123c3a; text-align: center; margin: 0; }
  .enroll-card .muted { margin: 0; color: #6b7d7b; }
  .enroll-card .ok { margin: 0; color: #1d6b3a; font-weight: 600; }
  .enroll-card .error { margin: 0; color: #b3261e; }
`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

function samplesConsistent(samples) {
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      if (distance(samples[i], samples[j]) > MAX_DISTANCE_BETWEEN_SAMPLES) return false;
    }
  }
  return true;
}

export default function EnrollPage() {
  const { token } = useParams();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [phase, setPhase] = useState('checking'); // checking | invalid | identify | scanning | submitting | done | error
  const [form, setForm] = useState({ employeeCode: '', phone: '' });
  const [coords, setCoords] = useState(null);
  const [message, setMessage] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [progress, setProgress] = useState(0);
  const [blinked, setBlinked] = useState(false);
  const [error, setError] = useState('');

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    fetch(`${API_URL}/enroll/${token}`)
      .then((res) => res.json())
      .then((body) => setPhase(body.valid ? 'identify' : 'invalid'))
      .catch(() => setPhase('error'));
    return stopCamera;
  }, [token]);

  async function submitSamples(samples, livenessPassed) {
    setPhase('submitting');
    const average = samples[0].map((_, i) => samples.reduce((sum, s) => sum + s[i], 0) / samples.length);
    try {
      const res = await fetch(`${API_URL}/enroll/${token}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeCode: form.employeeCode,
          phone: form.phone,
          latitude: coords.latitude,
          longitude: coords.longitude,
          descriptor: average,
          livenessPassed,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      stopCamera();
      setPhase('done');
    } catch (err) {
      stopCamera();
      setError(err.message);
      setPhase('error');
    }
  }

  // Scanning: camera on, blink, then 3 consistent samples
  useEffect(() => {
    if (phase !== 'scanning') return;
    let cancelled = false;

    (async () => {
      try {
        setMessage('Starting camera…');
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
          setMessage('Look straight at the camera.');
          await sleep(1000);
        }
        setCountdown(0);
        setMessage('Blink once to confirm you are live.');

        const startedAt = Date.now();
        const samples = [];
        let lastSampleAt = 0;
        let closedSeen = false;
        let blinkDetected = false;

        while (!cancelled) {
          if (Date.now() - startedAt > SCAN_TIMEOUT_MS) {
            stopCamera();
            setError(
              blinkDetected
                ? 'Face not detected consistently. Improve the lighting and try again.'
                : 'No blink detected. Start a new QR and try again.'
            );
            setPhase('error');
            return;
          }

          const sample = await captureSample(videoRef.current).catch(() => null);

          if (sample) {
            if (sample.ear < EAR_CLOSED) {
              closedSeen = true;
            } else if (sample.ear > EAR_OPEN && closedSeen) {
              closedSeen = false;
              if (!blinkDetected) {
                blinkDetected = true;
                setBlinked(true);
                setMessage('Blink detected. Keep your face steady.');
              }
            }

            const now = Date.now();
            if (samples.length < SAMPLES && now - lastSampleAt >= SAMPLE_GAP_MS) {
              samples.push(sample.descriptor);
              lastSampleAt = now;
              setProgress(samples.length);
            }
          }

          if (samples.length >= SAMPLES && blinkDetected) {
            if (samplesConsistent(samples)) {
              stopCamera();
              setPhase('submitting');
              submitSamples(samples, true);
              return;
            }
            samples.length = 0;
            setProgress(0);
            setMessage('Keep your face steady. Scanning again…');
          }

          await sleep(POLL_MS);
        }
      } catch (err) {
        stopCamera();
        setError(err.name === 'NotAllowedError' ? 'Please allow camera permission' : 'Could not start the camera or load face models');
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [phase]);

  function handleIdentify(e) {
    e.preventDefault();
    setError('');
    if (!navigator.geolocation) {
      setError('Location is not supported in this browser');
      return;
    }
    setMessage('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setPhase('scanning');
      },
      () => setError('Location is required. Please allow location permission.'),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div className="enroll-page">
      <style>{styles}</style>
      <div className="enroll-card">
        <h1>Face registration</h1>

        {phase === 'checking' && <p className="muted">Checking link…</p>}

        {phase === 'invalid' && (
          <p className="error">This link has expired or was already used. Ask your admin for a new QR.</p>
        )}

        {phase === 'identify' && (
          <form onSubmit={handleIdentify} style={{ display: 'grid', gap: 14 }}>
            <label>
              Employee ID
              <input value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} required />
            </label>
            <label>
              Phone number
              <input type="tel" maxLength={10} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </label>
            <button>Continue</button>
          </form>
        )}

        {phase === 'scanning' && (
          <>
            <video ref={videoRef} muted playsInline />
            {countdown > 0 && <p className="countdown">{countdown}</p>}
            {countdown === 0 && <p className="muted">Samples: {progress} / {SAMPLES} · Blink: {blinked ? 'OK' : 'pending'}</p>}
            <p className="muted">{message}</p>
          </>
        )}

        {phase === 'submitting' && <p className="muted">Saving…</p>}

        {phase === 'done' && <p className="ok">Face registered. You can close this page.</p>}

        {phase === 'error' && error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  );
}