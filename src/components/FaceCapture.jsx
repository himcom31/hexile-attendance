import { useEffect, useRef, useState } from 'react';
import { loadFaceModels, captureDescriptor } from '../utils/faceApi.js';

const SAMPLES = 3;

const styles = `
  .face-modal { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 50; }
  .face-box { background: #fff; border-radius: 10px; padding: 20px; width: min(420px, 92%); display: grid; gap: 12px; }
  .face-box h2 { margin: 0; font-size: 1.1rem; }
  .face-box video { width: 100%; border-radius: 8px; background: #000; transform: scaleX(-1); }
  .face-box .actions { display: flex; gap: 8px; justify-content: flex-end; }
  .face-box button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .face-box button.secondary { background: #e4ecea; color: #152b2a; }
  .face-box button:disabled { opacity: 0.6; cursor: default; }
  .face-box .status { margin: 0; color: #6b7d7b; min-height: 1.2em; }
  .face-box .error { margin: 0; color: #b3261e; }
`;

export default function FaceCapture({ employee, onSaved, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Loading camera…');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        await loadFaceModels();
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
        setStatus('Face ko camera ke saamne rakhein');
      } catch (err) {
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera ki permission dein'
            : 'Camera ya face models load nahi hue'
        );
      }
    }

    start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function handleCapture() {
    setBusy(true);
    setError('');
    try {
      const samples = [];
      for (let i = 0; i < SAMPLES; i++) {
        setStatus(`Sample ${i + 1} of ${SAMPLES}…`);
        const d = await captureDescriptor(videoRef.current);
        if (!d) throw new Error('Face nahi mila. Roshni aur position check karein.');
        samples.push(d);
        await new Promise((r) => setTimeout(r, 400));
      }

      // Teeno samples ka average descriptor
      const average = samples[0].map((_, i) => samples.reduce((sum, s) => sum + s[i], 0) / SAMPLES);

      const token = localStorage.getItem('token');
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/admin/employees/${employee.id}/face`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ descriptor: average }),
        }
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);

      onSaved();
    } catch (err) {
      setError(err.message);
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="face-modal" onClick={onClose}>
      <style>{styles}</style>
      <div className="face-box" onClick={(e) => e.stopPropagation()}>
        <h2>Register face: {employee.name}</h2>
        <video ref={videoRef} muted playsInline />
        <p className="status">{status}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button onClick={handleCapture} disabled={!ready || busy}>
            {busy ? 'Capturing…' : 'Capture'}
          </button>
        </div>
      </div>
    </div>
  );
}