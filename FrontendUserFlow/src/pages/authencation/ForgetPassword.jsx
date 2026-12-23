// src/pages/ForgotPassword.jsx
import React, { useState } from "react";
import { Lock, Mail } from "lucide-react";
import { useToast } from "../../components/Toast";
import { useNavigate } from "react-router-dom";
import api from "../../utils/axiosConfig";

import logo from "../../assets/authencation/Logo.png";
import backgroundLogin from "../../assets/authencation/background_login.PNG";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const hasInput = email.length > 0;

  const validateEmail = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const isValid = validateEmail(email);

  const handleSubmit = async (e) => {
    e.preventDefault();
    let newErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      toast.error("Email is required.", {
        title: "Validation Error",
        duration: 4000,
      });
      newErrors.email = "Email is required.";
    } else if (!validateEmail(trimmedEmail)) {
      toast.error("Please enter a valid email address", {
        title: "Invalid Email",
        duration: 4000,
      });
      newErrors.email = "Please enter a valid email address";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      setIsLoading(true);

      try {
        const requestStartTime = Date.now();
        // ✅ Send email as JSON body
        const response = await api.post(
          "/auth/forgot-password",
          { email: trimmedEmail.toLowerCase() },
          { withCredentials: true }
        );
        const responseEndTime = Date.now();

        if (response.status === 200) {
          toast.success("OTP sent to your email! 📧", {
            title: "Check Your Email",
            duration: 5000,
          });

          const totalElapsed = responseEndTime - requestStartTime;
          const serverProcessingTime = response.data?.server_processing_time_ms || 0;
          const networkRtt = Math.max(0, totalElapsed - serverProcessingTime);
          const transitDelayMs = Math.round(networkRtt / 2);

          const serverDurationMs = response.data?.expiry_time && response.data?.server_time
            ? (new Date(response.data.expiry_time).getTime() - new Date(response.data.server_time).getTime())
            : (response.data?.expires_in || 60) * 1000;

          const remainingValidityMs = Math.max(0, serverDurationMs - transitDelayMs);
          const localTargetExpiresAt = responseEndTime + remainingValidityMs;

          localStorage.setItem("otpExpiresAt", localTargetExpiresAt.toString());
          localStorage.setItem("resetEmail", trimmedEmail);

          navigate("/resend-code");
        }
      } catch (error) {
        console.error("Forgot Password Error:", error);

        if (error.response) {
          if (error.response.status === 404 || error.response.data?.detail?.includes("No account found")) {
            toast.error("No account found with this email address.", {
              title: "Account Not Found",
              duration: 5000,
            });
            setErrors({ email: "No account found with this email address." });
          } else if (error.response.status === 429) {
            toast.error("Too many requests. Please try again later.", {
              title: "Rate Limit Exceeded",
              duration: 5000,
            });
          } else {
            toast.error(
              error.response?.data?.detail || "Failed to send OTP",
              {
                title: "Error",
                duration: 5000,
              }
            );
          }
        } else if (error.request) {
          toast.error("Network error. Please check your connection.", {
            title: "Connection Error",
            duration: 5000,
          });
        } else {
          toast.error("An unexpected error occurred", {
            title: "Error",
            duration: 5000,
          });
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
   <div
  className="
    relative
    min-h-screen
    w-full
    overflow-hidden
    bg-no-repeat
    bg-[length:100%_100%]
    flex
    items-center
  "
  style={{
    backgroundImage: `url(${backgroundLogin})`,
  }}
>
  {/* LOGO */}
  <div className="absolute top-4 left-4 md:left-6 2xl:left-8 z-20 flex items-center gap-2">
    <img
      src={logo}
      alt="logo"
      className="w-10 md:w-12 2xl:w-16"
    />

    <h2 className="text-base md:text-lg 2xl:text-2xl font-semibold text-white">
      Support Hub
    </h2>
  </div>
     
      {/* FORM */}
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

    rounded-2xl
    md:rounded-3xl

    border
    border-white/40

    px-5
    sm:px-6
    md:px-7
    lg:px-7
    xl:px-8
    2xl:px-9

    py-6
    sm:py-7
    md:py-7
    lg:py-7
    xl:py-8
    2xl:py-9

    text-center

    bg-white/35
    backdrop-blur-md

    shadow-[0_8px_30px_rgba(0,0,0,0.20)]
  "
>
        {/* BACK BUTTON */}
        <div className="relative flex flex-col items-center">
          <div
            onClick={() => navigate(-1)}
            className="absolute left-0 top-0 cursor-pointer"
          >
            <svg
              width="50"
              height="50"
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
        <div className="flex justify-center mb-5">
          <div className="h-12 w-12 sm:h-14 sm:w-14 flex items-center justify-center rounded-full bg-[#4045EF] shadow-lg">
            <Lock className="text-white" size={22} />
          </div>
        </div>

        {/* TITLE */}
        <h2 className="mb-2 text-2xl sm:text-3xl lg:text-4xl font-bold">
          Forgot Password?
        </h2>

        <p className="mb-6 text-lg text-black">
          Enter your email to receive an OTP
        </p>

        {/* EMAIL */}
        <div className="mb-2 text-left">
          <label className="text-sm font-semibold text-[#000000]">
            Email
          </label>
        </div>

        <div className="relative mb-2">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4F39F6]" size={18} />

          <input
            type="email"
            value={email}
            onChange={(e) => {
              const value = e.target.value;
              setEmail(value);

              const trimmed = value.trim();
              if (trimmed && validateEmail(trimmed)) {
                setErrors({});
              } else if (!trimmed && errors.email) {
                setErrors({ email: "Email is required." });
              } else if (trimmed && !validateEmail(trimmed) && errors.email) {
                setErrors({ email: "Please enter a valid email address" });
              }
            }}
            placeholder="demo@gmail.com"
            className={`h-11 w-full rounded-full border 
            pl-10 pr-4 text-sm outline-none
            ${
              errors.email
                ? "border-red-400"
                : email && isValid
                ? "border-gray-400"
                : "border-gray-300"
            }
            ${isLoading ? "opacity-50 cursor-not-allowed" : ""}
            `}
            disabled={isLoading}
          />
        </div>

        {/* ERROR */}
        {errors.email && (
          <div className="flex items-center gap-3 mt-3 text-red-600 px-4 py-3 rounded-lg">
            <div className="w-6 h-6 flex items-center justify-center bg-red-600 text-white rounded-full font-bold">
              !
            </div>
            <p className="text-base font-medium">{errors.email}</p>
          </div>
        )}

        {/* BUTTON */}
        <button
          type="submit"
          disabled={isLoading}
          className={`h-11 w-full rounded-[14px] mt-4 font-semibold text-white transition
          ${
            isLoading
              ? "opacity-50 cursor-not-allowed"
              : "hover:opacity-90 hover:scale-[1.02]"
          }
          `}
          style={{
            background: "linear-gradient(90deg, #2B7FFF 0%, #4F39F6 100%)",
          }}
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
              Sending OTP...
            </div>
          ) : (
            "Send OTP"
          )}
        </button>
      </form>
    </div>
  );
}