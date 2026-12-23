export default function ClearAllPopup({
  onClose,
  onConfirm,
}) {
  return (
    <div className="fixed inset-0 bg-black/30 flex justify-center items-center z-50 px-4">

      <div className="bg-white dark:bg-[#111827] rounded-3xl p-8 w-full max-w-md text-center shadow-xl border dark:border-slate-700">

        <h3 className="text-xl font-semibold text-[#111827] dark:text-white mb-3">
          Clear all notifications?
        </h3>

        <p className="text-gray-500 dark:text-slate-300 mb-6">
          This will remove all notifications permanently.
        </p>

        <div className="flex justify-center gap-4">

          <button
            onClick={onClose}
            className="
              px-5 py-3
              rounded-2xl
              border border-gray-200
              dark:border-slate-700
              text-[#475569]
              dark:text-white
              hover:bg-gray-50
              dark:hover:bg-slate-800
            "
          >
            Cancel
          </button>

          <button
            onClick={onConfirm}
            className="
              px-5 py-3
              rounded-2xl
              bg-red-500
              hover:bg-red-600
              text-white
            "
          >
            Clear All
          </button>

        </div>
      </div>
    </div>
  );
}