// src/pages/LoginPage.jsx
import React, { useState, useEffect } from "react";
import logo from "../../assets/authencation/Logo.png";
import backgroundLogin from "../../assets/authencation/background_login.PNG";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { useToast } from "../../components/Toast";
import { useNavigate } from "react-router-dom";
import api from "../../utils/axiosConfig";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    // Unconditionally remove legacy stored password
    localStorage.removeItem("rememberPassword");

    // Check panel-specific Remember Me preferences
    let userEmail = localStorage.getItem("iwf_user_remember_email");
    const userRemember = localStorage.getItem("iwf_user_remember_me");

    // Safe migration: only migrate if ownership by a non-admin user is reliably established
    if (!userEmail && userRemember !== "false") {
      const legacyEmail = localStorage.getItem("rememberEmail");
      const legacyRemember = localStorage.getItem("rememberMe");
      if (legacyRemember === "true" && legacyEmail) {
        try {
          const cachedUser = JSON.parse(localStorage.getItem("user") || "null");
          const role = (cachedUser?.role || "").toLowerCase().replace(/[\s-]/g, "_");
          if (
            cachedUser?.email &&
            cachedUser.email.toLowerCase() === legacyEmail.toLowerCase() &&
            !["superadmin", "admin", "super_admin"].includes(role)
          ) {
            userEmail = legacyEmail;
            localStorage.setItem("iwf_user_remember_email", legacyEmail);
            localStorage.setItem("iwf_user_remember_me", "true");
            localStorage.removeItem("rememberEmail");
            localStorage.removeItem("rememberMe");
          }
        } catch {
          // If ambiguous or unparseable, do not migrate
        }
      }
    }

    if (userRemember === "true" || (userEmail && userRemember !== "false")) {
      setEmail(userEmail || "");
      setRemember(true);
    } else {
      setEmail("");
      setRemember(false);
    }

    // Password must always be blank
    setPassword("");
  }, []);

  const validate = () => {
    let newErrors = {};

    if (!email) {
      toast.error("Email is required", {
        title: "Validation Error",
        duration: 4000,
      });

      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email address", {
        title: "Invalid Email",
        duration: 4000,
      });

      newErrors.email = "Enter valid email";
    }

    if (!password) {
      toast.error("Password is required", {
        title: "Validation Error",
        duration: 4000,
      });

      newErrors.password = "Password is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (isLoading) return;

    setIsLoading(true);

    console.log("LOGIN STARTED");

    if (!validate()) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await api.post(
        "/auth/login",
        {
          email: email.toLowerCase().trim(),
          password,
          remember_me: remember,
        },
        {
          withCredentials: true,
        }
      );

      console.log("LOGIN RESPONSE:", response.data);

      // STORE USER DATA
      if (response.data.user) {
        localStorage.setItem(
          "user",
          JSON.stringify(response.data.user)
        );
      }

      // STORE TOKENS
      if (response.data.access_token) {
        localStorage.setItem(
          "iwf_user_access_token",
          response.data.access_token
        );
      }

      if (response.data.refresh_token) {
        localStorage.setItem(
          "iwf_user_refresh_token",
          response.data.refresh_token
        );
      }

      // RESET SESSION ACTIVITY TIMESTAMP
      // eslint-disable-next-line react-hooks/purity
      localStorage.setItem(
        "iwf_user_last_activity",
        Date.now().toString()
      );

      // REMEMBER EMAIL
      if (remember) {
        localStorage.setItem("iwf_user_remember_email", email.toLowerCase().trim());
        localStorage.setItem("iwf_user_remember_me", "true");
      } else {
        localStorage.removeItem("iwf_user_remember_email");
        localStorage.removeItem("iwf_user_remember_me");
      }
      // Never store passwords; clean up legacy generic keys
      localStorage.removeItem("rememberPassword");
      localStorage.removeItem("rememberEmail");
      localStorage.removeItem("rememberMe");

      // RESET DASHBOARD INITIAL TOAST FLAG
      sessionStorage.removeItem("dashboard_toast_shown");

      // SUCCESS TOAST
      toast.success("Login Successfully! 🎉", {
        title: `Welcome back, ${
          response.data.user?.full_name ||
          response.data.user?.email ||
          "User"
        }!`,
        duration: 4000,
      });

      // NEW DEVICE ALERT
      if (response.data.is_new_device) {
        toast.info(
          "New device detected! Check your email for security alert.",
          {
            title: "🔐 Security Notice",
            duration: 6000,
            action: true,
            actionLabel: "View Details",
            onActionClick: () => {
              console.log("Security alert clicked");
            },
          }
        );
      }

      setTimeout(() => {
        navigate("/dashboard");
      }, 1500);
    } catch (error) {
      console.log("LOGIN ERROR:", error);

      const status = error.response?.status;
      const detail = error.response?.data?.detail;

      let title = "Login Failed";
      let message =
        typeof detail === "string"
          ? detail
          : "Login failed. Please try again.";

      if (
        detail === "User not found" ||
        status === 404 ||
        (typeof detail === "string" &&
          detail.toLowerCase().includes("user not found"))
      ) {
        title = "Account Not Found";
        message = "No account found with this email";
      } else if (
        detail === "Invalid password" ||
        detail === "Invalid credentials" ||
        (typeof detail === "string" &&
          detail.toLowerCase().includes("invalid password"))
      ) {
        title = "Invalid Credentials";
        message = "Incorrect password. Please try again.";
      } else if (error.request && !error.response) {
        title = "Connection Error";
        message =
          "Could not connect to the server. Please check your connection.";
      }

      // SINGLE ERROR TOAST
      toast.error(message, {
        title: title,
        duration: 4000,
        action: true,
        actionLabel: "Retry",
        onActionClick: () => {
          handleSubmit(e);
        },
      });

      setIsLoading(false);
    }
  };

  return (
 <div
  className="
    min-h-screen
    w-full
    relative
    overflow-hidden
    flex
    items-center
    justify-center
    bg-no-repeat
    bg-[length:100%_100%]
  "
  style={{
    backgroundImage: `url(${backgroundLogin})`,
  }}
>
      {/* BACKGROUND OVERLAY - keeps form readable */}
      <div className="absolute inset-0 bg-black/5" />

      {/* LOGO */}
      <div className="absolute top-4 left-4 flex items-center gap-2 z-20">
        <img
          src={logo}
          className="w-[40px] md:w-[50px] 2xl:w-[90px]"
          alt="Logo"
        />

        <h2 className="text-sm md:text-lg 2xl:text-4xl font-semibold text-white drop-shadow-md">
          Support Hub
        </h2>
      </div>

      {/* LOGIN FORM */}
 <form
  onSubmit={handleSubmit}
  className="
  relative
  z-20

  w-[calc(100%-32px)]
  max-w-[400px]
  mx-auto

  sm:w-[430px]
  md:w-[460px]

  lg:absolute
  lg:left-[6vw]
  lg:top-1/2
  lg:-translate-y-1/2
  lg:w-[36vw]
  lg:max-w-[540px]
  lg:mx-0

  xl:left-[7vw]
  xl:w-[39vw]
  xl:max-w-[620px]

  2xl:left-[7vw]
  2xl:w-[40vw]
  2xl:max-w-[680px]

  border
  border-white/40

  rounded-2xl
  md:rounded-3xl

  p-4
  sm:p-5
  md:p-5
  lg:p-6
  xl:p-7
  2xl:p-8

  bg-white/40
  backdrop-blur-md

  shadow-[0_8px_30px_rgba(0,0,0,0.20)]
"
>
        <h2 className="text-center text-2xl sm:text-2xl md:text-3xl xl:text-5xl font-bold text-gray-700">
          Welcome Back
        </h2>

        <p className="text-center text-sm sm:text-base md:text-lg xl:text-xl text-gray-900 mt-2 mb-6">
          Login to Support Hub
        </p>

        {/* EMAIL */}
        <label className="text-sm md:text-base xl:text-lg text-text-[#000000]">
          Email
        </label>

        <div className="flex items-center border rounded-full px-3 md:px-4 py-2 border-[#899CC9] md:py-3 mt-2 mb-2 bg-white/50">
          <Mail size={18} className="text-[#4F39F6] mr-2" />

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="w-full bg-transparent outline-none text-sm md:text-base xl:text-lg"
            disabled={isLoading}
          />
        </div>

        {errors.email && (
          <p className="text-red-600 flex gap-2 items-center text-sm truncate">
            <span className="w-4 h-4 flex items-center justify-center bg-red-600 text-white rounded-full text-sm">
              !
            </span>

            {errors.email}
          </p>
        )}

        {/* PASSWORD */}
        <label className="mt-3 block text-sm md:text-base xl:text-lg text-[#000000];
">
          Password
        </label>

        <div className="flex items-center text-black rounded-full px-3 md:px-4 py-2 md:py-3 mt-2 mb-2 border border-gray-400 bg-white/50">
          <Lock size={18} className="text-[#4F39F6] mr-2" />

          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            className="w-full bg-transparent outline-none text-sm md:text-base xl:text-lg appearance-none [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
            disabled={isLoading}
          />

          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="text-[#899CC9] ml-2 flex items-center"
            disabled={isLoading}
          >
            {showPassword ? (
              <Eye size={18} />
            ) : (
              <EyeOff size={18} className="text-[#4F39F6]" />
            )}
          </button>
        </div>

        {errors.password && (
          <p className="text-red-600 flex gap-2 items-center text-sm truncate">
            <span className="w-4 h-4 flex items-center justify-center bg-red-600 text-white rounded-full text-sm">
              !
            </span>

            {errors.password}
          </p>
        )}

        {/* REMEMBER + FORGOT */}
        <div className="flex justify-between mt-3 text-xs sm:text-sm md:text-base">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={() => setRemember(!remember)}
              disabled={isLoading}
              className="w-4 h-4"
            />

            Remember me
          </label>

          <span
            onClick={() => navigate("/forgot-password")}
            className="text-[#4E3BF6] cursor-pointer hover:underline"
          >
            Forgot Password?
          </span>
        </div>

        {/* LOGIN BUTTON */}
        <button
          type="submit"
 className="
  w-full
  h-[40px]

  mt-4
  px-5

  text-sm
  md:text-base

  rounded-[14px]

  text-white
  font-semibold

  flex
  items-center
  justify-center

  transition-all
  duration-200

  shadow-[0_5px_12px_rgba(0,0,0,0.20)]

  hover:opacity-90
  hover:scale-[1.01]
  hover:shadow-[0_7px_16px_rgba(0,0,0,0.28)]

  active:scale-[0.99]

  disabled:opacity-50
  disabled:cursor-not-allowed
"
          style={{
            background:
              "linear-gradient(90deg, #2B7FFF 0%, #4F39F6 100%)",
          }}
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-5 w-5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />

                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>

              Logging in...
            </div>
          ) : (
            "Login"
          )}
        </button>
      </form>
    </div>
  );
}
