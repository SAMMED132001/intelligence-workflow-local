import React from "react";
import { createPortal } from "react-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Clock, LogOut, RefreshCw } from "lucide-react";

export default function SessionWarningModal({
  isOpen,
  countdown,
  onContinue,
  onLogout,
}) {
  const formatCountdown = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins > 0) {
      return `${mins}m ${secs < 10 ? "0" : ""}${secs}s`;
    }
    return `${secs}s`;
  };

  if (!isOpen) return null;

  const modalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
        {/* Backdrop */}
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99999]"
        />

        {/* Modal Container */}
        <Motion.div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-warning-title"
          aria-describedby="session-warning-description"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="relative z-[100000] w-full max-w-[440px] rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#101828] dark:border dark:border-slate-800"
        >
          {/* Icon */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-8 w-8" />
          </div>

          {/* Title */}
          <h3 id="session-warning-title" className="mt-4 text-center text-xl font-bold text-gray-900 dark:text-white">
            Session Expiring Soon
          </h3>

          {/* Message */}
          <p id="session-warning-description" className="mt-2 text-center text-sm text-gray-600 dark:text-gray-300">
            Your session will expire soon due to inactivity. Do you want to continue your session?
          </p>

          {/* Countdown Badge */}
          <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/5 py-3 border border-amber-200 dark:border-amber-500/20">
            <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 animate-pulse" />
            <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Auto logout in: <span className="font-mono text-base font-bold">{formatCountdown(countdown)}</span>
            </span>
          </div>

          {/* Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-all shadow-md hover:shadow-lg active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" />
              Continue Session
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-300 dark:hover:border-red-800 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400 transition-all active:scale-[0.98]"
            >
              <LogOut className="h-4 w-4" />
              Logout Now
            </button>
          </div>
        </Motion.div>
      </div>
    </AnimatePresence>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
}
