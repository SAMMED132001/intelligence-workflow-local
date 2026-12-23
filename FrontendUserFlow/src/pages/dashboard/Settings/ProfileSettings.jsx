import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import { useTranslation } from "../../../utils/translate";
import api from "../../../utils/axiosConfig";
import settingProfile from "../../../assets/dashboard/setting-profile.jpg";

// ========== PROFILE PICTURE UPLOAD CONSTANTS ==========
const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
];

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// ========== GET INITIALS FROM FULL NAME ==========
function getInitials(fullName) {
    if (!fullName || !fullName.trim()) return "?";
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 1) {
        return parts[0].charAt(0).toUpperCase();
    }
    return (
        parts[0].charAt(0).toUpperCase() +
        parts[parts.length - 1].charAt(0).toUpperCase()
    );
}

const ProfileSettings = forwardRef((props, ref) => {
    const t = useTranslation();
    const [image, setImage] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const fileRef = useRef();
    const [removePicture, setRemovePicture] = useState(false);  
    const [showRemoveModal, setShowRemoveModal] = useState(false);

    // Validation states
    const [nameError, setNameError] = useState("");
    const [contactError, setContactError] = useState("");
    const [imageError, setImageError] = useState("");

    const [form, setForm] = useState({
        full_name: "",
        email: "",
        role: "",
        department: "",
        contact: "",
    });
    
    useEffect(() => {
        fetchProfile();
    }, []);

    useImperativeHandle(ref, () => ({
        save: handleSave
    }));

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setError(null);
            
            const storedUser = JSON.parse(localStorage.getItem("user"));
            console.log("Stored User:", storedUser);

            if (!storedUser?.id) {
                setError("settings_profile_user_missing");
                setLoading(false);
                return;
            }

            const response = await api.get(`/users/${storedUser.id}`);
            const user = response.data;
            console.log("API Response:", user);

            setForm({
                full_name: user.full_name || "",
                email: user.email || "",
                role: user.role || "",
                department: user.department || "",
                contact: String(user.contact || "").replace(/^\+91[\s-]*/, ""),
            });

            // Clear validation errors
            setNameError("");
            setContactError("");
            setImageError("");

            // Handle profile picture - matches your database column name
            // Prefer profile_picture_url (backend gives the correct path)
if (user.profile_picture_url) {
    // Add cache-buster so browser always fetches the fresh image
    const cacheBuster = `?v=${Date.now()}`;
    const imageUrl = user.profile_picture_url.startsWith("http")
        ? user.profile_picture_url + cacheBuster
        : `${API_BASE_URL}${user.profile_picture_url}${cacheBuster}`;
    console.log("Profile image URL:", imageUrl);
    setImage(imageUrl);
} else if (user.profile_picture) {
    const cacheBuster = `?v=${Date.now()}`;
    const imageUrl = user.profile_picture.startsWith("http")
        ? user.profile_picture + cacheBuster
        : `${API_BASE_URL}/profilepic_uploads/${user.profile_picture}${cacheBuster}`;
    console.log("Profile image URL (fallback):", imageUrl);
    setImage(imageUrl);
} else {
    setImage(null);
}

        } catch (error) {
            console.error("PROFILE FETCH ERROR:", error);
            setError(error.response?.data?.message || "settings_profile_load_error");
        } finally {
            setLoading(false);
        }
    };

    // ========== VALIDATION FUNCTIONS ==========
    
    // Validate Full Name: max 30 chars, no numbers, no special characters
    const validateFullName = (value) => {
        if (!value || value.trim() === "") {
            setNameError("");
            return true;
        }
        if (value.length > 30) {
            setNameError("settings_name_max_length");
            return false;
        }
        if (/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u20E3\uFE0F]/u.test(value)) {
            setNameError("settings_name_no_emoji");
            return false;
        }
        if (/\d/.test(value)) {
            setNameError("settings_name_no_numbers");
            return false;
        }
        if (/[!@#$%^&*()_+\-=\[\]{};:'"\\|,.<>\/?]+/.test(value)) {
            setNameError("settings_name_no_special");
            return false;   
        }
        setNameError("");
        return true;
    };

    // Validate Contact: 10 digits starting with 6, 7, 8, or 9.
    const validateContact = (value) => {
        if (!value || value.trim() === "") {
            setContactError("");
            return true;
        }
        if (!/^[6-9]/.test(value)) {
            setContactError("settings_contact_invalid_start");
            return false;
        }
        if (!/^\d{10}$/.test(value)) {
            setContactError("settings_contact_exact_digits");
            return false;
        }
        setContactError("");
        return true;
    };

    // Validate Image: max 5MB, only JPG/PNG/GIF/WebP
