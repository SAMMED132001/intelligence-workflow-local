
import { Check } from "lucide-react";

export default function SuccessPopup({ setShowSuccess }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        className="
          w-full max-w-[420px]
          rounded-[24px]
          bg-white dark:bg-[#1C1C1E]
          p-6 sm:p-8
          text-center
          text-gray-900 dark:text-white
          shadow-2xl
          border border-gray-200 dark:border-gray-700
        "
      >
        {/* Success Icon */}
        <div className="mx-auto mb-5 flex h-[90px] w-[90px] items-center justify-center rounded-full bg-green-100 dark:bg-green-500/20">

          <div className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-green-500 dark:bg-green-600">
            <Check size={30} className="text-white" strokeWidth={3} />
          </div>

        </div>

        {/* Heading */}
        <h2 className="text-[20px] font-semibold text-gray-900 dark:text-white">
          Submitted Successfully!
        </h2>

        {/* Description */}
        <p className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-gray-300">
          Your ticket has been created successfully.
        </p>

        {/* Button */}
        <button
          type="button"
          onClick={() => setShowSuccess(false)}
          className="
            mt-6 w-full rounded-[12px] py-3
            bg-green-600 hover:bg-green-700
            dark:bg-green-500 dark:hover:bg-green-600
            text-white font-semibold
            transition-colors duration-200
            focus:outline-none focus:ring-2
            focus:ring-green-500 focus:ring-offset-2
            dark:focus:ring-offset-[#1C1C1E]
          "
        >
          Done
        </button>

      </div>
    </div>
  );
}
