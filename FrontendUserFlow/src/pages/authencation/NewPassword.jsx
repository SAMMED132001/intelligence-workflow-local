// src/pages/NewPassword.jsx
import React, { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, Check } from "lucide-react";
import { useToast } from "../../components/Toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../../utils/axiosConfig";

import logo from "../../assets/authencation/Logo.png";
import backgroundLogin from "../../assets/authencation/background_login.PNG";

export default function NewPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [isTokenValid, setIsTokenValid] = useState(true);

  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  // Validate token on mount
  useEffect(() => {
    if (!token) {
      setIsTokenValid(false);
      toast.error("Invalid or missing reset token", {
        title: "Invalid Token",
        duration: 4000,
      });
      setTimeout(() => navigate("/forgot-password"), 2000);
      return;
    }

    const verifyToken = async () => {
      try {
        const response = await api.get(`/auth/verify-reset-token?token=${token}`);
        if (response.status !== 200) {
          setIsTokenValid(false);
          toast.error("Invalid or expired reset token", {
            title: "Token Expired",
            duration: 4000,
          });
          setTimeout(() => navigate("/forgot-password"), 2000);
        }
      } catch (error) {
        setIsTokenValid(false);
        toast.error("Invalid or expired reset token", {
          title: "Token Error",
          duration: 4000,
        });
        setTimeout(() => navigate("/forgot-password"), 2000);
      }
    };

    verifyToken();
  }, [token]);

  const hasInput = password || confirmPassword;

  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  const handleSubmit = async (e) => {
    e.preventDefault();

    let newErrors = {};

    if (!password) {
      newErrors.password = "Enter your password";
    } else if (!passwordRegex.test(password)) {
      newErrors.password =
        "Password must be 8+ chars, include A-Z, a-z, number & symbol";
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = "Confirm your password";
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error("Please fix errors", {
        title: "Validation Error",
        duration: 4000,
      });
      return;
    }

    setIsLoading(true);

    try {
      // ✅ NEW: Use the new reset-password-with-token endpoint
      const response = await api.post(
        "/auth/reset-password-with-token",
        {
          token: token,
          new_password: password,
          confirm_password: confirmPassword,
        },
        { withCredentials: true }
      );

      if (response.status === 200) {
        toast.success("Password changed successfully ✅", {
          title: "Password Updated",
          duration: 4000,
        });

        localStorage.removeItem("resetToken");
        localStorage.removeItem("resetEmail");

        setTimeout(() => {
          setIsSuccess(true);
        }, 1000);
      }
    } catch (error) {
      console.error("Reset Password Error:", error);

      if (error.response) {
        if (error.response.status === 400) {
          toast.error(error.response.data?.detail || "Invalid request", {
            title: "Error",
            duration: 4000,
          });
        } else if (error.response.status === 401) {
          toast.error("Reset token has expired. Please request a new one.", {
            title: "Token Expired",
            duration: 5000,
          });
          setTimeout(() => navigate("/forgot-password"), 2000);
        } else {
          toast.error(
            error.response?.data?.detail || "Failed to reset password",
            {
              title: "Error",
              duration: 4000,
            }
          );
        }
      } else if (error.request) {
        toast.error("Network error. Please check your connection.", {
          title: "Network Error",
          duration: 4000,
        });
      } else {
        toast.error("An unexpected error occurred", {
          title: "Error",
          duration: 4000,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!isTokenValid) {
    return null;
  }

  return (
   <div className="relative min-h-screen w-full overflow-x-hidden">
  {/* Responsive Background */}
  <img
    src={backgroundLogin}
    alt=""
    aria-hidden="true"
    className="
      absolute inset-0
      w-full h-full
      min-h-full
      object-cover
      object-center
      select-none
      pointer-events-none
    "
  />

  {/* Optional transparent overlay */}
  <div className="absolute inset-0 bg-transparent" />

  {/* Page Content */}
  <div
    className="
      relative z-10
      min-h-screen
      w-full
      flex
      items-center
      justify-center
      px-3
      sm:px-5
      lg:block
    "
  >
      {/* LOGO */}
      <div className="absolute top-4 left-4 sm:top-5 sm:left-6 lg:top-6 lg:left-8 2xl:top-7 2xl:left-10 flex items-center gap-2 z-30">
        <img
          src={logo}
          className="w-10 sm:w-11 md:w-12 lg:w-[52px] xl:w-14 2xl:w-16 h-auto"
          alt="Logo"
        />
        <h2 className="text-sm sm:text-base md:text-lg xl:text-lg 2xl:text-xl font-semibold text-white">
          Support Hub
        </h2>
      </div>

      {!isSuccess ? (
        <form
  onSubmit={handleSubmit}
  className="
    relative z-10
    w-[calc(100%-24px)]
    max-w-[620px]
    mx-auto

    sm:w-[92vw]
    md:w-[80vw]

    lg:absolute
    lg:left-[6vw]
    lg:top-1/2
    lg:-translate-y-1/2
    lg:mx-0
    lg:w-[43vw]
    lg:max-w-[620px]

    xl:left-[6.5vw]
    xl:w-[42vw]
    xl:max-w-[640px]

    2xl:left-[7vw]
    2xl:w-[41vw]
    2xl:max-w-[680px]

    rounded-2xl
    sm:rounded-3xl

    border
    border-white/60

    bg-white/55
    backdrop-blur-md

    px-4
    py-5

    sm:px-6
    sm:py-6

    md:px-7
    md:py-7

    lg:px-8
    lg:py-7

    xl:px-9
    xl:py-8

    shadow-[0_18px_45px_rgba(64,69,239,0.18)]
  "
>
          {/* BACK */}
          <div className="relative flex flex-col items-center">
            <div
              onClick={() => navigate(-1)}
              className="absolute left-0 top-0 sm:left-1 cursor-pointer hover:scale-105 transition-transform duration-200"
            >
              <svg
                width="clamp(40px, 4vw, 50px)"
                height="clamp(40px, 4vw, 50px)"
                viewBox="0 0 50 50"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M39.583 22.9167H14.8747L22.4372 13.8333C22.7908 13.4079 22.9609 12.8594 22.9101 12.3085C22.8593 11.7576 22.5918 11.2495 22.1663 10.8958C21.7409 10.5422 21.1924 10.3721 20.6415 10.4229C20.0906 10.4737 19.5825 10.7412 19.2288 11.1667L8.81217 23.6667C8.74067 23.7652 8.67793 23.8697 8.62467 23.9792C8.62467 24.0833 8.62467 24.1458 8.47884 24.25C8.38441 24.4889 8.33497 24.7432 8.33301 25C8.33497 25.2569 8.38441 25.5111 8.47884 25.75C8.47884 25.8542 8.47884 25.9167 8.62467 26.0208C8.67793 26.1303 8.74067 26.2348 8.81217 26.3333L19.2288 38.8333C19.4247 39.0685 19.67 39.2576 19.9473 39.3873C20.2245 39.5169 20.5269 39.5838 20.833 39.5833C21.3198 39.5843 21.7915 39.4148 22.1663 39.1042C22.3773 38.9293 22.5517 38.7145 22.6795 38.4721C22.8073 38.2297 22.8861 37.9645 22.9112 37.6916C22.9364 37.4187 22.9074 37.1436 22.8261 36.8819C22.7448 36.6202 22.6126 36.3772 22.4372 36.1667L14.8747 27.0833H39.583C40.1355 27.0833 40.6654 26.8638 41.0561 26.4731C41.4468 26.0824 41.6663 25.5525 41.6663 25C41.6663 24.4475 41.4468 23.9176 41.0561 23.5269C40.6654 23.1362 40.1355 22.9167 39.583 22.9167Z"
                  fill="#4045EF"
                />
              </svg>
            </div>
          </div>

          {/* ICON */}
          <div className="flex justify-center mb-4 sm:mb-5 lg:mb-6">
            <div className="h-14 w-14 sm:h-15 sm:w-15 lg:h-16 lg:w-16 flex items-center justify-center rounded-full bg-[#4045EF] shadow-lg">
              <Lock className="text-white" size={22} />
            </div>
          </div>

         <h2
  className="
    text-center
    text-[22px]
    sm:text-2xl
    md:text-[28px]
    lg:text-[30px]
    2xl:text-[34px]
    font-bold
    leading-tight
  "
>
  Set New Password
</h2>

          <p className="text-center text-sm sm:text-base 2xl:text-lg mt-2 mb-5 sm:mb-6 lg:mb-7">
            Enter the new password to complete the reset process
          </p>

          {/* PASSWORD */}
          <div className="mb-3">
            <label className="text-sm mb-2 block">New Password</label>

            <div className="
  flex items-center
  w-full
  min-h-[46px]
  sm:min-h-[48px]
  md:min-h-[50px]

  border
  border-gray-300
  rounded-full

  px-3
  sm:px-4
  md:px-5

  bg-white/70

  focus-within:ring-2
  focus-within:ring-[#4045EF]
">
   <Lock size={16} className="text-[#899CC9]" />

              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors({ ...errors, password: "" });
                }}
                placeholder="Enter new password"
                className="
  flex-1
  min-w-0
  px-2
  sm:px-3
  py-2.5
  outline-none
  text-sm
  sm:text-base
  bg-transparent
"
                disabled={isLoading}
              />

              <button
                type="button"
                className="text-[#899CC9]"
                onClick={() => setShowPass(!showPass)}
                disabled={isLoading}
              >
                {showPass ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
          </div>

          {/* PASSWORD ERROR */}
          {errors.password && (
            <p className="text-red-600 text-sm mb-3 flex items-center gap-2">
              <span className="w-5 h-5 flex items-center justify-center bg-red-600 text-white rounded-full text-xs">
                !
              </span>
              {errors.password}
            </p>
          )}

          {/* CONFIRM */}
          <div className="mb-3">
            <label className="text-sm mb-2 block">Confirm Password</label>

            <div className="flex items-center w-full min-h-[44px] sm:min-h-[46px] border rounded-full px-3 sm:px-4 bg-white/70 focus-within:ring-2 focus-within:ring-[#4045EF]">
              <Lock size={16} className="text-[#899CC9]" />

              <input
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrors({ ...errors, confirmPassword: "" });
                }}
                placeholder="Confirm password"
                className="flex-1 px-3 py-2.5 outline-none text-sm bg-transparent"
                disabled={isLoading}
              />

              <button
                type="button"
                className="text-[#899CC9]"
                onClick={() => setShowConfirm(!showConfirm)}
                disabled={isLoading}
              >
                {showConfirm ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
          </div>

          {/* CONFIRM ERROR */}
          {errors.confirmPassword && (
            <p className="text-red-600 text-sm mb-4 flex items-center gap-2">
              <span className="w-5 h-5 flex items-center justify-center bg-red-600 text-white rounded-full text-xs">
                !
              </span>
              {errors.confirmPassword}
            </p>
          )}

          <button
            type="submit"
            className={`w-full min-h-[42px] sm:h-[42px] rounded-[14px]
            bg-gradient-to-r from-blue-500 to-indigo-600
            text-white font-semibold
            shadow-[0_9px_18px_rgba(64,69,239,0.32)]
            ${isLoading ? "opacity-50 cursor-not-allowed" : "hover:scale-[1.01] hover:shadow-[0_10px_22px_rgba(64,69,239,0.42)]"}
            transition-all duration-200`}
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
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Saving...
              </div>
            ) : (
              "Save New Password"
            )}
          </button>
        </form>
      ) : (
        <div className="relative mx-auto border border-white/60 rounded-[28px]
          px-6 py-8 sm:px-8 sm:py-10 w-full
          max-w-[620px] lg:max-w-[560px] xl:max-w-[600px] 2xl:max-w-[680px]
          text-center shadow-[0_18px_45px_rgba(64,69,239,0.18)]
          z-10 bg-white/55 backdrop-blur-md">
          {/* BACK ARROW */}
          <div className="relative flex flex-col items-center">
            <div
              onClick={() => navigate(-1)}
              className="absolute left-0 top-0 sm:left-1 cursor-pointer hover:scale-105 transition-transform duration-200"
            >
              <svg
                width="clamp(40px, 4vw, 50px)"
                height="clamp(40px, 4vw, 50px)"
                viewBox="0 0 50 50"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M39.583 22.9167H14.8747L22.4372 13.8333C22.7908 13.4079 22.9609 12.8594 22.9101 12.3085C22.8593 11.7576 22.5918 11.2495 22.1663 10.8958C21.7409 10.5422 21.1924 10.3721 20.6415 10.4229C20.0906 10.4737 19.5825 10.7412 19.2288 11.1667L8.81217 23.6667C8.74067 23.7652 8.67793 23.8697 8.62467 23.9792C8.62467 24.0833 8.62467 24.1458 8.47884 24.25C8.38441 24.4889 8.33497 24.7432 8.33301 25C8.33497 25.2569 8.38441 25.5111 8.47884 25.75C8.47884 25.8542 8.47884 25.9167 8.62467 26.0208C8.67793 26.1303 8.74067 26.2348 8.81217 26.3333L19.2288 38.8333C19.4247 39.0685 19.67 39.2576 19.9473 39.3873C20.2245 39.5169 20.5269 39.5838 20.833 39.5833C21.3198 39.5843 21.7915 39.4148 22.1663 39.1042C22.3773 38.9293 22.5517 38.7145 22.6795 38.4721C22.8073 38.2297 22.8861 37.9645 22.9112 37.6916C22.9364 37.4187 22.9074 37.1436 22.8261 36.8819C22.7448 36.6202 22.6126 36.3772 22.4372 36.1667L14.8747 27.0833H39.583C40.1355 27.0833 40.6654 26.8638 41.0561 26.4731C41.4468 26.0824 41.6663 25.5525 41.6663 25C41.6663 24.4475 41.4468 23.9176 41.0561 23.5269C40.6654 23.1362 40.1355 22.9167 39.583 22.9167Z"
                  fill="#4045EF"
                />
              </svg>
            </div>
          </div>

          {/* SUCCESS ICON */}
          <div className="flex justify-center mb-6">
            <div className="h-16 w-16 flex items-center justify-center rounded-full bg-[#17A31A]">
              <Check className="text-white text-bold" size={38} />
            </div>
          </div>

          {/* TITLE */}
          <h2 className="text-[24px] md:text-[30px] font-bold text-black leading-snug">
            Your Password Has Been <br /> Changed Successfully
          </h2>

          {/* SUBTEXT */}
          <p className="text-black mt-4 mb-8 text-sm md:text-base">
            Login to your account with your new password
          </p>

          {/* BUTTON */}
          <button
            onClick={() => navigate("/login")}
            className="w-full min-h-[42px] sm:h-[42px] rounded-[14px]
            bg-gradient-to-r from-blue-500 to-indigo-600
            text-white font-semibold
            shadow-[0_9px_18px_rgba(64,69,239,0.32)]
            hover:scale-[1.01] hover:shadow-[0_10px_22px_rgba(64,69,239,0.42)]
            transition-all duration-200"
          >
            Go Back To Login
          </button>
        </div>
      )}
    </div>
    </div>
  );
}