const validateImage = (file) => {
    if (!file) {
        setImageError("");
        return true;
    }

    // 1. Size check
    if (file.size > MAX_FILE_SIZE) {
        setImageError("settings_picture_max_size");
        return false;
    }

    // 2. Strict MIME type check
    const mime = (file.type || "").toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(mime)) {
        setImageError("settings_picture_invalid_format");
        return false;
    }

    // 3. Extension check (defence in depth)
    const name = (file.name || "").toLowerCase();
    const hasValidExt = ALLOWED_EXTENSIONS.some(ext => name.endsWith(ext));
    if (!hasValidExt) {
        setImageError("settings_picture_invalid_format");
        return false;
    }

    setImageError("");
    return true;
};

    // ========== HANDLER FUNCTIONS ==========

    const handleFullNameChange = (e) => {
        const value = e.target.value;
        setForm({ ...form, full_name: value });
        validateFullName(value);
    };

    const handleContactChange = (e) => {
        const value = e.target.value.replace(/^\+91[\s-]*/, '').replace(/\D/g, '').slice(0, 10);
        setForm({ ...form, contact: value });
        validateContact(value);
    };

    const handleUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Validate the image
            if (validateImage(file)) {
                // Show preview immediately
                setImage(URL.createObjectURL(file));
                setRemovePicture(false); 
                console.log("Image selected:", file.name, "Size:", (file.size / 1024 / 1024).toFixed(2), "MB");
                setImageError("");
            } else {
                // Clear the file input if validation fails
                if (fileRef.current) {
                    fileRef.current.value = "";
                }
            }
        }
    };

    const handleRemove = () => {
    // Just open the modal — do NOT mark for removal yet
    setShowRemoveModal(true);
};

// Called when user clicks "Yes, Remove" inside the modal
const confirmRemove = () => {
    setRemovePicture(true);
    setImage(null);
    setImageError("");
    if (fileRef.current) {
        fileRef.current.value = "";
    }
    setShowRemoveModal(false);
};

