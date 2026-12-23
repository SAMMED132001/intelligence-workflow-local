import {
  useState,
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
} from "react";
import { Globe, Clock, Calendar, Volume2, Type, Sun, Mail } from "lucide-react";
import {
  useTranslation,
  preferenceOptionLabel,
} from "../../../utils/translate";
import {
  defaults,
  getSavedPreferences,
  fetchPreferences,
  savePreferences,
} from "../../../utils/axiosConfig";

const PreferenceSettings = forwardRef((props, ref) => {
  const t = useTranslation();
  const [savedPreferences] = useState(getSavedPreferences);
  const [loading, setLoading] = useState(!savedPreferences);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [preferences, setPreferences] = useState(
    () => savedPreferences || defaults,
  );
  const dirty = useRef({});
  const latestSaved = useRef(savedPreferences || defaults);
  const loaded = useRef(!!savedPreferences);
  const savePending = useRef(false);

  useEffect(() => {
    let active = true;
    const receive = (saved) => {
      if (!active || !saved) return;
      loaded.current = true;
      latestSaved.current = saved;
      for (const key of Object.keys(dirty.current)) {
        if (dirty.current[key] === saved[key]) delete dirty.current[key];
      }
      setPreferences({ ...saved, ...dirty.current });
      setLoadError("");
      setLoading(false);
    };
    const onChange = (event) => receive(event.detail);
    const onStorage = (event) => {
      if (
        event.key === "userPreferences" ||
        event.key === "userPreferencesOwner" ||
        event.key === null
      ) {
        receive(getSavedPreferences());
      }
    };
    window.addEventListener("preferencesChanged", onChange);
    window.addEventListener("storage", onStorage);
    fetchPreferences()
      .then(receive)
      .catch(() => {
        if (active && !loaded.current) {
          setLoadError("prefs_load_error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      window.removeEventListener("preferencesChanged", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const changePreference = (key, value) => {
    if (value === latestSaved.current[key]) {
      delete dirty.current[key];
    } else {
      dirty.current = { ...dirty.current, [key]: value };
    }
    setPreferences((previous) => ({ ...previous, [key]: value }));
  };

  const handleSave = async () => {
    if (!loaded.current) {
      return { success: false, message: t("prefs_load_required") };
    }
    if (savePending.current) {
      return { success: false, message: t("prefs_saving") };
    }
    savePending.current = true;
    setSaving(true);
    try {
      const saved = await savePreferences(dirty.current);
      dirty.current = {};
      latestSaved.current = saved;
      setPreferences(saved);
      return { success: true, message: t("prefs_save_success") };
    } catch (error) {
      console.error("Preference save failed:", error);
      return {
        success: false,
        message: t("prefs_save_error"),
      };
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };

  useImperativeHandle(ref, () => ({ save: handleSave }));

  const preferenceOptions = [
    {
      key: "language",
      label: t("prefs_language"),
      description: t("prefs_language_desc"),
      icon: Globe,
      type: "select",
      options: ["English", "Spanish", "French", "German", "Hindi", "Japanese"],
    },
    {
      key: "timezone",
      label: t("prefs_timezone"),
      description: t("prefs_timezone_desc"),
      icon: Clock,
      type: "select",
      options: [
        "Asia/Kolkata",
        "America/New_York",
        "Europe/London",
        "Asia/Dubai",
        "Australia/Sydney",
        "Asia/Tokyo",
      ],
    },
    {
      key: "dateFormat",
      label: t("prefs_date_format"),
      description: t("prefs_date_format_desc"),
      icon: Calendar,
      type: "select",
      options: ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"],
    },
    {
      key: "timeFormat",
      label: t("prefs_time_format"),
      description: t("prefs_time_format_desc"),
      icon: Clock,
      type: "select",
      options: ["12h", "24h"],
    },
    {
      key: "fontSize",
      label: t("prefs_font_size"),
      description: t("prefs_font_size_desc"),
      icon: Type,
      type: "select",
      options: ["small", "medium", "large"],
    },
    {
      key: "theme",
      label: t("prefs_theme"),
      description: t("prefs_theme_desc"),
      icon: Sun,
      type: "select",
      options: ["light", "dark"],
    },
    {
      key: "soundEnabled",
      label: t("prefs_sound_effects"),
      description: t("prefs_sound_effects_desc"),
      icon: Volume2,
      type: "toggle",
    },
    {
      key: "emailNotifications",
      label: t("prefs_email_summary"),
      description: t("prefs_email_summary_desc"),
      icon: Mail,
      type: "toggle",
    },
  ];

  if (loading) {
    return (
      <div className="w-full flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">{t("prefs_loading")}</span>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-6">
        <h2 className="text-[22px] xl:text-[24px] font-semibold text-[#111827] dark:text-white">
          {t("preferences")}
        </h2>
        <p className="text-[14px] text-[#6B7280] dark:text-gray-400 mt-1">
          {t("prefs_subtitle")}
        </p>
      </div>

      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        {t("prefs_shared_hint")}
      </p>
      {loadError && (
        <div role="alert" className="mb-4 text-sm text-red-600">
          {t(loadError)}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="ml-2 underline"
          >
            {t("reload")}
          </button>
        </div>
      )}
      <div className="space-y-4">
        {preferenceOptions.map((option) => (
          <div
            key={option.key}
            className="w-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 rounded-[14px] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 transition"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center shrink-0">
                <option.icon
                  size={18}
                  className="text-gray-500 dark:text-gray-400"
                />
              </div>
              <div className="min-w-0">
                <p className="break-normal font-semibold text-[15px] text-gray-800 dark:text-white">
                  {option.label}
                </p>
                <p className="break-normal text-[13px] text-gray-500 dark:text-gray-400">
                  {option.description}
                </p>
              </div>
            </div>

            {option.type === "toggle" ? (
              <div
                onClick={() =>
                  !saving &&
                  !loadError &&
                  changePreference(option.key, !preferences[option.key])
                }
                className={`w-[46px] h-[26px] flex items-center rounded-full p-1 cursor-pointer transition
                                    ${
                                      preferences[option.key]
                                        ? "bg-gradient-to-r from-[#2563EB] to-[#7C3AED]"
                                        : "bg-gray-300 dark:bg-gray-600"
                                    }`}
              >
                <div
                  className={`bg-white w-[20px] h-[20px] rounded-full transition
                                        ${preferences[option.key] ? "translate-x-5" : ""}`}
                />
              </div>
            ) : (
              <select
                value={preferences[option.key]}
                disabled={saving || !!loadError}
                aria-label={option.label}
                onChange={(e) => changePreference(option.key, e.target.value)}
                className="w-[42%] shrink-0 px-2 sm:w-auto sm:px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {option.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {preferenceOptionLabel(option.key, opt)}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
});

PreferenceSettings.displayName = "PreferenceSettings";

export default PreferenceSettings;
