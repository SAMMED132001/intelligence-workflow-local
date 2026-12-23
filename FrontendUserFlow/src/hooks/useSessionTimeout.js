import { useEffect, useRef, useCallback, useState } from "react";
import api from "../utils/axiosConfig";

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes total timeout
const WARNING_DURATION_MS = 2 * 60 * 1000; // 2 minutes warning duration
const WARNING_THRESHOLD_MS = INACTIVITY_TIMEOUT_MS - WARNING_DURATION_MS; // 28 minutes inactivity trigger
const STORAGE_KEY = "iwf_user_last_activity";
const LOGOUT_EVENT_KEY = "iwf_user_logout_event";
const CHANNEL_NAME = "iwf_user_auth_channel";

export default function useSessionTimeout(isAuthenticated = false) {
  const lastUpdateRef = useRef(0);
  const warningRef = useRef(false);
  const loggingOutRef = useRef(false);
  const [showWarning, setShowWarning] = useState(false);
  const [countdown, setCountdown] = useState(120);

  const handleLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    try {
      // Notify other open tabs via BroadcastChannel
      if ("BroadcastChannel" in window) {
        const bc = new BroadcastChannel(CHANNEL_NAME);
        bc.postMessage({ type: "LOGOUT" });
        bc.close();
      }
      localStorage.setItem(LOGOUT_EVENT_KEY, Date.now().toString());

      await api.post("/auth/logout", {}, { timeout: 10000 });
    } catch (e) {
      console.warn("Logout request failed during session timeout:", e);
    } finally {
      // Clear all authentication data while preserving Remember Me preferences
      localStorage.removeItem("iwf_user_access_token");
      localStorage.removeItem("iwf_user_refresh_token");
      localStorage.removeItem("user");
      localStorage.removeItem("rememberedUsername");
      localStorage.removeItem("userStatus");
      localStorage.removeItem("userPreferencesOwner");
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LOGOUT_EVENT_KEY);
      sessionStorage.clear();

      setShowWarning(false);

      // Redirect to login page
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
  }, []);

  const extendSession = useCallback(() => {
    if (!isAuthenticated || loggingOutRef.current) return;
    const now = Date.now();
    const lastActivity = Number(localStorage.getItem(STORAGE_KEY));
    if (lastActivity > 0 && now - lastActivity >= INACTIVITY_TIMEOUT_MS) {
      handleLogout();
      return;
    }
    lastUpdateRef.current = now;
    warningRef.current = false;
    localStorage.setItem(STORAGE_KEY, now.toString());
    setShowWarning(false);
    setCountdown(Math.floor(WARNING_DURATION_MS / 1000));
  }, [handleLogout, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    // Initialize activity timestamp on hook mount
    const now = Date.now();
    lastUpdateRef.current = now;
    const storedTime = localStorage.getItem(STORAGE_KEY);
    if (!storedTime || !Number.isFinite(Number(storedTime)) || Number(storedTime) <= 0 || Number(storedTime) > now) {
      localStorage.setItem(STORAGE_KEY, now.toString());
    }

    const resetInactivityTimer = () => {
      // Don't auto-reset while warning modal is open unless user clicks Continue Session
      if (warningRef.current || loggingOutRef.current) return;

      const currentTime = Date.now();
      const lastActivity = Number(localStorage.getItem(STORAGE_KEY));
      // Input arriving before the next interval must not erase a due warning.
      if (currentTime - lastActivity >= WARNING_THRESHOLD_MS) {
        checkSession();
        return;
      }
      if (currentTime - lastUpdateRef.current > 2000) {
        lastUpdateRef.current = currentTime;
        localStorage.setItem(STORAGE_KEY, currentTime.toString());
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
      window.addEventListener(event, resetInactivityTimer, { passive: true });
    });

    // Check interval every second
    const checkSession = () => {
      if (loggingOutRef.current) return;

      const lastActivity = parseInt(
        localStorage.getItem(STORAGE_KEY) || Date.now().toString(),
        10
      );
      const elapsed = Date.now() - lastActivity;

      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        console.warn("Session expired due to 30 minutes of inactivity.");
        handleLogout();
      } else if (elapsed >= WARNING_THRESHOLD_MS) {
        const remainingMs = INACTIVITY_TIMEOUT_MS - elapsed;
        const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
        warningRef.current = true;
        setShowWarning(true);
        setCountdown(remainingSeconds);
      } else {
        if (warningRef.current) {
          warningRef.current = false;
          setShowWarning(false);
        }
      }
    };
    // Check immediately and when a suspended/background tab becomes visible.
    checkSession();
    const intervalId = setInterval(checkSession, 1000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") checkSession();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", checkSession);

    // Multi-tab logout sync listener via Storage Event
    const handleStorageChange = (e) => {
      if (
        e.key === null || // Triggered when localStorage.clear() is called in another tab
        e.key === LOGOUT_EVENT_KEY ||
        ((e.key === "iwf_user_access_token" || e.key === "user") && !e.newValue)
      ) {
        console.warn("Logout detected from another tab via storage event.");
        localStorage.removeItem("iwf_user_access_token");
        localStorage.removeItem("iwf_user_refresh_token");
        localStorage.removeItem("user");
        localStorage.removeItem(STORAGE_KEY);
        sessionStorage.clear();
        setShowWarning(false);

        if (window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
      } else if (e.key === STORAGE_KEY && e.newValue) {
        checkSession();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Multi-tab logout sync listener via BroadcastChannel
    let broadcastChannel = null;
    if ("BroadcastChannel" in window) {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.onmessage = (event) => {
        if (event.data?.type === "LOGOUT") {
          console.warn("Logout detected from another tab via BroadcastChannel.");
          localStorage.removeItem("iwf_user_access_token");
          localStorage.removeItem("iwf_user_refresh_token");
          localStorage.removeItem("user");
          localStorage.removeItem(STORAGE_KEY);
          sessionStorage.clear();
          setShowWarning(false);

          if (window.location.pathname !== "/login") {
            window.location.replace("/login");
          }
        }
      };
    }

    return () => {
      activityEvents.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("storage", handleStorageChange);
      if (broadcastChannel) {
        broadcastChannel.close();
      }
    };
  }, [handleLogout, isAuthenticated]);

  return {
    showWarning,
    countdown,
    extendSession,
    logoutNow: handleLogout,
  };
}
