import { useState, useEffect, useRef } from "react";
import { User, Bell, Shield, Globe } from "lucide-react";
import { motion as Motion } from "framer-motion";
import { useOutletContext } from "react-router-dom";

import ProfileSettings from "./ProfileSettings";
import NotificationSettings from "./NotificationSettings";
import SecuritySettings from "./SecuritySettings";
import PreferenceSettings from "./PreferenceSettings";
import { useTranslation } from "../../../utils/translate";

export default function Settings() {
    const t = useTranslation();
    useOutletContext();
    const [activeTab, setActiveTab] = useState(
        localStorage.getItem("settingsTab") || "profile"
    );

    const [showSuccess, setShowSuccess] = useState(false);
    const [saveSucceeded, setSaveSucceeded] = useState(true);
    const [saving, setSaving] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");
    
    // Refs to call save methods on child components
    const profileSettingsRef = useRef();
    const notificationSettingsRef = useRef();
    const securitySettingsRef = useRef();
    const preferenceSettingsRef = useRef();

    const appVersion = import.meta.env.VITE_APP_VERSION;

    useEffect(() => {
        localStorage.setItem("settingsTab", activeTab);
    }, [activeTab]);

    const handleSave = async () => {
        if (saving) return;
        setSaving(true);
        setShowSuccess(false);
        let result = { success: true, message: t("settings_save_success") };
        
        // Call save based on active tab
        try {
            switch(activeTab) {
                case "profile":
                    if (profileSettingsRef.current) {
                        result = await profileSettingsRef.current.save();
                    }
                    break;
                case "notifications":
                    if (notificationSettingsRef.current) {
                        result = await notificationSettingsRef.current.save();
                    }
                    break;
                case "security":
                    if (securitySettingsRef.current) {
                        result = await securitySettingsRef.current.save();
                    }
                    break;
                case "preferences":
                    if (preferenceSettingsRef.current) {
                        result = await preferenceSettingsRef.current.save();
                    }
                    break;
                default:
                    break;
            }
        
        } catch (error) {
            result = { success: false, message: error.message || t("settings_save_error") };
        } finally {
            setSaving(false);
        }
        setSaveSucceeded(result.success);
        if (result.success) {
            setSuccessMessage(result.message);
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);
        } else {
            setSuccessMessage(result.message || t("settings_save_error"));
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);
        }
    };

    return (
        <div className="w-full px-0 xl:px-0 2xl:px-0 pb-10 font-[Inter]">
            {/* HEADER */}
            <div className="mb-8">
                <h1 className="text-[20px] font-semibold text-[#111827] dark:text-white sm:text-[26px]">
                    {t("settings")} {" "}
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400 sm:text-sm">
                        ({t("version")} - v{appVersion})
                    </span>
                </h1>
                <p className="text-[14px] text-[#6B7280] dark:text-gray-400 mt-1">
                    {t("settings_subtitle")}
                </p>
            </div>

            {/* MAIN */}
            <div className="flex flex-col gap-4 lg:flex-row lg:gap-8">
                {/* SIDEBAR */}
                <div className="w-full bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-[16px] p-3 space-y-2 h-fit grid grid-cols-2 gap-2 lg:w-[320px] lg:grid-cols-1 lg:gap-0 lg:space-y-2 lg:p-4">
                    {[
                        { key: "profile", label: t("profile"), desc: t("settings_profile_desc"), icon: User },
                        { key: "notifications", label: t("notifications"), desc: t("settings_notifications_desc"), icon: Bell },
                        { key: "security", label: t("privacy_security"), desc: t("settings_security_desc"), icon: Shield },
                        { key: "preferences", label: t("preferences"), desc: t("prefs_subtitle"), icon: Globe },
                    ].map((item, index) => (
                        <Motion.div
                            key={item.key}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            whileHover={{ x: 6, scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setActiveTab(item.key)}
                            className={`flex items-center gap-2 p-3 rounded-[14px] cursor-pointer transition-all duration-200 lg:gap-3 lg:p-4
${activeTab === item.key
                                    ? "bg-gradient-to-r from-[#2563EB] to-[#7C3AED] shadow-lg"
                                    : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:shadow-lg"
                                }`}
                        >
                            <Motion.div
                                className="shrink-0"
                                animate={activeTab === item.key ? { scale: 1.2 } : { scale: 1 }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                <item.icon
                                    size={18}
                                    className={`${activeTab === item.key
                                        ? "text-white"
                                        : "text-gray-500 dark:text-gray-400"
                                        }`}
                                />
                            </Motion.div>

                            <div>
                                <p
                                    className={`text-[14px] font-medium ${activeTab === item.key
                                        ? "text-white"
                                        : "text-gray-800 dark:text-white"
                                        }`}
                                >
                                    {item.label}
                                </p>
                                <p
                                    className={`text-[12px] ${activeTab === item.key
                                        ? "text-white/80"
                                        : "text-gray-500 dark:text-gray-400"
                                        } hidden lg:block`}
                                >
                                    {item.desc}
                                </p>
                            </div>
                        </Motion.div>
                    ))}
                </div>

                {/* RIGHT CONTENT with Prefilled Data */}
                <div className="min-w-0 flex-1 bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-[16px] px-4 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
                    {activeTab === "profile" && <ProfileSettings ref={profileSettingsRef} />}
                    {activeTab === "notifications" && <NotificationSettings ref={notificationSettingsRef} />}
                    {activeTab === "security" && <SecuritySettings ref={securitySettingsRef} />}
                    {activeTab === "preferences" && <PreferenceSettings ref={preferenceSettingsRef} />}

                    {/* FOOTER WITH SINGLE SAVE BUTTON */}
                    <div className="flex justify-between items-center mt-12 border-t dark:border-gray-700 pt-4">
                        <p className="text-sm text-gray-400">
                            {t("settings_save_hint")}
                        </p>

                        <Motion.button
                            onClick={handleSave}
                            disabled={saving}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.92 }}
                            transition={{ type: "spring", stiffness: 300 }}
                            className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-2 rounded-xl shadow-md hover:shadow-lg transition"
                        >
                            {saving ? t("saving") : t("save_changes")}
                        </Motion.button>
                    </div>
                </div>
            </div>

            {/* SUCCESS TOAST */}
            {showSuccess && (
                <div role={saveSucceeded ? "status" : "alert"}
                    className={"fixed top-5 left-1/2 -translate-x-1/2 text-white px-6 py-3 rounded-lg shadow-lg z-[1000] animate-in fade-in slide-in-from-top-5 duration-300 " + (saveSucceeded ? "bg-green-500" : "bg-red-600")}>
                    {t(successMessage)}
                </div>
            )}

            {/* RESPONSIVE FIX - Added below existing code. Do not modify existing code. */}
            <style>{`
                @media (max-width: 1024px) {
                    /* Stack settings tabs and right content vertically */
                    .font-\\[Inter\\] .flex.gap-8 {
                        flex-direction: column !important;
                        gap: 24px !important;
                    }
                    
                    /* Make settings sidebar tabs take full width */
                    .font-\\[Inter\\] .w-\\[320px\\] {
                        width: 100% !important;
                    }
                    
                    /* Reduce padding of right settings panel */
                    .font-\\[Inter\\] .flex-1.bg-white.dark\\:bg-gray-900.border.dark\\:border-gray-700.rounded-\\[16px\\].px-10.py-8 {
                        padding-left: 20px !important;
                        padding-right: 20px !important;
                        padding-top: 24px !important;
                        padding-bottom: 24px !important;
                    }
                }

                @media (max-width: 640px) {
                    /* Stack save changes button below text on mobile */
                    .font-\\[Inter\\] .flex.justify-between.items-center.mt-12.border-t.dark\\:border-gray-700.pt-4 {
                        flex-direction: column !important;
                        align-items: flex-start !important;
                        gap: 16px !important;
                        margin-top: 32px !important;
                    }
                }
            `}</style>
        </div>
    );
}
