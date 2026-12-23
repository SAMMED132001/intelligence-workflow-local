import { Routes, Route, Navigate } from "react-router-dom";

/* Auth */
import Login from "./pages/authencation/AdminLogin";

import ProtectedRoute from "./components/ProtectedRoute";

/* Layout */
import MainLayout from "./pages/Dashboard/MainLayout";

import ScrollToTop from './components/ScrollToTop';
import { ToastProvider } from './components/toast';

/* Pages */
import Dashboard from "./pages/Dashboard/Dashboard";
import AdminProfile from "./pages/Dashboard/AdminProfile";
import Usermanagement from "./pages/Dashboard/Usermanagement";
import TicketManagement from "./pages/Dashboard/TicketManagement";
import TeamManagement from "./pages/Dashboard/TeamManagement";
import Workflowmanagement from "./pages/Dashboard/Workflowmanagement";
import RolePermissionsManager from "./pages/Dashboard/RolePermissions";
import NotificationsPage from "./pages/Dashboard/Notifications";
import AdminSetting from "./pages/Dashboard/AdminSettings";
import Orchestration from "./pages/dashboard/Orchestration";
import MonitoringAndAnalytics from "./pages/Dashboard/MonitoringAndAnalytics";
import Newworkflow from "./pages/Dashboard/Newworkflow";
import AiInsights from "./pages/Dashboard/AiInsights";
import DepartmentManagement from './pages/Dashboard/DepartmentManagement';
// ✅ CHANGE: Import ProjectManagement instead of Projects
import ProjectManagement from "./pages/Dashboard/ProjectManagement";

import "./App.css";

function App() {
  return (
    <>
      <ToastProvider />
      <ScrollToTop />
      <Routes>
        {/* LOGIN */}
        <Route
          index
          element={<Navigate to="/login" />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        {/* DASHBOARD */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="users" element={<Usermanagement />} />
          <Route path="ticket" element={<TicketManagement />} />
          <Route path="team" element={<TeamManagement />} />
          <Route path="notification" element={<NotificationsPage />} />
          <Route path="work" element={<Workflowmanagement />} />
          <Route path="role" element={<RolePermissionsManager />} />
          <Route path="settings" element={<AdminSetting />} />
          <Route path="orchestration" element={<Orchestration />} />
          <Route path="M&A" element={<MonitoringAndAnalytics />} />
          <Route path="new-workflow" element={<Newworkflow />} />
          <Route path="ai" element={<AiInsights />} />
          
          {/* ✅ Department Management */}
          <Route path="departments" element={<DepartmentManagement />} />
          
          {/* ✅ Project Management - Use ProjectManagement component */}
          <Route path="projects" element={<ProjectManagement />} />
        </Route>

        {/* FALLBACK */}
        <Route
          path="*"
          element={<Navigate to="/login" />}
        />
      </Routes>
    </>
  );
}

export default App;