// Called when user clicks "Cancel" inside the modal
const cancelRemove = () => {
    setShowRemoveModal(false);
};

    // Validate all mandatory profile fields before saving.
    const validateAllFields = () => {
        const isNameValid = validateFullName(form.full_name);
        const isContactValid = validateContact(form.contact);

        if (!form.full_name || form.full_name.trim() === "") {
            setNameError("settings_name_required");
        }

        if (!form.contact || form.contact.trim() === "") {
            setContactError("settings_contact_required");
        }

        const isNamePresent = Boolean(form.full_name?.trim());
        const isContactPresent = Boolean(form.contact?.trim());
        return isNamePresent && isContactPresent && isNameValid && isContactValid && !imageError;
    };

    const handleSave = async () => {
    try {
        // Validate all fields before saving
        if (!validateAllFields()) {
            return { 
                success: false, 
                message: t("settings_validation_before_save") 
            };
        }

        const newFile = fileRef.current?.files[0] || null;

        // ============ STEP 1: Handle picture REMOVAL ============
        if (removePicture && !newFile) {
            console.log(">>> Calling DELETE /user/profile-picture");
            try {
                const delResp = await api.delete("/user/profile-picture");
                console.log(">>> DELETE success:", delResp.status);
                setRemovePicture(false);
            } catch (err) {
                console.error(">>> DELETE failed:", err);
                return {
                    success: false,
                    message: err.response?.data?.detail || t("settings_picture_remove_error"),
                };
            }
        }

        // ============ STEP 2: Handle picture UPLOAD ============
        if (newFile) {
            console.log(">>> Calling PUT /user/upload-profile-pic");

            if (newFile.size > MAX_FILE_SIZE) {
                return { success: false, message: t("settings_picture_max_size") };
            }

            const mime = (newFile.type || "").toLowerCase();
            if (!ALLOWED_MIME_TYPES.includes(mime)) {
                return { success: false, message: t("settings_picture_invalid_format") };
            }

            const formData = new FormData();
            formData.append("file", newFile);

            const uploadResponse = await api.put(
                "/user/upload-profile-pic",
                formData,
                { headers: { "Content-Type": "multipart/form-data" } }
            );
            console.log(">>> Upload success:", uploadResponse.data);
        }

        // ============ STEP 3: Update profile info ============
        const payload = {
            full_name: form.full_name.trim(),
            contact: `+91${form.contact.trim()}`,
            // The API requires the existing department even though it is read-only here.
            department: form.department,
        };

        const updateResponse = await api.put("/user/profile", null, { params: payload });
        console.log(">>> Profile update success:", updateResponse.data);

        // ============ STEP 4: Sync localStorage so Topbar updates ============
        try {
            const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
            const freshUserResp = await api.get(`/users/${storedUser.id}`);
            const fresh = freshUserResp.data;

            localStorage.setItem(
                "user",
                JSON.stringify({
                    ...storedUser,
                    full_name: form.full_name,
                    email: fresh.email,
                    profile_picture: fresh.profile_picture,
                    profile_picture_url: fresh.profile_picture_url,
                })
            );
            window.dispatchEvent(new CustomEvent("profileUpdated", { detail: fresh }));
            console.log(">>> localStorage synced");
        } catch (e) {
            console.warn("Could not sync localStorage:", e);
        }

        // Clear the saved picture action without reloading the page.
        if (fileRef.current) {
            fileRef.current.value = "";
        }
        setRemovePicture(false);

        return { success: true, message: t("settings_profile_save_success") };

    } catch (error) {
        console.error("PROFILE UPDATE ERROR:", error);
        return { 
            success: false, 
            message: (typeof error.response?.data?.detail === "string"
                ? error.response.data.detail
                : error.response?.data?.message) || t("settings_profile_save_error")
        };
    }
};

    if (loading) {
        return (
            <div className="w-full flex justify-center items-center py-12">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">{t("settings_profile_loading")}</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="w-full text-center py-12">
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                    <p className="text-red-600 dark:text-red-400">{t(error)}</p>
                    <button 
                        onClick={fetchProfile}
                        className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                        {t("settings_retry")}
                    </button>
                </div>
            </div>
        );
    }

    return (
        
        <div className="w-full">
            {/* TOP SECTION */}
            <div className="flex flex-col xl:flex-row xl:items-center gap-8">
                 {image ? (
                     <img
                        src={image}
                        className="w-[120px] h-[120px] xl:w-[150px] xl:h-[150px] rounded-full object-cover"
                        alt={t("profile")}
                    />
                ) : (
                    <div className="w-[120px] h-[120px] xl:w-[150px] xl:h-[150px] rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-4xl xl:text-5xl select-none">
                         {getInitials(form.full_name)}
                    </div>
                )}

                <div>
                    <h2 className="text-[22px] xl:text-[26px] font-semibold text-gray-700 dark:text-white">
                        {t("settings_profile_picture")}
                    </h2>
                    <p className="text-gray-500 mt-1 mb-4">
                        {t("settings_profile_photo_hint")}
                    </p>
                    {imageError && (
                        <p className="text-red-500 text-sm mb-3">{t(imageError)}</p>
                    )}
                    <div className="flex gap-3">
                        <button
                            onClick={() => fileRef.current.click()}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl shadow-md hover:shadow-lg transition"
                        >
                            {t("settings_upload_new")}
                        </button>
                        <button
                            onClick={handleRemove}
                            className="border dark:border-gray-600 px-6 py-2.5 rounded-xl hover:shadow-md dark:text-white"
                        >
                            {t("settings_remove")}
                        </button>
                    </div>
                    <input 
                        ref={fileRef} 
                        type="file" 
                        hidden 
                        onChange={handleUpload} 
                        accept=".jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp"  
                    />
                    <p className="text-xs text-gray-400 mt-2">
                        {t("settings_supported_image_formats")}
                    </p>
                </div>
            </div>

            {/* FORM SECTION */}
            <div className="mt-10 w-full xl:w-[90%]">
                {/* ROW 1 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="text-sm font-medium dark:text-gray-200">
                            {t("settings_full_name")} <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="full_name"
                            name="full_name"
                            type="text"
                            autoComplete="off"
                            className="w-full mt-2 border rounded-xl px-4 py-3 bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                            value={form.full_name}
                            onChange={handleFullNameChange}
                            placeholder={t("settings_full_name_placeholder")}
                            maxLength={30}
                        />
                        {nameError && (
                            <p className="text-red-500 text-sm mt-1">{t(nameError)}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-1">
                            {form.full_name.length}{t("settings_characters_30")}
                        </p>
                    </div>
                    <div>
                        <label htmlFor="email" className="text-sm font-medium dark:text-gray-200">
                            {t("settings_email")}
                        </label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="off"
                            className="w-full mt-2 border rounded-xl px-4 py-3 bg-gray-200 text-gray-600 dark:bg-gray-900 dark:border-gray-700 dark:text-gray-400 cursor-not-allowed"
                            value={form.email}
                            disabled
                            aria-describedby="email-help"
                            title={t("settings_email_readonly_hint")}
                          />
                        <p id="email-help" className="text-xs text-gray-400 mt-1">
                            {t("settings_email_readonly_hint")}
                        </p>
                    </div>
                </div>

                {/* ROW 2 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                    <div>
                        <label className="text-sm font-medium dark:text-gray-200">{t("settings_role")}</label>
                        <input
                            className="w-full mt-2 border rounded-xl px-4 py-3 bg-gray-200 text-gray-600 dark:bg-gray-900 dark:border-gray-700 dark:text-gray-400 cursor-not-allowed"
                            value={form.role}
                            readOnly
                            disabled
                        />
                    </div>
                    <div>
                        <label htmlFor="department" className="text-sm font-medium dark:text-gray-200">
                            {t("settings_department")}
                        </label>
                        <input
                            className="w-full mt-2 border rounded-xl px-4 py-3 bg-gray-200 text-gray-600 dark:bg-gray-900 dark:border-gray-700 dark:text-gray-400 cursor-not-allowed"
                            id="department"
                            name="department"
                            value={form.department}
                            readOnly
                            disabled
                            aria-describedby="department-help"
                        />
                        <p id="department-help" className="text-xs text-gray-400 mt-1">
                            {t("settings_department_readonly_hint")}
                        </p>
                    </div>
                    <div>
                        <label className="text-sm font-medium dark:text-gray-200">
                            {t("settings_contact")} <span className="text-red-500">*</span>
                        </label>
                        <div className="relative mt-2">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm dark:text-white pointer-events-none">+91</span>
                            <input
                                className="w-full border rounded-xl pl-10 pr-2 py-3 text-sm tabular-nums bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                                aria-label={t("settings_contact")}
                                aria-invalid={Boolean(contactError)}
                                placeholder={t("settings_contact_placeholder")}
                                value={form.contact}
                                onChange={handleContactChange}
                                inputMode="numeric"
                                type="tel"
                            />
                        </div>
                        {contactError && (
                            <p className="text-red-500 text-sm mt-1">{t(contactError)}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-1 pl-10">
                            {form.contact.length}{t("settings_digits_10")}
                        </p>
                    </div>
                </div>
            </div>
             {/* ================= REMOVE PICTURE CONFIRMATION MODAL ================= */}
{showRemoveModal && (
    <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-[fadeIn_0.15s_ease-out]"
        onClick={cancelRemove}
    >
        <div
            className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-[90%] max-w-md p-6 transform animate-[scaleIn_0.2s_ease-out]"
            onClick={(e) => e.stopPropagation()}
        >
            {/* Icon */}
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30 mx-auto mb-4">
                <svg
                    className="w-7 h-7 text-red-600 dark:text-red-400"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                </svg>
            </div>

            {/* Title */}
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white text-center">
                {t("settings_remove_picture_confirm")}
            </h3>

            {/* Message */}
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center mt-2 leading-relaxed">
                {t("settings_remove_picture_hint")}{" "}
                <span className="font-medium text-gray-700 dark:text-gray-200">{t("save_changes")}</span>.
            </p>

            {/* Buttons */}
            <div className="flex gap-3 mt-6">
                <button
                    onClick={cancelRemove}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                >
                    {t("settings_cancel")}
                </button>
                <button
                    onClick={confirmRemove}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-medium shadow-md hover:shadow-lg transition"
                >
                    {t("settings_confirm_remove")}
                </button>
            </div>
        </div>
    </div>
)}
        </div>
    );
});

ProfileSettings.displayName = "ProfileSettings";

export default ProfileSettings;
