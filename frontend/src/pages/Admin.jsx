import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [regs, setRegs] = useState([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      const [u, r] = await Promise.all([api('/admin/users'), api('/registrations')]);
      if (u.status === 200) setUsers(u.data || []);
      else if (u.status === 403) setMessage('403 Forbidden: admin access required.');
      else if (u.status === 401) setMessage('401 Unauthorized: please log in.');
      else setMessage(`Error ${u.status}.`);
      if (r.status === 200) setRegs(r.data || []);
    }
    load();
  }, []);

  return (
    <div>
      <h2>Admin</h2>
      {message && <p className="error">{message}</p>}
      <h3>All users</h3>
      <table>
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}><td>{u.id}</td><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td></tr>
          ))}
        </tbody>
      </table>
      <h3>All registrations</h3>
      <table>
        <thead><tr><th>ID</th><th>User ID</th><th>Name</th><th>Event</th><th>Seats</th><th>Dietary</th></tr></thead>
        <tbody>
          {regs.map((r) => (
            <tr key={r.id}>
              <td>{r.id}</td><td>{r.user_id}</td><td>{r.full_name}</td>
              <td>{r.event_name}</td><td>{r.seats}</td><td>{r.dietary}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}