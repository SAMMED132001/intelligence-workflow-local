// import { useState } from "react";
// import { User, Mail } from "lucide-react";

// function ToggleSwitch({ active, onClick }) {
//     return (
//         <div
//             onClick={onClick}
//             className={`w-[46px] h-[26px] flex items-center rounded-full p-1 cursor-pointer transition
//       ${active ? "bg-blue-500" : "bg-gray-300 dark:bg-gray-600"}`}
//         >
//             <div
//                 className={`bg-white w-[20px] h-[20px] rounded-full transition
//         ${active ? "translate-x-5" : ""}`}
//             />
//         </div>
//     );
// }

// export default function SecuritySettings() {
//     const [security, setSecurity] = useState({
//         loginAlerts: false,
//         loginHistory: false,
//     });
//     const [showDeleteModal, setShowDeleteModal] = useState(false);
//     const [showDeletedPopup, setShowDeletedPopup] = useState(false);

//     const toggleSecurity = (key) => {
//         setSecurity((prev) => ({
//             ...prev,
//             [key]: !prev[key],
//         }));
//     };

//     return (
//         <div className="w-full">
//             {/* HEADER */}
//             <div className="mb-6">
//                 <h2 className="text-[22px] xl:text-[24px] font-semibold text-[#111827] dark:text-white">
//                     Privacy & Security
//                 </h2>
//                 <p className="text-[14px] text-[#6B7280] dark:text-gray-400 mt-1">
//                     Manage your privacy and security preferences
//                 </p>
//             </div>

//             {/* TOGGLES */}
//             {/* LOGIN ALERTS */}
//             <div className="border border-gray-200 dark:border-gray-700 rounded-[16px] px-6 py-5 flex items-center justify-between bg-gray-50 dark:bg-[#0A111F]">
//                 <div className="flex items-center gap-4">
//                     <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
//                         <User size={18} className="text-gray-500" />
//                     </div>
//                     <div>
//                         <p className="font-semibold text-gray-800 dark:text-white">
//                             Login Alerts
//                         </p>
//                         <p className="text-sm text-gray-500">
//                             Email me when a new device logs in
//                         </p>
//                     </div>
//                 </div>
//                 {/* TOGGLE */}
//                 <ToggleSwitch
//                     active={security.loginAlerts}
//                     onClick={() => toggleSecurity("loginAlerts")}
//                 />
//             </div>

//             {/* LOGIN HISTORY */}
//             <div className="border border-gray-200 dark:border-gray-700 rounded-[16px] mt-4 px-6 py-5 flex items-center justify-between bg-gray-50 dark:bg-[#0A111F]">
//                 <div className="flex items-center gap-4">
//                     <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
//                         <Mail size={18} className="text-gray-500" />
//                     </div>
//                     <div>
//                         <p className="font-semibold text-gray-800 dark:text-white">
//                             Login History
//                         </p>
//                         <p className="text-sm text-gray-500">
//                             Keep a record of recent login activity
//                         </p>
//                     </div>
//                 </div>
//                 <ToggleSwitch
//                     active={security.loginHistory}
//                     onClick={() => toggleSecurity("loginHistory")}
//                 />
//             </div>

//             <div className="mt-6">
//                 <h3 className="font-semibold text-gray-800 dark:text-white mb-4">
//                     Change Password <span className="text-red-500">*</span>
//                 </h3>

//                 <div className="flex flex-col gap-4">
//                     <input
//                         placeholder="Current password"
//                         type="password"
//                         className="w-full border rounded-[14px] px-4 py-3 bg-gray-50 dark:bg-[#0A111F] dark:border-gray-700 dark:text-white"
//                     />
//                     <input
//                         placeholder="New password"
//                         type="password"
//                         className="w-full border rounded-[14px] px-4 py-3 bg-gray-50 dark:bg-[#0A111F] dark:border-gray-700 dark:text-white"
//                     />
//                     <input
//                         placeholder="Confirm new password"
//                         type="password"
//                         className="w-full border rounded-[14px] px-4 py-3 bg-gray-50 dark:bg-[#0A111F] dark:border-gray-700 dark:text-white"
//                     />
//                 </div>
//             </div>

//             {/* DIVIDER */}
//             <div className="my-6 border-t dark:border-gray-700"></div>

