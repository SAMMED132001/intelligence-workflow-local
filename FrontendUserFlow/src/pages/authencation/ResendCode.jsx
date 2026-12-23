// src/pages/ResendCode.jsx
import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../components/Toast";
import api from "../../utils/axiosConfig";

import logo from "../../assets/authencation/Logo.png";
import backgroundLogin from "../../assets/authencation/background_login.PNG";


export default function ResendCode() {
  const getRemainingSeconds = () => {
    const expiresAt = localStorage.getItem("otpExpiresAt");
    if (!expiresAt) return 0;
    const remaining = Math.ceil((parseInt(expiresAt, 10) - Date.now()) / 1000);
    return Math.max(0, remaining);
  };

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timeLeft, setTimeLeft] = useState(getRemainingSeconds);
  const [status, setStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("Invalid OTP. Please try again.");
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [isResending, setIsResending] = useState(false);

  const inputs = useRef([]);
  const navigate = useNavigate();
  const toast = useToast();
  const hasInput = otp.some((digit) => digit !== "");

  // Get email from localStorage
  useEffect(() => {
    const savedEmail = localStorage.getItem("resetEmail");
    if (savedEmail) {
      setEmail(savedEmail);
    } else {
      toast.error("Session expired. Please try again.", {
        title: "Session Error",
        duration: 4000,
      });
      setTimeout(() => navigate("/forgot-password"), 2000);
    }

    const initialRemaining = getRemainingSeconds();
    setTimeLeft(initialRemaining);
    setIsTimerRunning(initialRemaining > 0);

    if (inputs.current[0]) {
      inputs.current[0].focus();
    }
  }, []);

  // Timer logic
  useEffect(() => {
    if (!isTimerRunning) return;

    const updateTimer = () => {
      const remaining = getRemainingSeconds();
      setTimeLeft(remaining);
      if (remaining <= 0) {
        setIsTimerRunning(false);
      }
    };

    updateTimer();
    const timer = setInterval(updateTimer, 500);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        updateTimer();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isTimerRunning]);

  const handleChange = (val, i) => {
    if (!/^[0-9]?$/.test(val)) return;

    const copy = [...otp];
    copy[i] = val;
    setOtp(copy);

    if (val && i < 5) inputs.current[i + 1].focus();

    if (copy.join("").length === 6) {
      verifyOtp(copy.join(""));
    }
  };

  const handleKeyDown = (e, i) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) {
      inputs.current[i - 1].focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const paste = e.clipboardData.getData("text").slice(0, 6);
    if (!/^\d+$/.test(paste)) return;

    const newOtp = paste.split("");
    setOtp(newOtp);

    newOtp.forEach((val, i) => {
      if (inputs.current[i]) inputs.current[i].value = val;
    });

    if (paste.length === 6) {
      verifyOtp(paste);
    }
  };

  const verifyOtp = async (enteredOtp) => {
    if (enteredOtp.length !== 6) {
      toast.error("Please enter a complete 6-digit OTP", {
        title: "Invalid OTP",
        duration: 4000,
      });
      return;
    }

    setIsLoading(true);

    try {
      // ✅ NEW: Use the new verify-otp-for-reset endpoint
      const response = await api.post(
        "/auth/verify-otp-for-reset",
        {
          email: email,
          otp: enteredOtp,
        },
        { withCredentials: true }
      );

      if (response.status === 200) {
        setStatus("success");
        setIsTimerRunning(false);
        toast.success("OTP verified successfully! ✅", {
          title: "Verification Success",
          duration: 3000,
        });

        // Store reset token from response
        const resetToken = response.data.reset_token;
        if (resetToken) {
          localStorage.setItem("resetToken", resetToken);
        }
        localStorage.removeItem("otpExpiresAt");

        setTimeout(() => {
          navigate(`/new-password?token=${resetToken}`);
        }, 1500);
      }
    } catch (error) {
      console.error("OTP Verification Error:", error);
      setStatus("error");

      if (error.response) {
        if (error.response.status === 400) {
          const detail = error.response.data?.detail || "";
          const isExpired = typeof detail === "string" && detail.toLowerCase().includes("expired");
          const msg = isExpired
            ? "OTP has expired. Please request a new one."
            : detail === "OTP already used"
            ? "OTP already used"
            : "Invalid OTP. Please try again.";

          setErrorMessage(msg);
          toast.error(msg, {
            title: isExpired ? "OTP Expired" : "Invalid OTP",
            duration: 4000,
          });
          setOtp(["", "", "", "", "", ""]);
          inputs.current[0]?.focus();
        } else if (error.response.status === 404) {
          toast.error("Email not found. Please request a new OTP.", {
            title: "Email Not Found",
            duration: 4000,
          });
          setTimeout(() => navigate("/forgot-password"), 2000);
        } else if (error.response.status === 429) {
          toast.error("Too many attempts. Please wait before trying again.", {
            title: "Rate Limit Exceeded",
            duration: 5000,
          });
        } else {
          toast.error(error.response?.data?.detail || "Failed to verify OTP", {
            title: "Verification Failed",
            duration: 4000,
          });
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

  const handleVerify = () => {
    const enteredOtp = otp.join("");
    if (enteredOtp.length !== 6) {
      toast.error("Please enter the complete 6-digit code", {
        title: "Incomplete OTP",
        duration: 4000,
      });
      return;
    }
    verifyOtp(enteredOtp);
  };

  const handleResend = async () => {
    if (timeLeft > 0 || isResending) {
      return;
    }

    if (!email) {
      toast.error("Email not found. Please try again.", {
        title: "Error",
        duration: 4000,
      });
      return;
    }

    setIsResending(true);

    try {
      const requestStartTime = Date.now();
      // ✅ Use the resend-otp-for-reset endpoint
      const response = await api.post(
        "/auth/resend-otp-for-reset",
        { email: email },
        { withCredentials: true }
      );
      const responseEndTime = Date.now();

      if (response.status === 200) {
        toast.success("OTP resent successfully.", {
          title: "OTP Resent",
          duration: 4000,
        });

        const totalElapsed = responseEndTime - requestStartTime;
        const serverProcessingTime = response.data?.server_processing_time_ms || 0;
        const networkRtt = Math.max(0, totalElapsed - serverProcessingTime);
        const transitDelayMs = Math.round(networkRtt / 2);

        const serverDurationMs = response.data?.expiry_time && response.data?.server_time
          ? (new Date(response.data.expiry_time).getTime() - new Date(response.data.server_time).getTime())
          : (response.data?.expires_in || 60) * 1000;

        const remainingValidityMs = Math.max(0, serverDurationMs - transitDelayMs);
        const newExpiresAt = responseEndTime + remainingValidityMs;

        localStorage.setItem("otpExpiresAt", newExpiresAt.toString());

        setOtp(["", "", "", "", "", ""]);
        setStatus("");
        setErrorMessage("Invalid OTP. Please try again.");
        setTimeLeft(Math.max(0, Math.ceil(remainingValidityMs / 1000)));
        setIsTimerRunning(true);
        inputs.current[0]?.focus();
      }
    } catch (error) {
      console.error("Resend OTP Error:", error);

      if (error.response) {
        if (error.response.status === 404) {
          toast.error("No account found with this email address.", {
            title: "Account Not Found",
            duration: 4000,
          });
          setTimeout(() => navigate("/forgot-password"), 2000);
        } else if (error.response.status === 429) {
          toast.error("Too many resend attempts. Please wait.", {
            title: "Rate Limit Exceeded",
            duration: 5000,
          });
        } else {
          toast.error(error.response?.data?.detail || "Failed to resend OTP", {
            title: "Resend Failed",
            duration: 4000,
          });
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
      setIsResending(false);
    }
  };

 return (
 <div className="relative min-h-screen h-screen w-full overflow-hidden flex items-center justify-center">
  <img
    src={backgroundLogin}
    alt=""
    aria-hidden="true"
    className="absolute inset-0 w-full h-full object-fill"
  />


      {/* LOGO */}
<div
  className="
    absolute
    top-4
    left-4
    md:top-5
    md:left-6
    xl:left-8
    2xl:left-10

    flex
    items-center
    gap-2

    z-30
  "
>
  <img
    src={logo}
    className="
      w-10
      md:w-12
      xl:w-14
      2xl:w-16
    "
    alt="Logo"
  />

  <h2
    className="
      text-sm
      md:text-base
      xl:text-lg
      2xl:text-xl

      font-semibold
      text-white
    "
  >
    Support Hub
  </h2>
</div>
     

 <div
  className="
    relative
    z-20

    w-[calc(100%-32px)]
    max-w-[628px]

    mx-auto

    sm:w-[min(92vw,540px)]
    md:w-[min(86vw,580px)]

    lg:absolute
    lg:left-[6.7vw]
    lg:top-1/2
    lg:-translate-y-1/2
    lg:mx-0
    lg:w-[44vw]
    lg:max-w-[628px]

    xl:left-[6.7vw]
    xl:w-[44vw]
    xl:max-w-[628px]

    2xl:left-[7vw]
    2xl:w-[42vw]
    2xl:max-w-[680px]

    border
    border-white/40

    rounded-2xl
    md:rounded-3xl

    px-5
    sm:px-6
    md:px-7
    lg:px-8
    xl:px-8
    2xl:px-9

    py-5
    sm:py-6
    md:py-6
    lg:py-7
    xl:py-7
    2xl:py-8

    text-center

    bg-white/35
    backdrop-blur-md

    shadow-[0_8px_30px_rgba(0,0,0,0.20)]
  "
>
  {/* BACK ICON */}
        <div className="relative flex flex-col items-center">
          <div
            onClick={() => navigate(-1)}
            className="absolute -left-2 top-2 z-10 cursor-pointer hover:scale-105 transition-transform duration-200"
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

          {/* MAIL ICON */}
          <div className="mt-4 sm:mt-[10px] w-[65px] h-[65px] sm:w-[70px] sm:h-[70px] rounded-full bg-blue-600 flex items-center justify-center mx-auto hover:scale-105 transition-transform duration-200">
            <svg
              className="w-[28px] sm:w-[30px] text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path d="M3 8l9 6 9-6M4 6h16v12H4z" />
            </svg>
          </div>

          <h2 className="text-2xl sm:text-3xl md:text-4xl mt-4 font-bold">
            OTP Verification
          </h2>

          <p className="mt-2 text-sm sm:text-base">
            Check your email to see the verification code
          </p>

          {/* OTP INPUT */}
          <div
            className="flex justify-center items-center flex-wrap gap-1 sm:gap-3 md:gap-4 lg:gap-10 mt-8 mb-6"
            onPaste={handlePaste}
          >
            {otp.map((digit, i) => (
              <input
                key={i}
                type="text"
                maxLength={1}
                ref={(el) => (inputs.current[i] = el)}
                value={digit}
                onChange={(e) => handleChange(e.target.value, i)}
                onKeyDown={(e) => handleKeyDown(e, i)}
                disabled={isLoading || status === "success"}
                className={`w-[38px] h-[38px] sm:w-[44px] sm:h-[40px] md:w-[48px] md:h-[48px] lg:w-[50px] lg:h-[52px]
                text-center text-lg font-semibold bg-transparent outline-none border-2 rounded-lg
                ${
                  status === "error"
                    ? "border-red-500 bg-red-50"
                    : status === "success"
                    ? "border-green-500 bg-green-50"
                    : "border-[#8a7fff] focus:border-blue-500"
                }
                ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
              />
            ))}
          </div>

          <div className="flex justify-between items-center mt-6 sm:mt-4 w-full gap-4">
            <div className="min-w-0">
              {/* STATUS MESSAGES */}
              {status === "error" && (
                <p className="text-red-600 flex gap-2 items-center text-sm truncate">
                  <span className="w-4 h-4 flex items-center justify-center bg-red-600 text-white rounded-full text-sm">
                    !
                  </span>
                  {errorMessage}
                </p>
              )}
              {status === "success" && (
                <p className="text-green-600 flex gap-2 items-center text-sm truncate">
                  <span className="w-4 h-4 flex items-center justify-center bg-green-600 text-white rounded-full text-xs">
                    ✓
                  </span>
                  Verified successfully!
                </p>
              )}
            </div>

            {/* TIMER / RESEND */}
            <p className="mt-4 text-sm whitespace-nowrap">
              {timeLeft > 0 && isTimerRunning ? (
                <>Resend in 00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}</>
              ) : (
                <span
                  onClick={handleResend}
                  className={`text-blue-500 cursor-pointer hover:underline ${
                    isResending ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  {isResending ? "Sending..." : "Resend code"}
                </span>
              )}
            </p>
          </div>

          {/* VERIFY BUTTON */}
          <button
            onClick={handleVerify}
            disabled={isLoading || status === "success"}
            className={`w-full h-12 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold mt-4
  shadow-[0_10px_25px_rgba(59,130,246,0.45),0_18px_35px_rgba(99,102,241,0.25)]
  ${
    isLoading || status === "success"
      ? "opacity-50 cursor-not-allowed"
      : "hover:scale-[1.02] hover:shadow-[0_12px_30px_rgba(59,130,246,0.6),0_20px_40px_rgba(99,102,241,0.35)] transition-all duration-200"
  }`}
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
                Verifying...
              </div>
            ) : status === "success" ? (
              "Verified ✓"
            ) : (
              "Verify"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
