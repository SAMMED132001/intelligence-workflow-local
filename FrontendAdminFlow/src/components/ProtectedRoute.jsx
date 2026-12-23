import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import api from "../utils/axiosConfig";
import useSessionTimeout from "../hooks/useSessionTimeout";

export default function ProtectedRoute({ children }) {
  const location = useLocation();


  const [isVerified, setIsVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  useSessionTimeout(isVerified);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      try {
        const response = await api.get("/admin/auth/me", {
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
        

        localStorage.removeItem("iwf_admin_access_token");
        localStorage.removeItem("iwf_admin_refresh_token");
        localStorage.removeItem("user");

        if (active) {
          setIsVerified(false);
          setIsLoading(false);
        }
      }
    };

    verifySession();

    const handleStorageChange = (e) => {
      if ((e.key === "user" || e.key === null) && !e.newValue) {
        if (active) {
          setIsVerified(false);
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorageChange);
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

  return children;
}
