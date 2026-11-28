// Layout.jsx
import { Link, Outlet } from 'react-router-dom';
import "./App.css";

function Layout() {
  return (
    <div className="layout">
      <nav className="sidebar">
        <h2>🔮 Dashboard</h2>
        <ul>
          <li><Link to="/">Sales Overview</Link></li>
          <li><Link to="/forecast">Forecast Explorer</Link></li>
          <li><Link to="/anomalies">Anomaly Report</Link></li>
          <li><Link to="/segments">Demand Segments</Link></li>
        </ul>
      </nav>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
