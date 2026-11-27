import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import Customer from './client/Customer.jsx';
import './index.css';

// Charts are heavy, so the customer's phone never downloads them.
const Dashboard = lazy(() => import('./client/Dashboard.jsx'));

const isDashboard = window.location.pathname.startsWith('/dashboard');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isDashboard ? (
      <Suspense fallback={<p className="p-8">Loading dashboard…</p>}>
        <Dashboard />
      </Suspense>
    ) : (
      <Customer />
    )}
  </StrictMode>,
);
