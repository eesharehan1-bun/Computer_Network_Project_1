import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [username, setUsername] = useState('');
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
        body: { username, password },
      });
      if (res.status === 200) {
        await refresh();            // asks /auth/me who we are
        navigate('/events');
      } else if (res.status === 400) {
        setMessage('Please fill in all fields correctly.');
      } else if (res.status === 401) {
        setMessage('Invalid username or password.');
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
        <label>Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" disabled={busy}>{busy ? 'Logging in...' : 'Login'}</button>
      </form>
      {message && <p className="error">{message}</p>}
      <p>No account? <Link to="/register">Register</Link></p>
    </div>
  );
}