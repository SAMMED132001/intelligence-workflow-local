import { X } from "lucide-react";

export default function CancelPopup({ setShowCancelModal }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-[720px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1C1C1E] rounded-[24px] sm:rounded-[32px] px-5 py-6 sm:p-12 shadow-2xl">

        {/* CLOSE */}
        <button
          type="button"
          onClick={() => setShowCancelModal(false)}
          aria-label="Close"
          className="absolute top-4 right-4 sm:top-8 sm:right-8 p-1"
        >
          <X className="w-6 h-6 sm:w-[34px] sm:h-[34px] text-gray-400" />
        </button>

        {/* TITLE (right padding keeps it clear of the close icon) */}
        <h2 className="mt-4 sm:mt-6 px-8 sm:px-0 text-lg sm:text-[30px] leading-snug font-semibold text-center text-black dark:text-white">
          Do you want to discard this ticket ?
        </h2>

        {/* BUTTONS: stacked full-width on mobile, side by side from sm up */}
        <div className="mt-7 sm:mt-16 flex flex-col-reverse sm:flex-row sm:justify-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setShowCancelModal(false)}
            className="w-full sm:w-[220px] h-[46px] sm:h-[62px] rounded-[14px] border-2 border-red-400 text-red-500 text-base sm:text-[30px] font-medium bg-white"
          >
            No
          </button>

          <button
            type="button"
            onClick={() => {
              setShowCancelModal(false);
              window.location.reload();
            }}
            className="w-full sm:w-[220px] h-[46px] sm:h-[62px] rounded-[14px] bg-[#FF3131] text-white text-base sm:text-[30px] font-medium shadow-[0_12px_30px_rgba(255,49,49,0.35)]"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}
