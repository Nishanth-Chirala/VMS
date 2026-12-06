import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io } from "socket.io-client";
import AppLayout from "./components/AppLayout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ActivityPage } from "./pages/ActivityPage";
import { DashboardPage } from "./pages/DashBoard";
import { DepartmentsPage } from "./pages/DepartmentsPage";
import { InvitationPage } from "./pages/InvitationPage";
import { LoginPage } from "./pages/LoginPage";
import { NewVisitPage } from "./pages/NewVisitPage";
import { ReportsPage } from "./pages/ReportsPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { ScanPage } from "./pages/ScanPage";
import { StaffPage } from "./pages/StaffPage";
import { StaffSignupPage } from "./pages/StaffSignupPage";
import { VisitsPage } from "./pages/Visit";
import { PassPage, RegisterPage, TrackPage } from "./pages/PublicPages";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 20000, refetchOnWindowFocus: false, retry: 1 } }
});

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading your workspace…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/app" replace />;
  return children;
}

function SocketUpdates() {
  const { user } = useAuth();
  const client = useQueryClient();
  useEffect(() => {
    const token = localStorage.getItem("vms-token");
    if (!user || !token) return undefined;
    const socketUrl = import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? window.location.origin : "http://localhost:3000");
    const socket = io(socketUrl, { auth: { token }, transports: ["websocket", "polling"] });
    socket.on("visit:changed", () => {
      client.invalidateQueries({ queryKey: ["visits"] });
      client.invalidateQueries({ queryKey: ["dashboard"] });
    });
    return () => socket.disconnect();
  }, [user, client]);
  return null;
}

function AppRoutes() {
  const { user } = useAuth();
  return <>
    <SocketUpdates />
    <Routes>
      <Route path="/" element={<Navigate to="/register" replace />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/track/:token" element={<TrackPage />} />
      <Route path="/pass/:token" element={<PassPage />} />
      <Route path="/login" element={user ? <Navigate to="/app" replace /> : <LoginPage />} />
      <Route path="/staff-signup" element={user ? <Navigate to="/app" replace /> : <StaffSignupPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/app" element={<Protected><AppLayout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="new-visit" element={<NewVisitPage />} />
        <Route path="visits" element={<VisitsPage />} />
        <Route path="approvals" element={<Protected roles={["admin", "employee"]}><VisitsPage approvalsOnly /></Protected>} />
        <Route path="scan" element={<Protected roles={["security"]}><ScanPage /></Protected>} />
        <Route path="invitations" element={<Protected roles={["admin", "employee"]}><InvitationPage /></Protected>} />
        <Route path="staff" element={<Protected roles={["admin"]}><StaffPage /></Protected>} />
        <Route path="departments" element={<Protected roles={["admin"]}><DepartmentsPage /></Protected>} />
        <Route path="reports" element={<Protected roles={["admin"]}><ReportsPage /></Protected>} />
        <Route path="activity" element={<Protected roles={["admin"]}><ActivityPage /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to={user ? "/app" : "/register"} replace />} />
    </Routes>
  </>;
}

export default function App() {
  return <QueryClientProvider client={queryClient}><AuthProvider><BrowserRouter><AppRoutes /></BrowserRouter></AuthProvider></QueryClientProvider>;
}
