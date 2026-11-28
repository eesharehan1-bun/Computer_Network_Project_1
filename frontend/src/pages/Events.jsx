import { useEffect, useState } from 'react';
import { api } from '../api';

const EVENTS = ['Tech Talk', 'Career Fair', 'Sports Day', 'Cultural Night'];
const DIETARY = ['none', 'vegetarian', 'halal', 'vegan'];
const EMPTY = { full_name: '', event_name: EVENTS[0], seats: 1, dietary: 'none', cnic: '' };

export default function Events() {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function load() {
    const res = await api('/registrations');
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
      const payload = { ...form, seats: Number(form.seats) };
      const res = editingId
        ? await api(`/registrations/${editingId}`, { method: 'PUT', body: payload })
        : await api('/registrations', { method: 'POST', body: payload });
      if (res.status === 200 || res.status === 201) {
        setMessage({ text: editingId ? 'Registration updated.' : 'Registration saved.', ok: true });
        setForm(EMPTY);
        setEditingId(null);
        load();
      } else if (res.status === 400) {
        setMessage({ text: res.error || 'Invalid input.', ok: false });
      } else if (res.status === 401) {
        setMessage({ text: 'Session expired. Please log in again.', ok: false });
      } else if (res.status === 403) {
        setMessage({ text: 'You are not allowed to change this registration.', ok: false });
      } else if (res.status === 404) {
        setMessage({ text: 'Registration not found.', ok: false });
      } else {
        setMessage({ text: `Server error (${res.status}).`, ok: false });
      }
    } catch {
      setMessage({ text: 'Cannot reach the server.', ok: false });
    }
    setBusy(false);
  }

  function startEdit(r) {
    setEditingId(r.id);
    setForm({ full_name: r.full_name, event_name: r.event_name, seats: r.seats, dietary: r.dietary, cnic: r.cnic });
    window.scrollTo(0, 0);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this registration?')) return;
    const res = await api(`/registrations/${id}`, { method: 'DELETE' });
    if (res.status === 200) load();
    else if (res.status === 403) setMessage({ text: 'You are not allowed to delete this.', ok: false });
    else if (res.status === 404) setMessage({ text: 'Registration not found.', ok: false });
    else setMessage({ text: `Delete failed (${res.status}).`, ok: false });
  }

  return (
    <div>
      <div className="card">
        <h2>{editingId ? `Edit registration #${editingId}` : 'Event Registration'}</h2>
        <form onSubmit={handleSubmit}>
          <label>Full name</label>
          <input name="full_name" value={form.full_name} onChange={update} required maxLength={50} />
          <label>Event</label>
          <select name="event_name" value={form.event_name} onChange={update}>
            {EVENTS.map((ev) => <option key={ev}>{ev}</option>)}
          </select>
          <label>Seats (1-4)</label>
          <input name="seats" type="number" min="1" max="4" value={form.seats} onChange={update} required />
          <label>Dietary preference</label>
          <select name="dietary" value={form.dietary} onChange={update}>
            {DIETARY.map((d) => <option key={d}>{d}</option>)}
          </select>
          <label>CNIC, 13 digits (stored encrypted)</label>
          <input name="cnic" value={form.cnic} onChange={update} required
                 pattern="[0-9\- ]{13,15}" title="13 digits, dashes allowed" />
          <button type="submit" disabled={busy}>
            {busy ? 'Saving...' : editingId ? 'Update' : 'Register'}
          </button>
          {editingId && <button type="button" onClick={cancelEdit}>Cancel edit</button>}
        </form>
        {message.text && <p className={message.ok ? 'success' : 'error'}>{message.text}</p>}
      </div>

      <h3>Stored registrations</h3>
      <table>
        <thead>
          <tr><th>ID</th><th>Name</th><th>Event</th><th>Seats</th><th>Dietary</th><th>CNIC</th><th></th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan="7">No registrations yet.</td></tr>}
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td>
              <td>{r.full_name}</td>
              <td>{r.event_name}</td>
              <td>{r.seats}</td>
              <td>{r.dietary}</td>
              <td>{r.cnic}</td>
              <td>
                <button onClick={() => startEdit(r)}>Edit</button>{' '}
                <button onClick={() => handleDelete(r.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}