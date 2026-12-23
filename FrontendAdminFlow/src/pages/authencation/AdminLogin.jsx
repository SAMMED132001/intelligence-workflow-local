import React, { useState, useEffect } from "react";
import logo from "../../assets/authencation/Logo.png";
import backgroundLogin from "../../assets/authencation/background_login.PNG";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import toast from "../../components/toast";
import { useNavigate } from "react-router-dom";
import api from "../../utils/axiosConfig";

export default function AdminLogin() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [twoFactorStep, setTwoFactorStep] = useState(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [twoFactorEmail, setTwoFactorEmail] = useState("");
  const [ssoEnabled, setSsoEnabled] = useState(false);
  const [ssoLoading, setSsoLoading] = useState(true);
  const navigate = useNavigate();

  const hasInput = email || password;

  useEffect(() => {
    // Unconditionally remove legacy stored password
    localStorage.removeItem("rememberPassword");

    // Check panel-specific Remember Me preferences
    let adminEmail = localStorage.getItem("iwf_admin_remember_email");
    const adminRemember = localStorage.getItem("iwf_admin_remember_me");

    // Safe migration: only migrate if ownership by an admin is reliably established
    if (!adminEmail && adminRemember !== "false") {
      const legacyEmail = localStorage.getItem("rememberEmail");
      const legacyRemember = localStorage.getItem("rememberMe");
      if (legacyRemember === "true" && legacyEmail) {
        try {
          const cachedUser = JSON.parse(localStorage.getItem("user") || "null");
          const role = (cachedUser?.role || "").toLowerCase().replace(/[\s-]/g, "_");
          if (
            cachedUser?.email &&
            cachedUser.email.toLowerCase() === legacyEmail.toLowerCase() &&
            ["superadmin", "admin", "super_admin"].includes(role)
          ) {
            adminEmail = legacyEmail;
            localStorage.setItem("iwf_admin_remember_email", legacyEmail);
            localStorage.setItem("iwf_admin_remember_me", "true");
            localStorage.removeItem("rememberEmail");
            localStorage.removeItem("rememberMe");
          }
        } catch {
          // If ambiguous or unparseable, do not migrate
        }
      }
    }

    if (adminRemember === "true" || (adminEmail && adminRemember !== "false")) {
      setEmail(adminEmail || "");
      setRemember(true);
    } else {
      setEmail("");
      setRemember(false);
    }

    // Password must always be blank
    setPassword("");

    const sessionMessage = sessionStorage.getItem("iwf_session_message");
    if (sessionMessage) {
      sessionStorage.removeItem("iwf_session_message");
      toast.error("Session Expired", sessionMessage);
    }

    // Fetch SSO enabled status from public endpoint (no auth required)
    const fetchSsoStatus = async () => {
      try {
        const res = await api.get("/admin/auth/sso-status");
        setSsoEnabled(res.data.sso_enabled === true);
      } catch {
        setSsoEnabled(false); // fail-safe: hide SSO button on error
      } finally {
        setSsoLoading(false);
      }
    };
    fetchSsoStatus();
  }, []);

  // ✅ VALIDATION
  const validate = () => {
    let newErrors = {};

    if (!email) {
      toast.error("Validation Error", "Email is required");
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      toast.error("Validation Error", "Please enter a valid email address");
      newErrors.email = "Invalid email format";
    }

    if (
      !password ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[!@#$%^&*]/.test(password)
    ) {
      toast.error(
        "Validation Error",
        "Password must be at least 8 characters with uppercase, lowercase, number, and special character"
      );
      newErrors.password = "Password is Incorrect";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ✅ HANDLE ADMIN LOGIN WITH BACKEND
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (isSubmitting) return;
    
    if (!validate()) return;

    setIsSubmitting(true);

    try {
      // ✅ Call the ADMIN login endpoint
      let response = await api.post("/admin/auth/login", {
        email: email.toLowerCase().trim(),
        password: password,
      });

      if (response.data.two_factor_confirmation_required) {
        setTwoFactorEmail(response.data.email);
        setTwoFactorStep("confirm");
        return;
      }

      

      // ✅ Store user data in localStorage
      localStorage.setItem("user", JSON.stringify(response.data.user));

      // Login cookies are managed by the server and are not readable by JavaScript.

      // ✅ Handle remember me
      if (remember) {
        localStorage.setItem("iwf_admin_remember_email", email.toLowerCase().trim());
        localStorage.setItem("iwf_admin_remember_me", "true");
      } else {
        localStorage.removeItem("iwf_admin_remember_email");
        localStorage.removeItem("iwf_admin_remember_me");
      }
      // Never store passwords; clean up any legacy generic keys
      localStorage.removeItem("rememberPassword");
      localStorage.removeItem("rememberEmail");
      localStorage.removeItem("rememberMe");

      // ✅ Show success message
      toast.success("Login Successful", "Welcome back Admin!");

      // ✅ Navigate to dashboard
      setTimeout(() => {
        navigate("/dashboard");
      }, 1000);

    } catch (error) {
      
      
      let errorMessage = "An error occurred during login";
      
      if (error.response) {
        const detail = error.response.data?.detail;
        const status = error.response.status;
        
        if (status === 401) {
          if (detail === "Invalid credentials") {
            errorMessage = "Invalid email or password";
          } else if (detail === "Password not set") {
            errorMessage = "Please check your email for password setup instructions";
          } else {
            errorMessage = detail || "Invalid credentials";
          }
        } else if (status === 403) {
          if (detail === "Admin access required") {
            errorMessage = "You do not have admin access. Please contact your administrator.";
          } else {
            errorMessage = detail || "Access denied";
          }
        } else if (status === 404) {
          errorMessage = "User not found. Please check your email.";
        } else if (status === 500) {
          errorMessage = "Server error. Please try again later.";
        } else if (typeof detail === "string") {
          errorMessage = detail;
        }
      } else if (error.request) {
        errorMessage = "Could not connect to the server. Please check your connection.";
      }
      
      toast.error("Login Failed", errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendLoginOtp = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const response = await api.post("/admin/auth/login", {
        email: email.toLowerCase().trim(),
        password: password,
        send_otp: true,
      });
      if (response.data.two_factor_required) {
        setTwoFactorEmail(response.data.email);
        setTwoFactorStep("verify");
        toast.success("OTP Sent", "Check your registered email for the verification code");
      }
    } catch (error) {
      toast.error("Unable to Send OTP", error.response?.data?.detail || "Please try again");
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyLoginOtp = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(verificationCode)) {
      toast.error("Invalid Code", "Enter the 6-digit OTP sent to your email");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await api.post("/admin/auth/login/verify-2fa", {
        email: twoFactorEmail,
        otp: verificationCode,
      });
      localStorage.setItem("user", JSON.stringify(response.data.user));
      if (remember) {
        localStorage.setItem("iwf_admin_remember_email", email.toLowerCase().trim());
        localStorage.setItem("iwf_admin_remember_me", "true");
      } else {
        localStorage.removeItem("iwf_admin_remember_email");
        localStorage.removeItem("iwf_admin_remember_me");
      }
      localStorage.removeItem("rememberPassword");
      localStorage.removeItem("rememberEmail");
      localStorage.removeItem("rememberMe");
      toast.success("Login Successful", "Welcome back Admin!");
      setTwoFactorStep(null);
      navigate("/dashboard");
    } catch (error) {
      toast.error("Verification Failed", error.response?.data?.detail || "Invalid or expired verification code");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ✅ SSO LOGIN HANDLER
  const handleSSOLogin = () => {
    // The SSO provider endpoint will be called here once configured.
    // For now, inform the admin that SSO is enabled but provider setup is required.
    toast.error(
      "SSO Not Configured",
      "SSO is enabled but no identity provider has been configured. Contact your system administrator."
    );
  };

  return (
    <div className="admin-login-page">
      {/* Login Background */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${backgroundLogin})`,
          backgroundPosition: "center center",
          backgroundSize: "100% 100%",
        }}
      />

      {/* Logo Header */}
      <div className="admin-login-brand">
        <img src={logo} alt="Support Hub logo" />
        <h1>
          Support Hub
        </h1>
      </div>

      {/* Login Form */}
      <form
        onSubmit={handleSubmit}
        className="admin-login-card"
      >
        <div className="admin-login-heading">
          <h2>
            Welcome Admin
          </h2>
          <p>
            Admin Login to Support Hub
          </p>
        </div>

        {/* Email */}
        <div className="mb-3">
          <label className="block text-sm md:text-base text-[#2E3139] font-Nunito mb-1.5">
            Email
          </label>
          <div
            className={`flex items-center rounded-full px-3.5 md:px-4 py-2 md:py-2.5 border transition-colors ${
              errors.email ? "border-red-500" : "border-[#D1D6FF]"
            } ${hasInput ? "bg-gray-200" : "bg-white/90 shadow-sm"}`}
          >
            <Mail size={18} className={`${errors.email ? "text-red-500" : "text-[#6678AF]"} mr-3`} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              disabled={isSubmitting}
              className="w-full outline-none bg-transparent text-[#2E3139] placeholder:text-[#94A3B8] font-Nunito disabled:opacity-50 text-sm md:text-base"
            />
          </div>
          {errors.email && (
            <p className="text-red-500 flex gap-2 items-center text-xs md:text-sm font-medium pl-1 mt-1">
              <span className="w-4 h-4 flex items-center justify-center bg-red-500 text-white rounded-full text-[10px] font-bold">!</span>
              {errors.email}
            </p>
          )}
        </div>

        {/* Password */}
        <div className="mb-3">
          <label className="block text-sm md:text-base text-[#2E3139] font-Nunito mb-1.5">
            Password
          </label>
          <div
            className={`flex items-center rounded-full px-3.5 md:px-4 py-2 md:py-2.5 border transition-colors ${
              errors.password ? "border-red-500" : "border-[#D1D6FF]"
            } ${hasInput ? "bg-gray-200" : "bg-white/90 shadow-sm"}`}
          >
            <Lock size={18} className={`${errors.password ? "text-red-500" : "text-[#6678AF]"} mr-2`} />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="new-password"
              disabled={isSubmitting}
              className="w-full bg-transparent outline-none text-sm md:text-base text-[#2B3454] placeholder:text-[#A0AEC0] appearance-none font-Nunito 
              [&::-ms-reveal]:hidden [&::-ms-clear]:hidden [&::-webkit-contacts-auto-fill-button]:hidden disabled:opacity-50"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
              disabled={isSubmitting}
              className="text-[#899CC9] ml-2 flex items-center hover:text-[#4F39F6] transition-colors disabled:opacity-50"
            >
              {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
            </button>
          </div>
          {errors.password && (
            <p className="text-red-500 flex gap-2 items-center text-xs md:text-sm font-medium pl-1 mt-1">
              <span className="w-4 h-4 flex items-center justify-center bg-red-500 text-white rounded-full text-[10px] font-bold">!</span>
              {errors.password}
            </p>
          )}
        </div>

        {/* Remember Me */}
        <div className="flex items-center mt-3">
          <label className="flex items-center cursor-pointer group">
            <div className="relative flex items-center">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={remember}
                onChange={(e) => {
                  const isRemembering = e.target.checked;
                  setRemember(isRemembering);
                  if (!isRemembering) {
                    localStorage.removeItem("rememberEmail");
                    localStorage.removeItem("rememberPassword");
                    localStorage.removeItem("rememberMe");
                  }
                }}
                disabled={isSubmitting}
              />
              <div className={`
                w-5 h-5 rounded-[4px] border-2 transition-all flex items-center justify-center
                ${remember 
                  ? "bg-[#4F39F6] border-[#4F39F6]" 
                  : "bg-white border-[#D1D6FF] group-hover:border-[#4F39F6]"
                }
              `}>
                {remember && (
                  <svg 
                    width="10" 
                    height="10" 
                    viewBox="0 0 12 10" 
                    fill="none" 
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path 
                      d="M1 5L4.5 8.5L11 1.5" 
                      stroke="white" 
                      strokeWidth="2.5" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            </div>
            <span className="ml-3 text-[#2E3139] text-sm md:text-sm font-Nunito font-medium select-none">
              Remember me
            </span>
          </label>
        </div>

        {/* Login Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full mt-3.5 py-2.5 md:py-2.5 xl:py-3 text-sm md:text-base rounded-xl text-white font-Nunito shadow-lg transition-all 
            ${isSubmitting 
              ? "opacity-50 cursor-not-allowed" 
              : "hover:brightness-110 active:scale-[0.98]"
            }`}
          style={{
            background: "linear-gradient(90deg, #2B7FFF 0%, #4F39F6 100%)",
          }}
        >
          {isSubmitting ? "Logging in..." : "Login"}
        </button>

        {/* SSO Login Option – shown only when SSO is enabled in Admin Settings */}
        {!ssoLoading && ssoEnabled && (
          <>
            {/* Divider */}
            <div className="flex items-center my-2.5">
              <div className="flex-1 border-t border-white/40" />
              <span className="px-3 text-xs md:text-sm text-[#4A5565] font-Nunito select-none">or</span>
              <div className="flex-1 border-t border-white/40" />
            </div>

            {/* Sign in with SSO Button */}
            <button
              type="button"
              onClick={handleSSOLogin}
              disabled={isSubmitting}
              className={`w-full py-2.5 md:py-2.5 xl:py-3 text-sm md:text-base
                rounded-xl font-Nunito border-2 border-[#4F39F6] text-[#4F39F6]
                bg-white/70 backdrop-blur-sm shadow-sm transition-all
                ${isSubmitting ? "opacity-50 cursor-not-allowed" : "hover:bg-white/90 active:scale-[0.98]"}`}
            >
              Sign in with SSO
            </button>
          </>
        )}
      </form>

      {twoFactorStep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm px-4">
          <div className="w-full max-w-[470px] rounded-3xl bg-white p-7 sm:p-8 shadow-2xl">
            {twoFactorStep === "confirm" ? (
              <>
                <h3 className="text-2xl font-bold text-slate-900">Two-Factor Authentication</h3>
                <p className="mt-4 leading-6 text-slate-600">
                  An OTP will be sent to your registered email address to verify and complete your login.
                </p>
                <div className="mt-7 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setTwoFactorStep(null)} disabled={isSubmitting}
                    className="rounded-xl border border-slate-200 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="button" onClick={sendLoginOtp} disabled={isSubmitting}
                    className="rounded-xl bg-[#5D5FEF] px-4 py-3 font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50">
                    {isSubmitting ? "Sending..." : "Send OTP"}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={verifyLoginOtp}>
                <h3 className="text-2xl font-bold text-slate-900">Enter Verification Code</h3>
                <p className="mt-3 leading-6 text-slate-600">Enter the 6-digit OTP sent to {twoFactorEmail}.</p>
                <input autoFocus inputMode="numeric" maxLength={6} value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="mt-6 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-2xl tracking-[0.45em] outline-none focus:border-[#5D5FEF] focus:ring-2 focus:ring-[#5D5FEF]/20" />
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => { setTwoFactorStep(null); setVerificationCode(""); }} disabled={isSubmitting}
                    className="rounded-xl border border-slate-200 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSubmitting || verificationCode.length !== 6}
                    className="rounded-xl bg-[#5D5FEF] px-4 py-3 font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-50">
                    {isSubmitting ? "Verifying..." : "Verify & Login"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
