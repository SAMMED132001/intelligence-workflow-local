export default function TakeTaskPopup({
  onClose,
  onConfirm,
}) {
  return (
    <div
      className="
        fixed inset-0 z-50
        flex items-center justify-center
        bg-[#020817]/80 backdrop-blur-sm
        px-0 sm:px-0
        animate-in fade-in duration-200
      "
    >
      <div
        className="
          relative w-full max-w-[680px]
          rounded-[24px]
          bg-white dark:bg-[#101828]
          shadow-2xl
          border border-gray-200 dark:border-slate-700/70
          p-5 sm:p-6 md:p-8
          animate-in fade-in zoom-in-95
          duration-300
          ease-out
        "
      >
        {/* CLOSE */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="
            absolute
            top-4 right-4
            sm:top-6 sm:right-6
            w-9 h-9
            flex items-center justify-center
            rounded-full
            text-[#64748B]
            hover:text-black
            dark:hover:text-white
            hover:bg-gray-100
            dark:hover:bg-slate-800
            transition-all duration-200
            hover:rotate-90
            hover:scale-105
            active:scale-90
          "
        >
          ✕
        </button>

        {/* CONTENT */}
        <div className="pr-8 sm:pr-10">
          {/* TITLE */}
          <h2
            className="
              text-2xl
              sm:text-3xl
              md:text-[42px]
              font-bold
              text-[#3B82F6]
              leading-tight
              tracking-tight
              animate-in slide-in-from-bottom-2
              duration-300
            "
          >
            Do you take this task?
          </h2>

          {/* SUBTITLE */}
          <p
            className="
              text-sm
              sm:text-base
              md:text-[18px]
              text-[#64748B]
              dark:text-slate-300
              mt-3 sm:mt-5
              leading-relaxed
              animate-in slide-in-from-bottom-2
              duration-500
            "
          >
            This action will assign the task to you
          </p>
        </div>

        {/* BUTTONS */}
        <div
          className="
            flex
            flex-col
            sm:flex-row
            items-stretch
            gap-3 sm:gap-4
            mt-7 sm:mt-10
            animate-in slide-in-from-bottom-3
            duration-500
          "
        >
          {/* CANCEL */}
          <button
            onClick={onClose}
            className="
              w-full
              sm:flex-1
              h-12
              sm:h-14
              md:h-[64px]
              rounded-2xl
              border border-[#D1D5DB]
              dark:border-slate-700
              text-[#374151]
              dark:text-white
              text-lg
              sm:text-xl
              md:text-[28px]
              font-medium
              bg-white
              dark:bg-[#101828]
              hover:bg-gray-50
              dark:hover:bg-slate-800
              hover:border-gray-400
              dark:hover:border-slate-600
              transition-all duration-200
              hover:-translate-y-0.5
              active:scale-[0.98]
              focus:outline-none
              focus:ring-2
              focus:ring-gray-300
              dark:focus:ring-slate-600
            "
          >
            Cancel
          </button>

          {/* YES */}
          <button
            onClick={onConfirm}
            className="
              w-full
              sm:flex-1
              h-12
              sm:h-14
              md:h-[64px]
              rounded-2xl
              bg-[#3B82F6]
              text-white
              text-lg
              sm:text-xl
              md:text-[28px]
              font-medium
              shadow-sm
              hover:bg-blue-600
              hover:shadow-lg
              transition-all duration-200
              hover:-translate-y-0.5
              active:scale-[0.98]
              focus:outline-none
              focus:ring-2
              focus:ring-blue-300
              dark:focus:ring-blue-800
            "
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
}