//             {/* DANGER ZONE */}
//             <div className="border border-red-300 dark:border-red-500/40 rounded-[14px] p-6 bg-red-50 dark:bg-red-900/20 max-w-[800px]">
//                 <p className="text-red-700 dark:text-red-400 font-semibold mb-2">
//                     Danger Zone
//                 </p>

//                 <p className="text-red-500 dark:text-red-300 mb-4">
//                     Once you delete your account, there is no going back. Please be certain.
//                 </p>

//                 <button
//                     onClick={() => setShowDeleteModal(true)}
//                     className="bg-red-600 text-white px-6 py-2 rounded-xl"
//                 >
//                     Delete Account
//                 </button>
//             </div>

//             {/* DELETE MODAL */}
//             {showDeleteModal && (
//                 <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
//                     <div className="bg-white dark:bg-gray-900 p-6 rounded-[16px] w-[380px] text-center shadow-lg dark:border dark:border-gray-700">
//                         <h3 className="text-[18px] font-semibold mb-2 dark:text-white">
//                             Delete Account?
//                         </h3>

//                         <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
//                             This action cannot be undone
//                         </p>

//                         <div className="flex justify-center gap-4">
//                             <button
//                                 onClick={() => setShowDeleteModal(false)}
//                                 className="border px-4 py-2 rounded-lg dark:border-gray-600 dark:text-white"
//                             >
//                                 Cancel
//                             </button>

//                             <button
//                                 onClick={() => {
//                                     setShowDeleteModal(false);
//                                     setShowDeletedPopup(true);
//                                     setTimeout(() => setShowDeletedPopup(false), 2000);
//                                 }}
//                                 className="bg-red-600 text-white px-4 py-2 rounded-lg"
//                             >
//                                 Delete
//                             </button>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {/* DELETED POPUP */}
//             {showDeletedPopup && (
//                 <div className="fixed top-5 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-[1000]">
//                     Account Deleted Successfully
//                 </div>
//             )}
//         </div>
//     );
// }

import { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { User, Mail, Eye, EyeOff } from "lucide-react";
import { useTranslation } from "../../../utils/translate";
import api from "../../../utils/axiosConfig";
import { useToast } from "../../../components/Toast";

function ToggleSwitch({ active, onClick }) {
    return (
        <div
            onClick={onClick}
            className={`w-[46px] h-[26px] flex items-center rounded-full p-1 cursor-pointer transition
      ${active ? "bg-blue-500" : "bg-gray-300 dark:bg-gray-600"}`}
        >
            <div
                className={`bg-white w-[20px] h-[20px] rounded-full transition
        ${active ? "translate-x-5" : ""}`}
            />
        </div>
    );
}

// Password input component with show/hide toggle and validation
function PasswordInput({ placeholder, value, onChange, className, maxLength, error }) {
    const t = useTranslation();
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative">
            <div className="relative">
                <input
                    placeholder={placeholder}
                    type={showPassword ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    maxLength={maxLength}
                    className={`w-full border rounded-[14px] px-4 py-3 pr-12 bg-gray-50 dark:bg-[#0A111F] dark:border-gray-700 dark:text-white ${className}`}
                />
                <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={t(showPassword ? "settings_hide_password" : "settings_show_password")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
            </div>
            {error && (
                <p className="text-red-500 text-sm mt-1">{t(error)}</p>
            )}
        </div>
    );
}

const SecuritySettings = forwardRef((props, ref) => {
    const t = useTranslation();
    const toast = useToast();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [security, setSecurity] = useState({
        loginAlerts: false,
        loginHistory: false,
    });
    const [passwordData, setPasswordData] = useState({
        current_password: "",
        new_password: "",
        confirm_password: "",
    });
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showDeletedPopup, setShowDeletedPopup] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    
    // Validation states for password fields
    const [currentPasswordError, setCurrentPasswordError] = useState("");
    const [newPasswordError, setNewPasswordError] = useState("");
    const [confirmPasswordError, setConfirmPasswordError] = useState("");
        // ========== SOUND EFFECT FOR TOGGLES ==========
    const playToggleSound = () => {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = 800;
            oscillator.type = 'sine';
            gainNode.gain.value = 0.1;
            
            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.1);
        } catch (error) {
            console.log('Sound playback failed:', error);
        }
    };

    useEffect(() => {
        fetchSecuritySettings();
    }, []);

    useImperativeHandle(ref, () => ({
        save: handleSave
    }));

    const fetchSecuritySettings = async () => {
        try {
            setLoading(true);
            const storedUser = JSON.parse(localStorage.getItem("user"));

            if (!storedUser?.id) {
                setLoading(false);
                return;
            }

            const response = await api.get(`/users/${storedUser.id}/security-settings`);
            console.log("Security settings fetched:", response.data);

            setSecurity({
                loginAlerts: response.data.login_alerts ?? false,
                loginHistory: response.data.login_history ?? false,
            });
        } catch (error) {
            console.error("Error fetching security settings:", error);
            if (toast && typeof toast.error === 'function') {
                toast.error(t("settings_security_load_error"), {
                    title: t("settings_error_title"),
                    duration: 3000,
                });
            }
        } finally {
            setLoading(false);
        }
    };

    // Function to save security settings to database
    const saveSecuritySettingsToDB = async (updatedSecurity) => {
        try {
            setSaving(true);

            const storedUser = JSON.parse(localStorage.getItem("user"));

            const response = await api.put(
                `/users/${storedUser.id}/security-settings`,
                {
                    login_alerts: updatedSecurity.loginAlerts,
                    login_history: updatedSecurity.loginHistory,
                }
            );

            console.log("Security settings saved:", response.data);

            setSuccessMessage("settings_save_success");
            setError("");

            if (toast && typeof toast.success === 'function') {
                toast.success(t("settings_security_save_success"), {
                    title: t("settings_success_title"),
                    duration: 3000,
                });
            }

            setTimeout(() => {
                setSuccessMessage("");
            }, 3000);

            return true;

        } catch (error) {
            console.error("Error saving security settings:", error);

            let errorMsg = "settings_save_error";
            if (error.response?.data?.detail) {
                if (typeof error.response.data.detail === 'string') {
                    errorMsg = error.response.data.detail;
                } else if (Array.isArray(error.response.data.detail)) {
                    errorMsg = error.response.data.detail.map(e => e.msg || JSON.stringify(e)).join(', ');
                } else if (typeof error.response.data.detail === 'object') {
                    errorMsg = JSON.stringify(error.response.data.detail);
                }
            } else if (error.message) {
                errorMsg = error.message;
            }

            setError(errorMsg);
            setSuccessMessage("");

            if (toast && typeof toast.error === 'function') {
                toast.error(t(errorMsg), {
                    title: t("settings_error_title"),
                    duration: 4000,
                });
            }

            setTimeout(() => {
                setError("");
            }, 4000);

            return false;

        } finally {
            setSaving(false);
        }
    };

    const handleSave = async () => {
        const success = await saveSecuritySettingsToDB(security);

        return {
            success: success,
            message: success
                ? t("settings_security_save_success")
                : t("settings_security_save_error")
        };
    };

       const toggleSecurity = async (key) => {
        // PLAY SOUND WHEN TOGGLED
        playToggleSound();
        
        // Update local state
        const newSecurityState = {
            ...security,
            [key]: !security[key],
        };
        setSecurity(newSecurityState);

        // Auto-save to database immediately
        await saveSecuritySettingsToDB(newSecurityState);
    };
    
    // ========== PASSWORD VALIDATION FUNCTIONS ==========

    // Validate current password (just check if not empty)
    const validateCurrentPassword = (value) => {
        if (!value || value.trim() === "") {
            setCurrentPasswordError("settings_current_password_required");
            return false;
        }
        setCurrentPasswordError("");
        return true;
    };

    // Validate new password: max 25 chars, at least 8 chars, contains number and special character
    const validateNewPassword = (value) => {
        if (!value || value.trim() === "") {
            setNewPasswordError("settings_new_password_required");
            return false;
        }
        if (value.length > 25) {
            setNewPasswordError("settings_password_max_length");
            return false;
        }
        if (value.length < 8) {
            setNewPasswordError("settings_password_min_length");
            return false;
        }
        if (!/\d/.test(value)) {
            setNewPasswordError("settings_password_number_required");
            return false;
        }
        if (!/[!@#$%^&*()_+\-=\[\]{};:'"\\|,.<>\/?]/.test(value)) {
            setNewPasswordError("settings_password_special_required");
            return false;
        }
        setNewPasswordError("");
        return true;
    };

    // Validate confirm password: must match new password
    const validateConfirmPassword = (value) => {
        if (!value || value.trim() === "") {
            setConfirmPasswordError("settings_confirm_password_required");
            return false;
        }
        if (value !== passwordData.new_password) {
            setConfirmPasswordError("settings_password_mismatch");
            return false;
        }
        setConfirmPasswordError("");
        return true;
    };

    // ========== HANDLER FUNCTIONS ==========

    const handleCurrentPasswordChange = (e) => {
        const value = e.target.value;
        setPasswordData({ ...passwordData, current_password: value });
        if (value) {
            validateCurrentPassword(value);
        } else {
            setCurrentPasswordError("");
        }
    };

    const handleNewPasswordChange = (e) => {
        const value = e.target.value;
        setPasswordData({ ...passwordData, new_password: value });
        validateNewPassword(value);
        // Also re-validate confirm password if it has a value
        if (passwordData.confirm_password) {
            validateConfirmPassword(passwordData.confirm_password);
        }
    };

    const handleConfirmPasswordChange = (e) => {
        const value = e.target.value;
        setPasswordData({ ...passwordData, confirm_password: value });
        validateConfirmPassword(value);
    };

    // Validate all password fields before submission
    const validateAllPasswordFields = () => {
        const isCurrentValid = validateCurrentPassword(passwordData.current_password);
        const isNewValid = validateNewPassword(passwordData.new_password);
        const isConfirmValid = validateConfirmPassword(passwordData.confirm_password);

        // Check for any errors
        if (currentPasswordError || newPasswordError || confirmPasswordError) {
            return false;
        }

        return isCurrentValid && isNewValid && isConfirmValid;
    };

    const handlePasswordChange = async () => {
        setError("");
        setSuccessMessage("");

        // Validate all fields
        if (!validateAllPasswordFields()) {
            const errorMsg = "settings_validation_errors";
            setError(errorMsg);
            if (toast && typeof toast.error === 'function') {
                toast.error(t(errorMsg), {
                    title: t("settings_validation_title"),
                    duration: 4000,
                });
            }
            setTimeout(() => setError(""), 4000);
            return;
        }

        // Check if new password is the same as current password
        if (passwordData.current_password === passwordData.new_password) {
            const errorMsg = "settings_password_same";
            setError(errorMsg);
            if (toast && typeof toast.error === 'function') {
                toast.error(t(errorMsg), {
                    title: t("settings_validation_title"),
                    duration: 4000,
                });
            }
            setTimeout(() => setError(""), 4000);
            return;
        }

        try {
            // ✅ Send the password data as JSON
            const response = await api.put("/account/change-password",
                {
                    current_password: passwordData.current_password,
                    new_password: passwordData.new_password,
                },
                {
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            );

            console.log("Password change response:", response.data);

            // Reset form
            setPasswordData({
                current_password: "",
                new_password: "",
                confirm_password: "",
            });

            // Clear validation errors
            setCurrentPasswordError("");
            setNewPasswordError("");
            setConfirmPasswordError("");

            setSuccessMessage("settings_password_save_success");

            if (toast && typeof toast.success === 'function') {
                toast.success(t("settings_password_save_success") + " \u2705", {
                    title: t("settings_success_title"),
                    duration: 3000,
                });
            }

            // Clear success message after 3 seconds
            setTimeout(() => setSuccessMessage(""), 3000);

        } catch (error) {
            console.error("Error changing password:", error);
            console.error("Error response:", error.response?.data);
            
            // ✅ Extract error message from 422 or 400 response
            let errorMsg = "settings_password_save_error";
            
            if (error.response) {
                const data = error.response.data;
                
                // Check if it's a 422 validation error (FastAPI format)
                if (error.response.status === 422 && data.detail) {
                    if (Array.isArray(data.detail)) {
                        // FastAPI validation error format
                        errorMsg = data.detail.map(e => {
                            if (e.msg) return e.msg;
                            if (e.message) return e.message;
                            return JSON.stringify(e);
                        }).join(', ');
                    } else if (typeof data.detail === 'string') {
                        errorMsg = data.detail;
                    } else {
                        errorMsg = JSON.stringify(data.detail);
                    }
                } 
                // Check if it's a 400 error with detail
                else if (data.detail) {
                    if (typeof data.detail === 'string') {
                        errorMsg = data.detail;
                    } else if (Array.isArray(data.detail)) {
                        errorMsg = data.detail.map(e => e.msg || JSON.stringify(e)).join(', ');
                    }
                } 
                // Check for message field
                else if (data.message) {
                    errorMsg = data.message;
                }
            } else if (error.message) {
                errorMsg = error.message;
            }

            setError(errorMsg);

            if (toast && typeof toast.error === 'function') {
                toast.error(t(errorMsg), {
                    title: t("settings_error_title"),
                    duration: 4000,
                });
            }

            // Clear error after 4 seconds
            setTimeout(() => setError(""), 4000);
        }
    };

    const handleDeleteAccount = async () => {
        try {
            const storedUser = JSON.parse(localStorage.getItem("user"));
            await api.delete(`/users/${storedUser.id}/delete-account`);

            setShowDeleteModal(false);
            setShowDeletedPopup(true);

            if (toast && typeof toast.info === 'function') {
                toast.info(t("settings_account_delete_success"), {
                    title: t("settings_account_deleted_title"),
                    duration: 3000,
                });
            }

            // Clear localStorage and redirect to login
            setTimeout(() => {
                localStorage.removeItem("user");
                localStorage.removeItem("rememberEmail");
                localStorage.removeItem("rememberedUsername");
                localStorage.removeItem("userStatus");
                sessionStorage.clear();
                window.location.href = "/login";
            }, 2000);

        } catch (error) {
            console.error("Error deleting account:", error);
            
            let errorMsg = "settings_account_delete_error";
            if (error.response?.data?.detail) {
                if (typeof error.response.data.detail === 'string') {
                    errorMsg = error.response.data.detail;
                } else if (Array.isArray(error.response.data.detail)) {
                    errorMsg = error.response.data.detail.map(e => e.msg || JSON.stringify(e)).join(', ');
                }
            } else if (error.response?.data?.message) {
                errorMsg = error.response.data.message;
            } else if (error.message) {
                errorMsg = error.message;
            }
            
            if (toast && typeof toast.error === 'function') {
                toast.error(t(errorMsg), {
                    title: t("settings_error_title"),
                    duration: 4000,
                });
            }
            
            setShowDeleteModal(false);
        }
    };

    if (loading) {
        return (
            <div className="w-full flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2 text-gray-600 dark:text-gray-400">{t("settings_security_loading")}</span>
            </div>
        );
    }

    return (
        <div className="w-full">
            {/* HEADER */}
            <div className="mb-6">
                <h2 className="text-[22px] xl:text-[24px] font-semibold text-[#111827] dark:text-white">
                    {t("privacy_security")}
                </h2>
                <p className="text-[14px] text-[#6B7280] dark:text-gray-400 mt-1">
                    {t("settings_security_subtitle")}
                </p>
            </div>

            {/* Quick save indicator */}
            {saving && (
                <div className="mb-4 p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-blue-600 dark:text-blue-400 text-sm text-center">
                    {t("saving")}
                </div>
            )}

            {successMessage && !saving && (
                <div className="mb-4 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl text-green-600 dark:text-green-400 text-sm text-center">
                    {t(successMessage)}
                </div>
            )}

            {error && (
                <div className="mb-4 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-sm text-center">
                    {t(error)}
                </div>
            )}

            {/* TOGGLES */}
            {/* LOGIN ALERTS */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-[16px] px-6 py-5 flex items-center justify-between bg-gray-50 dark:bg-[#0A111F]">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <User size={18} className="text-gray-500" />
                    </div>
                    <div>
                        <p className="font-semibold text-gray-800 dark:text-white">
                            {t("settings_login_alerts")}
                        </p>
                        <p className="text-sm text-gray-500">
                            {t("settings_login_alerts_desc")}
                        </p>
                    </div>
                </div>
                <ToggleSwitch
                    active={security.loginAlerts}
                    onClick={() => toggleSecurity("loginAlerts")}
                />
            </div>

            {/* LOGIN HISTORY */}
            <div className="border border-gray-200 dark:border-gray-700 rounded-[16px] mt-4 px-6 py-5 flex items-center justify-between bg-gray-50 dark:bg-[#0A111F]">
                <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <Mail size={18} className="text-gray-500" />
                    </div>
                    <div>
                        <p className="font-semibold text-gray-800 dark:text-white">
                            {t("settings_login_history")}
                        </p>
                        <p className="text-sm text-gray-500">
                            {t("settings_login_history_desc")}
                        </p>
                    </div>
                </div>
                <ToggleSwitch
                    active={security.loginHistory}
                    onClick={() => toggleSecurity("loginHistory")}
                />
            </div>

            {/* CHANGE PASSWORD SECTION */}
            <div className="mt-6">
                <h3 className="font-semibold text-gray-800 dark:text-white mb-4">
                    {t("settings_change_password")} <span className="text-red-500">*</span>
                </h3>

                <div className="flex flex-col gap-4">
                    <PasswordInput
                        placeholder={t("settings_current_password")}
                        value={passwordData.current_password}
                        onChange={handleCurrentPasswordChange}
                        maxLength={25}
                        error={currentPasswordError}
                    />
                    <PasswordInput
                        placeholder={t("settings_new_password")}
                        value={passwordData.new_password}
                        onChange={handleNewPasswordChange}
                        maxLength={25}
                        error={newPasswordError}
                    />
                    <PasswordInput
                        placeholder={t("settings_confirm_password")}
                        value={passwordData.confirm_password}
                        onChange={handleConfirmPasswordChange}
                        maxLength={25}
                        error={confirmPasswordError}
                    />
                    {/* Password requirements info */}
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 space-y-1">
                        <p>{t("settings_password_requirements")}</p>
                        <ul className="list-disc list-inside ml-2 space-y-0.5">
                            <li>{t("settings_password_length_hint")}</li>
                            <li>{t("settings_password_number_hint")}</li>
                            <li>{t("settings_password_special_hint")}</li>
                        </ul>
                        <p className="text-gray-400 mt-1">
                            {passwordData.new_password.length}{t("settings_characters_25")}
                        </p>
                    </div>
                </div>

                <div className="flex justify-end mt-4">
                    <button
                        onClick={handlePasswordChange}
                        className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-2 rounded-xl shadow-md hover:shadow-lg transition"
                    >
                        {t("settings_update_password")}
                    </button>
                </div>
            </div>

            {/* DIVIDER */}
            <div className="my-6 border-t dark:border-gray-700"></div>

            {/* DANGER ZONE */}
            <div className="border border-red-300 dark:border-red-500/40 rounded-[14px] p-6 bg-red-50 dark:bg-red-900/20 max-w-[800px]">
                <p className="text-red-700 dark:text-red-400 font-semibold mb-2">
                    {t("settings_danger_zone")}
                </p>
                <p className="text-red-500 dark:text-red-300 mb-4">
                    {t("settings_delete_account_hint")}
                </p>
                <button
                    onClick={() => setShowDeleteModal(true)}
                    className="bg-red-600 text-white px-6 py-2 rounded-xl hover:bg-red-700 transition"
                >
                    {t("settings_delete_account")}
                </button>
            </div>

            {/* DELETE MODAL */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="w-[calc(100vw-2rem)] max-w-[380px] rounded-[16px] bg-white p-6 text-center shadow-lg dark:border dark:border-gray-700 dark:bg-gray-900 sm:w-[380px]">
                        <h3 className="text-[18px] font-semibold mb-2 dark:text-white">
                            {t("settings_delete_account_confirm")}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                            {t("settings_delete_irreversible")}
                        </p>
                        <div className="flex justify-center gap-4">
                            <button
                                onClick={() => setShowDeleteModal(false)}
                                className="border px-4 py-2 rounded-lg dark:border-gray-600 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                            >
                                {t("settings_cancel")}
                            </button>
                            <button
                                onClick={handleDeleteAccount}
                                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition"
                            >
                                {t("settings_delete")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETED POPUP */}
            {showDeletedPopup && (
                <div className="fixed top-5 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-[1000] animate-pulse">
                    {t("settings_account_deleted_popup")}
                </div>
            )}
        </div>
    );
});

SecuritySettings.displayName = "SecuritySettings";

export default SecuritySettings;