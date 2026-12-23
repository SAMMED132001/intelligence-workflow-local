import { useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/axiosConfig";

const TIMEOUT_KEY = "iwf_admin_session_timeout_hours";
const HOUR_MS = 60 * 60 * 1000;
const STORAGE_KEY = "iwf_admin_last_activity";

// ProtectedRoute and MainLayout share one inactivity monitor.
let monitorUsers = 0;
let stopMonitor = null;
const releaseMonitor = () => {
  monitorUsers -= 1;
  if (monitorUsers === 0) {
    stopMonitor?.();
    stopMonitor = null;
  }
};

export default function useSessionTimeout(enabled = true) {
  const navigate = useNavigate();
  const lastUpdateRef = useRef(0);
  const lastActivityRef = useRef(0);
  const timeoutRef = useRef(null);
  const loggingOutRef = useRef(false);

  const handleLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    try {
      await api.post("/admin/auth/logout");
    } catch (e) {
      
    } finally {
      // Clear admin user storage while preserving Remember Me preferences
      localStorage.removeItem("iwf_admin_access_token");
      localStorage.removeItem("iwf_admin_refresh_token");
      localStorage.removeItem("user");
      localStorage.removeItem("iwf_admin_session_timeout_hours");
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.clear();

      // Redirect to login page
      if (window.location.pathname !== "/login") {
        navigate("/login", { replace: true, state: { sessionExpired: true } });
      }
    }
  }, [navigate]);

  useEffect(() => {
    if (!enabled) return;
    monitorUsers += 1;
    if (monitorUsers > 1) return releaseMonitor;
    loggingOutRef.current = false;
    timeoutRef.current = null;
    let active = true;
    const applyTimeout = (value) => {
      const hours = Number(value);
      if (Number.isInteger(hours) && hours >= 1 && hours <= 24) {
        timeoutRef.current = hours * HOUR_MS;
      }
    };
    const handleTimeoutChange = (event) => applyTimeout(event.detail);
    window.addEventListener("admin-session-timeout-changed", handleTimeoutChange);
    const loadTimeout = async () => {
      try {
        const response = await api.get("/admin/settings/security");
        if (active) applyTimeout(response.data.sessionTimeout);
      } catch (error) {
        
      } finally {
        if (active && timeoutRef.current === null) {
          applyTimeout(localStorage.getItem(TIMEOUT_KEY));
          if (timeoutRef.current === null) applyTimeout(8);
        }
      }
    };
    loadTimeout();
    const settingsIntervalId = setInterval(loadTimeout, 60000);

    // Initialize activity timestamp if not set
    const storedTime = localStorage.getItem(STORAGE_KEY);
    if (!storedTime || !Number.isFinite(Number(storedTime))) {
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
    }
    lastActivityRef.current = Number(localStorage.getItem(STORAGE_KEY));

    const resetInactivityTimer = () => {
      const now = Date.now();
      const previous = Math.max(lastActivityRef.current, Number(localStorage.getItem(STORAGE_KEY)) || 0);
      if (timeoutRef.current !== null && previous > 0 &&
          now - previous >= timeoutRef.current) {
        handleLogout();
        return;
      }
      if (loggingOutRef.current) return;
      lastActivityRef.current = now;
      // Throttle updates to localStorage to once every 2 seconds
      if (now - lastUpdateRef.current > 2000) {
        lastUpdateRef.current = now;
        localStorage.setItem(STORAGE_KEY, now.toString());
      }
    };

    // Events to track user activity
    const activityEvents = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    activityEvents.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer, { passive: true, capture: true });
    });

    // Check interval every 5 seconds
    const intervalId = setInterval(() => {
      const lastActivity = Math.max(
        lastActivityRef.current,
        Number(localStorage.getItem(STORAGE_KEY)) || Date.now()
      );
      const elapsed = Date.now() - lastActivity;

      if (timeoutRef.current !== null && elapsed >= timeoutRef.current) {
        handleLogout();
      }
    }, 5000);

    // Multi-tab logout sync
    const handleStorageChange = (e) => {
      if (e.key === TIMEOUT_KEY) applyTimeout(e.newValue);
      if ((e.key === "user" || e.key === null) && !e.newValue) {
        if (window.location.pathname !== "/login") {
          navigate("/login", { replace: true });
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);

    stopMonitor = () => {
      active = false;
      clearInterval(settingsIntervalId);
      window.removeEventListener("admin-session-timeout-changed", handleTimeoutChange);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer, true);
      });
      clearInterval(intervalId);
      window.removeEventListener("storage", handleStorageChange);
    };
    return releaseMonitor;
  }, [enabled, handleLogout, navigate]);
}
