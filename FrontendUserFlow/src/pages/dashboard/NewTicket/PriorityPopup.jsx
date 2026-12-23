import React from "react";
import { X } from "lucide-react";

export default function PriorityPopup({
  priorities,
  form,
  setForm,
  setShowPriorityDropdown,
}) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-[500px] max-h-[85vh] overflow-y-auto rounded-[20px] bg-white text-gray-900 shadow-2xl dark:bg-[#101828]">
        
        {/* Header with Cancel Button in Top-Right */}
        <div className="sticky top-0 z-10 bg-blue-500 text-white p-4 text-base sm:text-lg font-semibold flex justify-between items-center gap-3">
          <span className="min-w-0 truncate">Choose a Priority</span>
          <button
            onClick={() => setShowPriorityDropdown(false)}
            className="shrink-0 p-1 rounded-lg hover:bg-white/20 transition-colors"
            aria-label="Close popup"
          >
            <X size={22} className="text-white" />
          </button>
        </div>

        {/* Priority Options - Keeping your original design */}
        {priorities.map((item) => (
          <div
            key={item.key}
            onClick={() => {
              setForm({ ...form, priority: item.key });
              setShowPriorityDropdown(false);
            }}
            className="
              p-4
              text-gray-500
              hover:bg-gray-100
              dark:hover:bg-[#2C2C2E]
              cursor-pointer
              transition
              border-b border-gray-100 dark:border-gray-700
              last:border-b-0
            "
          >
            {item.title}
          </div>
        ))}
      </div>
    </div>
  );
}
