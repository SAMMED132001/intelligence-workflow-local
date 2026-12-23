import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import api from "../utils/axiosConfig";
import useSessionTimeout from "../hooks/useSessionTimeout";
import SessionWarningModal from "./SessionWarningModal";

const CHANNEL_NAME = "iwf_user_auth_channel";
const LOGOUT_EVENT_KEY = "iwf_user_logout_event";

export default function ProtectedRoute({ children }) {
  const location = useLocation();

  const [isVerified, setIsVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { showWarning, countdown, extendSession, logoutNow } = useSessionTimeout(isVerified);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      try {
        // The backend may keep the token only in an HttpOnly cookie, so verify
        // with the server instead of treating localStorage as the source of truth.
        const response = await api.get("/auth/me", {
          withCredentials: true,
        });

        if (response.data) {
          localStorage.setItem("user", JSON.stringify(response.data));
          if (active) {
            setIsVerified(true);
            setIsLoading(false);
          }
        } else {
          throw new Error("Invalid session response");
        }
      } catch (error) {
        console.error(
          "Session verification failed:",
          error.response?.status,
          error.response?.data
        );

        localStorage.removeItem("iwf_user_access_token");
        localStorage.removeItem("iwf_user_refresh_token");
        localStorage.removeItem("user");

        if (active) {
          setIsVerified(false);
          setIsLoading(false);
        }
      }
    };

    verifySession();

    // Multi-tab logout listener via storage events
    const handleStorageChange = (e) => {
      if (
        e.key === null || // Triggered when localStorage.clear() is called
        e.key === LOGOUT_EVENT_KEY ||
        ((e.key === "iwf_user_access_token" || e.key === "user") && !e.newValue)
      ) {
        if (active) {
          setIsVerified(false);
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);

    // Multi-tab logout listener via BroadcastChannel
    let broadcastChannel = null;
    if ("BroadcastChannel" in window) {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.onmessage = (event) => {
        if (event.data?.type === "LOGOUT") {
          if (active) {
            setIsVerified(false);
          }
        }
      };
    }

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorageChange);
      if (broadcastChannel) {
        broadcastChannel.close();
      }
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fb] text-gray-500 dark:bg-[#101828] dark:text-slate-400">
        Verifying session...
      </div>
    );
  }

  if (!isVerified) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  return (
    <>
      <SessionWarningModal
        isOpen={showWarning}
        countdown={countdown}
        onContinue={extendSession}
        onLogout={logoutNow}
      />
      {children}
    </>
  );
}
