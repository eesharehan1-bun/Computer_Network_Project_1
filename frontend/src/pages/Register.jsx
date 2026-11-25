import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    if (password.length < 8) return setMessage('Password must be at least 8 characters.');
    if (password !== confirm) return setMessage('Passwords do not match.');

    setBusy(true);
    try {
      const res = await api('/auth/register', {
        method: 'POST',
        body: { username, email, password },
      });
      if (res.status === 201) {
        navigate('/login');
      } else if (res.status === 400) {
        setMessage(typeof res.error === 'string' ? res.error : 'Invalid input.');
      } else if (res.status === 409) {
        setMessage('Username or email already exists.');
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
      <h2>Register</h2>
      <form onSubmit={handleSubmit}>
        <label>Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        <label>Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <label>Confirm password</label>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <button type="submit" disabled={busy}>{busy ? 'Creating...' : 'Register'}</button>
      </form>
      {message && <p className="error">{message}</p>}
      <p>Already registered? <Link to="/login">Login</Link></p>
    </div>
  );
}