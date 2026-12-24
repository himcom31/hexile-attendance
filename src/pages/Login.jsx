import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const styles = `
  body { margin: 0; font-family: system-ui, sans-serif; }
  .login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f3f6f5; color: #152b2a; }
  .login-page * { box-sizing: border-box; }
  .login-form { width: min(360px, 90%); display: grid; gap: 16px; background: #fff; padding: 28px; border-radius: 10px; border-top: 6px solid #123c3a; }
  .login-form h1 { margin: 0; }
  .login-form label { display: grid; gap: 6px; font-weight: 600; }
  .login-form .check { display: flex; align-items: center; gap: 8px; font-weight: 400; }
  .login-form input:not([type='checkbox']) { padding: 12px; border: 1px solid #9db3b0; border-radius: 6px; font: inherit; }
  .login-form button { padding: 12px 20px; border: 0; border-radius: 6px; background: #123c3a; color: #fff; font: inherit; cursor: pointer; }
  .login-form button:disabled { opacity: 0.6; }
  .login-form input:focus-visible, .login-form button:focus-visible { outline: 3px solid #f0b44c; }
  .login-error { margin: 0; color: #b3261e; }
`;

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      localStorage.setItem('token', data.token);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof SyntaxError || err instanceof TypeError
        ? 'Unable to connect to the server'
        : err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <style>{styles}</style>
      <form className="login-form" onSubmit={handleSubmit}>
        <h1>Admin Login</h1>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="username" required />
        </label>
        <label>
          Password
          <input type={show ? 'text' : 'password'} value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show password
        </label>
        {error && <p className="login-error" role="alert">{error}</p>}
        <button disabled={loading}>{loading ? 'Logging in…' : 'Login'}</button>
      </form>
    </main>
  );
}