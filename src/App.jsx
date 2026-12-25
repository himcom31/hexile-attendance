import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import Attendance from './pages/Attendance.jsx';
import Corrections from './pages/Corrections.jsx';
import Leaves from './pages/Leaves.jsx';
import Shifts from './pages/Shifts.jsx';
import Office from './pages/Office.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import EnrollPage from './pages/EnrollPage.jsx';
import CapturePage from './pages/CapturePage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/attendance" element={<Attendance />} />
          <Route path="/corrections" element={<Corrections />} />
          <Route path="/leaves" element={<Leaves />} />
          <Route path="/shifts" element={<Shifts />} />
          <Route path="/office" element={<Office />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="/enroll/:token" element={<EnrollPage />} />
      <Route path="/capture" element={<CapturePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}