import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { refresh } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (res.status === 200) {
        await refresh();            // asks /auth/me who we are
        navigate('/events');
      } else if (res.status === 400) {
        setMessage('Please enter your email and password.');
      } else if (res.status === 401) {
        setMessage('Wrong email or password.');
      } else if (res.status === 429) {
        setMessage('Too many login attempts. Please wait a minute and try again.');
      } else {
        setMessage(`Server error (${res.status}). Try again later.`);
      }
    } catch {
      setMessage('Cannot reach the server.');
    }
    setBusy(false);
  }

  return (
    <div className="card">
      <h2>Login</h2>
      <form onSubmit={handleSubmit}>
        <label>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" disabled={busy}>{busy ? 'Logging in...' : 'Login'}</button>
      </form>
      {message && <p className="error">{message}</p>}
      <p>No account? <Link to="/register">Register</Link></p>
    </div>
  );
}