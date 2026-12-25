import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { loadFaceModels, captureDescriptor } from '../utils/faceApi.js';

const API_URL = import.meta.env.VITE_API_URL;
const SAMPLES = 3;
const SCAN_TIMEOUT_MS = 60000;

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; background: #f3f6f5; color: #152b2a; }
  .enroll-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 16px; box-sizing: border-box; }
  .enroll-card { background: #fff; border-radius: 12px; padding: 22px; width: min(420px, 100%); display: grid; gap: 14px; border-top: 6px solid #123c3a; }
  .enroll-card h1 { margin: 0; font-size: 1.3rem; }
  .enroll-card label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .enroll-card input { padding: 12px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .enroll-card button { padding: 12px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .enroll-card video { width: 100%; border-radius: 8px; background: #000; transform: scaleX(-1); }
  .enroll-card .muted { margin: 0; color: #6b7d7b; }
  .enroll-card .ok { margin: 0; color: #1d6b3a; font-weight: 600; }
  .enroll-card .error { margin: 0; color: #b3261e; }
`;

export default function EnrollPage() {
  const { token } = useParams();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [phase, setPhase] = useState('checking'); // checking | invalid | identify | scanning | submitting | done | error
  const [form, setForm] = useState({ employeeCode: '', phone: '' });
  const [coords, setCoords] = useState(null);
  const [message, setMessage] = useState('');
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

  async function submitSamples(samples) {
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

  // Scanning: camera on, samples are captured automatically once a face is detected
  useEffect(() => {
    if (phase !== 'scanning') return;
    let cancelled = false;
    let timer;
    const samples = [];
    const startedAt = Date.now();

    (async () => {
      try {
        await loadFaceModels();
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setMessage('Keep your face in front of the camera. Capture will happen automatically.');

        const tick = async () => {
          if (cancelled) return;
          if (Date.now() - startedAt > SCAN_TIMEOUT_MS) {
            stopCamera();
            setError('Face not detected. Improve the lighting and try again.');
            setPhase('error');
            return;
          }
          const d = await captureDescriptor(videoRef.current).catch(() => null);
          if (d) {
            samples.push(d);
            setMessage(`Capture ${samples.length} of ${SAMPLES}`);
          }
          if (samples.length >= SAMPLES) {
            submitSamples(samples);
            return;
          }
          timer = setTimeout(tick, 500);
        };
        tick();
      } catch (err) {
        setError(err.name === 'NotAllowedError' ? 'Please allow camera permission' : 'Camera or face models failed to load');
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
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
    setMessage('Getting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setPhase('scanning');
      },
      () => setError('Location is required. Please allow location permission in your browser.'),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div className="enroll-page">
      <style>{styles}</style>
      <div className="enroll-card">
        <h1>Face registration</h1>

        {phase === 'checking' && <p className="muted">Checking…</p>}

        {phase === 'invalid' && (
          <p className="error">This link has expired or has already been used. Please request a new QR code from the admin.</p>
        )}

        {phase === 'identify' && (
          <form onSubmit={handleIdentify} style={{ display: 'grid', gap: 14 }}>
            <label>
              Employee ID
              <input
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                required
              />
            </label>
            <label>
              Phone number
              <input
                type="tel"
                maxLength={10}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </label>
            <button>Continue</button>
          </form>
        )}

        {phase === 'scanning' && (
          <>
            <video ref={videoRef} muted playsInline />
            <p className="muted">{message}</p>
          </>
        )}

        {phase === 'submitting' && <p className="muted">Saving…</p>}

        {phase === 'done' && (
          <p className="ok">Face registered successfully. You can close this page now.</p>
        )}

        {phase === 'error' && error && <p className="error" role="alert">{error}</p>}
      </div>
    </div>
  );
}