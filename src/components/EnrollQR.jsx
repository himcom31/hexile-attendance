import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

const API_URL = import.meta.env.VITE_API_URL;

const styles = `
  .enroll-modal { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 50; }
  .enroll-box { background: #fff; border-radius: 10px; padding: 24px; width: min(420px, 92%); display: grid; gap: 14px; text-align: center; }
  .enroll-box h2 { margin: 0; font-size: 1.1rem; }
  .enroll-box .qr { display: flex; justify-content: center; padding: 12px; }
  .enroll-box .timer { font-size: 1.6rem; font-weight: 700; color: #123c3a; }
  .enroll-box .muted { margin: 0; color: #6b7d7b; font-size: 0.9rem; }
  .enroll-box .ok { margin: 0; color: #1d6b3a; font-weight: 600; }
  .enroll-box .error { margin: 0; color: #b3261e; }
  .enroll-box .actions { display: flex; gap: 8px; justify-content: center; }
  .enroll-box button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .enroll-box button.secondary { background: #e4ecea; color: #152b2a; }
`;

export default function EnrollQR({ employee, onClose, onSaved }) {
  const [session, setSession] = useState(null); // { id, url, ttlSeconds }
  const [status, setStatus] = useState('creating'); // creating | waiting | done | expired | error
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState('');

  async function createSession() {
    setStatus('creating');
    setError('');
    try {
      const res = await fetch(`${API_URL}/admin/enrollments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ employeeId: employee.id }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.message);
      setSession(body);
      setSecondsLeft(body.ttlSeconds);
      setStatus('waiting');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }

  useEffect(() => {
    createSession();
  }, []);

  // Har 2 second par server se status poochte hain
  useEffect(() => {
    if (status !== 'waiting' || !session) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/admin/enrollments/${session.id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        const body = await res.json();
        if (body.status === 'done') setStatus('done');
        else if (body.status !== 'waiting') setStatus('expired');
      } catch {
        // Network glitch par agli poll par dobara try hoga
      }
    }, 2000);
    return () => clearInterval(poll);
  }, [status, session]);

  // Countdown. Zero par QR apne-aap expire
  useEffect(() => {
    if (status !== 'waiting') return;
    const tick = setInterval(() => setSecondsLeft((s) => Math.max(s - 1, 0)), 1000);
    return () => clearInterval(tick);
  }, [status]);

  useEffect(() => {
    if (status === 'waiting' && secondsLeft === 0) setStatus('expired');
  }, [secondsLeft, status]);

  // Face save hone par thodi der baad modal band
  useEffect(() => {
    if (status !== 'done') return;
    const t = setTimeout(onSaved, 1500);
    return () => clearTimeout(t);
  }, [status]);

  // Modal band hote hi waiting link cancel ho jaata hai
  async function handleClose() {
    if (session && status === 'waiting') {
      await fetch(`${API_URL}/admin/enrollments/${session.id}/cancel`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      }).catch(() => {});
    }
    onClose();
  }

  return (
    <div className="enroll-modal" onClick={handleClose}>
      <style>{styles}</style>
      <div className="enroll-box" onClick={(e) => e.stopPropagation()}>
        <h2>Face register: {employee.name}</h2>

        {status === 'creating' && <p className="muted">QR bana rahe hain…</p>}

        {status === 'waiting' && session && (
          <>
            <div className="qr">
              <QRCodeSVG value={session.url} size={240} />
            </div>
            <p className="muted">
              Employee ye QR apne phone se scan kare, apna Employee ID aur phone daale, aur camera par chehra dikhaye.
            </p>
            <div className="timer">{secondsLeft}s</div>
          </>
        )}

        {status === 'done' && <p className="ok">Face register ho gaya. Modal band ho raha hai…</p>}

        {status === 'expired' && (
          <>
            <p className="error">QR expire ho gaya. Naya QR banayein.</p>
            <div className="actions">
              <button onClick={createSession}>Naya QR banayein</button>
            </div>
          </>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        {status !== 'done' && (
          <div className="actions">
            <button className="secondary" onClick={handleClose}>Band karein</button>
          </div>
        )}
      </div>
    </div>
  );
}