import { useEffect, useState } from 'react';
import { api } from '../api';

const EVENTS = ['Hackathon', 'Quiz Competition', 'Robotics Challenge', 'Gaming Tournament', 'Workshop'];

export default function Events() {
  const [form, setForm] = useState({ team_name: '', member_name: '', event_name: EVENTS[0], phone: '' });
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function load() {
    const res = await api('/events');
    if (res.status === 200) setRows(res.data || []);
    else if (res.status === 401) window.location.href = '/login';
    else setMessage({ text: `Could not load registrations (${res.status}).`, ok: false });
  }

  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage({ text: '', ok: false });
    setBusy(true);
    try {
      const res = await api('/events', { method: 'POST', body: form });
      if (res.status === 201) {
        setMessage({ text: 'Registration saved.', ok: true });
        setForm({ team_name: '', member_name: '', event_name: EVENTS[0], phone: '' });
        load();
      } else if (res.status === 400) {
        setMessage({ text: typeof res.error === 'string' ? res.error : 'Invalid input.', ok: false });
      } else if (res.status === 401) {
        setMessage({ text: 'Session expired. Please log in again.', ok: false });
      } else if (res.status === 429) {
        setMessage({ text: 'Too many requests. Slow down.', ok: false });
      } else {
        setMessage({ text: `Server error (${res.status}).`, ok: false });
      }
    } catch {
      setMessage({ text: 'Cannot reach the server.', ok: false });
    }
    setBusy(false);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this registration?')) return;
    const res = await api(`/events/${id}`, { method: 'DELETE' });
    if (res.status === 200 || res.status === 204) load();
    else if (res.status === 403) setMessage({ text: 'You are not allowed to delete this.', ok: false });
    else if (res.status === 404) setMessage({ text: 'Registration not found.', ok: false });
    else setMessage({ text: `Delete failed (${res.status}).`, ok: false });
  }

  return (
    <div>
      <div className="card">
        <h2>Event Registration</h2>
        <form onSubmit={handleSubmit}>
          <label>Team name</label>
          <input name="team_name" value={form.team_name} onChange={update} required maxLength={60} />
          <label>Member name</label>
          <input name="member_name" value={form.member_name} onChange={update} required maxLength={60} />
          <label>Event</label>
          <select name="event_name" value={form.event_name} onChange={update}>
            {EVENTS.map((ev) => <option key={ev}>{ev}</option>)}
          </select>
          <label>Phone (stored encrypted)</label>
          <input name="phone" value={form.phone} onChange={update} required pattern="[0-9+\- ]{7,15}" title="7 to 15 digits" />
          <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Register'}</button>
        </form>
        {message.text && <p className={message.ok ? 'success' : 'error'}>{message.text}</p>}
      </div>

      <h3>Stored registrations</h3>
      <table>
        <thead>
          <tr><th>ID</th><th>Team</th><th>Member</th><th>Event</th><th>Phone</th><th></th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan="6">No registrations yet.</td></tr>}
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.team_name}</td>
              <td>{r.member_name}</td>
              <td>{r.event_name}</td>
              <td>{r.phone}</td>
              <td><button onClick={() => handleDelete(r.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}