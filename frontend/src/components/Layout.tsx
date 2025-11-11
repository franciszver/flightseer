import { Link } from 'react-router-dom';
import { DISCLAIMERS } from '@flightseer/shared';
import './Layout.css';

interface LayoutProps {
  children: React.ReactNode;
  user?: any;
  signOut?: () => void;
}

export default function Layout({ children, user, signOut }: LayoutProps) {
  return (
    <div className="layout">
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-brand">
            <h1>✈️ FlightSeer</h1>
            <span className="nav-subtitle">AI-Powered Flight Scheduling</span>
          </div>
          <div className="nav-links">
            <Link to="/">Dashboard</Link>
            <Link to="/students">Students</Link>
            <Link to="/bookings">Bookings</Link>
            <Link to="/conflicts">Conflicts</Link>
            <Link to="/tfrs">TFRs</Link>
          </div>
          <div className="nav-user">
            {user && (
              <>
                <span>{user.username}</span>
                <button onClick={signOut} className="secondary">
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      <div className="disclaimer-banner">
        <div className="container">
          <strong>⚠️ Important:</strong> {DISCLAIMERS.LONG}
        </div>
      </div>

      <main className="main-content">
        <div className="container">{children}</div>
      </main>

      <footer className="footer">
        <div className="container">
          <p>© 2024 FlightSeer. All rights reserved.</p>
          <p className="footer-disclaimer">
            FlightSeer provides informational updates only. Always verify with official FAA and
            weather sources.
          </p>
        </div>
      </footer>
    </div>
  );
}

