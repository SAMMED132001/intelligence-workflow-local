import { Routes, Route, Navigate } from "react-router-dom";
import { ToastProvider } from "./components/Toast"; // ✅ Import ToastProvider

/* Auth Pages */
import LoginPage from "./pages/authencation/Loginpage";
import ForgotPassword from "./pages/authencation/ForgetPassword";
import ResendCode from "./pages/authencation/ResendCode";
import NewPassword from "./pages/authencation/NewPassword";

/* Dashboard Pages */
import MainLayout from "./components/MainLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/dashboard/Dashboard/Dashboard";
import AllTickets from "./pages/dashboard/Dashboard/AllTickets";
import MyTickets from "./pages/dashboard/MyTickets/MyTickets";
import NewTicket from "./pages/dashboard/NewTicket/NewTicket";
import ViewProfile from "./pages/dashboard/ViewProfile";
import ActivityHistory from "./pages/dashboard/Dashboard/ActivityHistory";
import Settings from "./pages/dashboard/Settings/Settings";
import NotificationsSection from "./pages/dashboard/Notification/Notifications";
import TicketDetails from "./pages/dashboard/MyTickets/TicketDetails";

import AssignedToMe from "./pages/dashboard/AssignedToMe/AssignedToMe";
import TaskDetails from "./pages/dashboard/AssignedToMe/TaskDetails";
import SLADashboard from "./pages/dashboard/SLADashboard";
import Reports from "./pages/dashboard/Reports";

import "./App.css";

function App() {
  return (
    <ToastProvider> {/* ✅ Wrap your routes with ToastProvider */}
      <Routes>
        {/* Default Redirect */}
        <Route path="/" element={<Navigate to="/login" />} />

        {/* ================= AUTH ================= */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/resend-code" element={<ResendCode />} />
        <Route path="/new-password" element={<NewPassword />} />

        {/* ================= DASHBOARD ================= */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="all-tickets" element={<AllTickets />} />
          <Route path="my-tickets" element={<MyTickets />} />
          <Route path="/ticket/:id" element={<TicketDetails />} />
          <Route path="new-ticket" element={<NewTicket />} />
          <Route path="/profile" element={<ViewProfile />} />
          <Route path="/activity-history" element={<ActivityHistory />} />
          <Route path="/notifications" element={<NotificationsSection />} />
          <Route path="settings" element={<Settings />} />
          <Route path="task/:id" element={<TaskDetails />} />
          <Route path="assigned" element={<AssignedToMe />} />
          <Route path="task" element={<TaskDetails />} />
          <Route path="sla" element={<SLADashboard />} />
          <Route path="reports" element={<Reports />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}

export default App;
