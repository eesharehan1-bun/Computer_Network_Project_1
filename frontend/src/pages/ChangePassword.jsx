import { useState } from 'react';
import { api } from '../api';

export default function ChangePassword() {
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState({ text: '', ok: false });

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage({ text: '', ok: false });
    if (newPassword.length < 8) return setMessage({ text: 'New password must be at least 8 characters.', ok: false });
    if (newPassword !== confirm) return setMessage({ text: 'Passwords do not match.', ok: false });

    const res = await api('/auth/change-password', {
      method: 'POST',
      body: { old_password: oldPassword, new_password: newPassword },
    });
    if (res.status === 200) {
      setMessage({ text: 'Password changed.', ok: true });
      setOld(''); setNew(''); setConfirm('');
    } else if (res.status === 400) {
      setMessage({ text: typeof res.error === 'string' ? res.error : 'Invalid input.', ok: false });
    } else if (res.status === 401) {
      setMessage({ text: 'Old password is incorrect or session expired.', ok: false });
    } else {
      setMessage({ text: `Server error (${res.status}).`, ok: false });
    }
  }

  return (
    <div className="card">
      <h2>Change Password</h2>
      <form onSubmit={handleSubmit}>
        <label>Old password</label>
        <input type="password" value={oldPassword} onChange={(e) => setOld(e.target.value)} required />
        <label>New password</label>
        <input type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} required />
        <label>Confirm new password</label>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <button type="submit">Change password</button>
      </form>
      {message.text && <p className={message.ok ? 'success' : 'error'}>{message.text}</p>}
    </div>
  );
}