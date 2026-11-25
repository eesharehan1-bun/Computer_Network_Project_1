import { Link } from 'react-router-dom';

export default function Forbidden() {
  return (
    <div className="card">
      <h2>403 - Forbidden</h2>
      <p>You do not have permission to view this page.</p>
      <Link to="/events">Back to events</Link>
    </div>
  );
}