import { useState, useEffect, useRef } from "react";
import {
  Outlet,
  useLocation,
  Navigate
} from "react-router-dom";

import Topbar from "./Topbar";
import Sidebar from "./Sidebar";
import api from "../../utils/axiosConfig";
import useSessionTimeout from "../../hooks/useSessionTimeout";

function MainLayout() {

  const [collapsed, setCollapsed] = useState(window.innerWidth < 1024);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  useSessionTimeout(isAuthenticated);

  useEffect(() => {

    const checkAuth = async () => {
      try {
        const response = await api.get("/admin/auth/me");
        if (response.data) {
          setIsAuthenticated(true);
          localStorage.setItem("user", JSON.stringify(response.data));
        } else {
          setIsAuthenticated(false);
        }
      } catch (error) {
        setIsAuthenticated(false);
      } finally {
        setIsCheckingAuth(false);
      }
    };
    checkAuth();
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setCollapsed(window.innerWidth < 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const location = useLocation();

  // ref for main scroll container
  const mainRef = useRef(null);

  // scroll to top on route change
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({
        top: 0,
        behavior: "smooth", // remove if you want instant
      });
    }
  }, [location.pathname]);

  // Verify the HttpOnly cookie session before rendering protected content.
  if (isCheckingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f5f7fb] dark:bg-[#0B1120]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen bg-[#f5f7fb] dark:bg-[#0F172A] overflow-hidden">

      {/* TOPBAR */}
      <Topbar />

      <div className="flex w-full pt-[72px]">

        {/* SIDEBAR */}
        <Sidebar
          collapsed={collapsed}
          setCollapsed={setCollapsed}
        />

        {/* MAIN CONTENT */}
        <main
          ref={mainRef}
          className={`
            flex-1
            min-w-0 px-4 md:px-[34.02px]
            overflow-y-auto
            bg-[#f5f7fb]
            dark:bg-[#0F172A]
            transition-all duration-300
            smooth-scroll hide-scrollbar
            ${collapsed ? "ml-[70px] md:ml-[90px]" : "ml-[70px] md:ml-[90px] lg:ml-[280px]"}
          `}
          style={{
            paddingTop: "25.52px",
          }}
        >
          <Outlet />
        </main>

      </div>
    </div>
  );
}

export default MainLayout;
