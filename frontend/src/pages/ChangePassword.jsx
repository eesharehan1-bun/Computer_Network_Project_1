import { useState } from 'react';
import { api } from '../api';

export default function ChangePassword() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage({ text: '', ok: false });
    if (newPassword.length < 8) {
      return setMessage({ text: 'New password must be at least 8 characters.', ok: false });
    }
    if (newPassword !== confirm) {
      return setMessage({ text: 'Passwords do not match.', ok: false });
    }

    setBusy(true);
    try {
      const res = await api('/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      if (res.status === 200) {
        setMessage({ text: 'Password changed.', ok: true });
        setCurrent(''); setNew(''); setConfirm('');
      } else if (res.status === 400) {
        setMessage({ text: res.error || 'Invalid input.', ok: false });  // wrong current password is 400
      } else if (res.status === 401) {
        setMessage({ text: 'Session expired. Please log in again.', ok: false });
      } else {
        setMessage({ text: `Server error (${res.status}).`, ok: false });
      }
    } catch {
      setMessage({ text: 'Cannot reach the server.', ok: false });
    }
    setBusy(false);
  }

  return (
    <div className="card">
      <h2>Change Password</h2>
      <form onSubmit={handleSubmit}>
        <label>Current password</label>
        <input type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required />
        <label>New password</label>
        <input type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} required />
        <label>Confirm new password</label>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Change password'}</button>
      </form>
      {message.text && <p className={message.ok ? 'success' : 'error'}>{message.text}</p>}
    </div>
  );
}