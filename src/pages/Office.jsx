import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL;
const emptyForm = { latitude: '', longitude: '', radius: 100 };

const styles = `
  .office-page h1 { margin: 0 0 16px; }
  .office-page .panel { background: #fff; border-radius: 10px; padding: 20px; max-width: 560px; }
  .office-page .current { margin: 0 0 16px; padding: 12px; background: #f3f6f5; border-radius: 6px; font-size: 0.9rem; }
  .office-page .grid { display: grid; gap: 14px; }
  .office-page label { display: grid; gap: 6px; font-weight: 600; font-size: 0.9rem; }
  .office-page input { padding: 10px; font: inherit; border: 1px solid #9db3b0; border-radius: 6px; }
  .office-page .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .office-page button { padding: 10px 16px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .office-page button.secondary { background: #e4ecea; color: #152b2a; }
  .office-page button:disabled { opacity: 0.6; cursor: default; }
  .office-page .msg { margin: 12px 0 0; }
  .office-page .error { color: #b3261e; }
  .office-page .success { color: #1d6b3a; }
  .office-page .muted { color: #6b7d7b; font-size: 0.85rem; margin: 0; }
`;

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token')}`,
    },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.message);
  return body;
}

export default function Office() {
  const [form, setForm] = useState(emptyForm);
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    request('/admin/office')
      .then((office) => {
        if (office) {
          setSaved(office);
          setForm({ latitude: office.latitude, longitude: office.longitude, radius: office.radius });
        }
      })
      .catch((err) => setMessage({ type: 'error', text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  function update(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setMessage({ type: 'error', text: 'Is browser mein location support nahi hai' });
      return;
    }
    setLocating(true);
    setMessage({ type: '', text: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(7),
          longitude: pos.coords.longitude.toFixed(7),
        }));
        setLocating(false);
      },
      () => {
        setMessage({ type: 'error', text: 'Location nahi mili. Browser ki permission check karein.' });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      const office = await request('/admin/office', {
        method: 'PUT',
        body: JSON.stringify({
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          radius: Number(form.radius),
        }),
      });
      setSaved(office);
      setMessage({ type: 'success', text: 'Office location save ho gayi' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="office-page">
      <style>{styles}</style>
      <h1>Office Location</h1>

      <section className="panel">
        {loading && <p className="muted">Loading…</p>}

        {!loading && (
          <p className="current">
            {saved
              ? `Saved: ${saved.latitude}, ${saved.longitude} (radius ${saved.radius} m)`
              : 'Office location abhi set nahi hai'}
          </p>
        )}

        <form className="grid" onSubmit={handleSubmit}>
          <label>
            Latitude
            <input
              type="number"
              step="any"
              min="-90"
              max="90"
              value={form.latitude}
              onChange={(e) => update('latitude', e.target.value)}
              required
            />
          </label>
          <label>
            Longitude
            <input
              type="number"
              step="any"
              min="-180"
              max="180"
              value={form.longitude}
              onChange={(e) => update('longitude', e.target.value)}
              required
            />
          </label>
          <label>
            Allowed radius (metre, 20 to 1000)
            <input
              type="number"
              min="20"
              max="1000"
              step="1"
              value={form.radius}
              onChange={(e) => update('radius', e.target.value)}
              required
            />
          </label>

          <div className="actions">
            <button type="button" className="secondary" onClick={useMyLocation} disabled={locating}>
              {locating ? 'Location le raha hoon…' : 'Meri location lein'}
            </button>
            <button disabled={saving || loading}>{saving ? 'Saving…' : 'Save location'}</button>
          </div>
          <p className="muted">
            Office ke gate par khade hokar "Meri location lein" dabayein. Ya Google Maps mein office par right-click karke latitude, longitude copy karein.
          </p>
        </form>

        {message.text && <p className={`msg ${message.type}`} role="status">{message.text}</p>}
      </section>
    </div>
  );
}