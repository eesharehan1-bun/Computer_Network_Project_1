import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Admin() {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState('');

  async function load() {
    const res = await api('/admin/events');
    if (res.status === 200) setRows(res.data || []);
    else if (res.status === 403) setMessage('403 Forbidden: admin access required.');
    else if (res.status === 401) setMessage('401 Unauthorized: please log in.');
    else setMessage(`Error ${res.status}.`);
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <h2>Admin: all registrations</h2>
      {message && <p className="error">{message}</p>}
      <table>
        <thead>
          <tr><th>ID</th><th>Owner</th><th>Team</th><th>Member</th><th>Event</th><th>Phone</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td><td>{r.owner}</td><td>{r.team_name}</td>
              <td>{r.member_name}</td><td>{r.event_name}</td><td>{r.phone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}