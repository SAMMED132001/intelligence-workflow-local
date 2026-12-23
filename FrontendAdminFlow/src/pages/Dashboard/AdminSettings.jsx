import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings,
  Globe,
  Shield,
  Bell,
  Zap,
  Database,
  Mail,
  ChevronDown,
  Save,
  CheckCircle,
} from "lucide-react";
import toast from "../../components/toast";
import api from "../../utils/axiosConfig";

const isValidSmtpHost = (value) => {
  const hostname = value.trim();
  if (!hostname || hostname.includes("@") || hostname.includes("://"))
    return false;
  if (hostname === "localhost") return true;
  const ipv4Parts = hostname.split(".");
  if (
    ipv4Parts.length === 4 &&
    ipv4Parts.every((part) => /^\d{1,3}$/.test(part))
  ) {
    return ipv4Parts.every((part) => Number(part) <= 255);
  }
  return (
    hostname.length <= 253 &&
    hostname
      .split(".")
      .every((label) =>
        /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label),
      )
  );
};

const isValidSmtpPort = (value) => {
  const port = String(value).trim();
  return /^\d+$/.test(port) && Number(port) >= 1 && Number(port) <= 65534;
};

const isValidFromEmail = (value) => {
  const email = value.trim();
  return (
    email.length <= 254 &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      email,
    )
  );
};

const AdminSettings = () => {
  const [activeTab, setActiveTab] = useState("General");
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingTwoFactor, setIsUpdatingTwoFactor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orgNameError, setOrgNameError] = useState("");
  const [defaultLanguageError, setDefaultLanguageError] = useState("");
  const validateDefaultLanguage = (value) => {
    if (!value.trim()) return "Default Language is required";
    if (/\p{N}/u.test(value))
      return "Default Language must not contain numeric characters";
    return "";
  };
  const [sessionTimeoutError, setSessionTimeoutError] = useState("");
  const [retentionError, setRetentionError] = useState("");
  const [smtpHostError, setSmtpHostError] = useState("");
  const [smtpPortError, setSmtpPortError] = useState("");
  const [fromAddressError, setFromAddressError] = useState("");
  const [integrationLogs, setIntegrationLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const saveToastShownRef = useRef(false);

  const [generalSettings, setGeneralSettings] = useState({
    orgName: "Support Hub",
    timezone: "UTC-5 (Eastern Time)",
    defaultLanguage: "English (US)",
  });

  const appVersion = import.meta.env.VITE_APP_VERSION;

  const loadStorageUsage = async () => {
    try {
      const usageRes = await api.get("/admin/settings/storage-usage");
      setStorageSettings((previous) => ({
        ...previous,
        usage: usageRes.data.usage,
      }));
    } catch (err) {
      console.error("Failed to load storage usage:", err);
    }
  };

  const loadSettings = async () => {
    try {
      const res = await api.get("/admin/settings");
      const data = res.data;
      setGeneralSettings({
        orgName: data.general.orgName,
        timezone: data.general.timezone,
        defaultLanguage: data.general.defaultLanguage,
      });
      setIsMaintenanceMode(data.general.maintenanceMode);
      setSecuritySettings((prev) => ({
        ...prev,
        twoFactor: data.security.twoFactor,
        sso: data.security.sso,
        sessionTimeout: data.security.sessionTimeout,
        auditLogging: data.security.auditLogging,
      }));
      setNotificationSettings({
        emailAlerts: data.notifications.emailAlerts,
        slaBreach: data.notifications.slaBreach,
        aiAnomaly: data.notifications.aiAnomaly,
        weeklySummary: data.notifications.weeklySummary,
      });
      setIntegrationSettings((prev) => ({
        ...prev,
        autoRetry: data.integrations.autoRetry,
        debugMode: data.integrations.debugMode,
      }));
      setStorageSettings((prev) => ({
        ...prev,
        retention: data.storage.retention,
        backupFrequency: data.storage.backupFrequency,
        compression: data.storage.compression,
      }));
      setEmailSettings({
        smtpHost: data.email.smtpHost,
        smtpPort: data.email.smtpPort,
        fromAddress: data.email.fromAddress,
      });
    } catch (err) {
      console.error("Failed to load settings:", err);
      toast.error("Failed to Load Settings", "Using local defaults instead");
    } finally {
      setLoading(false);
    }

    await loadStorageUsage();
  };

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (activeTab !== "Storage") return undefined;
    loadStorageUsage();
    const intervalId = window.setInterval(loadStorageUsage, 5000);
    return () => window.clearInterval(intervalId);
  }, [activeTab]);

  const handleSave = async () => {
    // Prevent duplicate toasts on rapid clicks
    if (saveToastShownRef.current || isSaving || isUpdatingTwoFactor) return;

    if (activeTab === "Security") {
      if (sessionTimeoutError) {
        toast.error("Validation Error", sessionTimeoutError);
        return;
      }
      const timeoutValue = Number(securitySettings.sessionTimeout);
      if (
        !/^\d+$/.test(String(securitySettings.sessionTimeout)) ||
        !Number.isInteger(timeoutValue) ||
        timeoutValue < 1 ||
        timeoutValue > 24
      ) {
        const message =
          "Session Timeout must be a whole number between 1 and 24 hours";
        setSessionTimeoutError(message);
        toast.error("Validation Error", message);
        return;
      }

      saveToastShownRef.current = true;
      setIsSaving(true);
      setSessionTimeoutError("");
      try {
        const response = await api.put(
          "/admin/settings/security",
          securitySettings,
        );
        const savedSettings = response.data.settings;
        if (savedSettings.twoFactor !== securitySettings.twoFactor) {
          throw new Error(
            "Two-Factor Authentication setting was not persisted",
          );
        }
        if (savedSettings.sso !== securitySettings.sso) {
          throw new Error("Single Sign-On setting was not persisted");
        }
        setSecuritySettings(savedSettings);
        toast.success(
          "Settings Saved",
          "Security settings have been updated successfully",
        );
        setIsSaved(true);
      } catch (err) {
        console.error("Failed to save security settings:", err);
        toast.error(
          "Save Failed",
          err?.response?.data?.detail ||
            err?.message ||
            "Could not save security settings",
        );
      } finally {
        setIsSaving(false);
        setTimeout(() => {
          setIsSaved(false);
          saveToastShownRef.current = false;
        }, 3000);
      }
      return;
    }

    if (activeTab === "Integrations") {
      saveToastShownRef.current = true;
      setIsSaving(true);
      try {
        const response = await api.put("/admin/settings/integrations", {
          autoRetry: integrationSettings.autoRetry,
          debugMode: integrationSettings.debugMode,
        });
        if (
          response.data.settings.autoRetry !== integrationSettings.autoRetry
        ) {
          throw new Error("Auto-Retry setting was not persisted");
        }
        setIntegrationSettings((previous) => ({
          ...previous,
          ...response.data.settings,
        }));
        toast.success(
          "Settings Saved",
          "Integration settings have been updated successfully",
        );
        setIsSaved(true);
      } catch (err) {
        console.error("Failed to save integration settings:", err);
        toast.error(
          "Save Failed",
          err?.response?.data?.detail ||
            err?.message ||
            "Could not save integration settings",
        );
      } finally {
        setIsSaving(false);
        setTimeout(() => {
          setIsSaved(false);
          saveToastShownRef.current = false;
        }, 3000);
      }
      return;
    }

    if (activeTab === "Storage") {
      const retentionValue = Number(storageSettings.retention);
      if (
        !/^\d+$/.test(String(storageSettings.retention)) ||
        !Number.isInteger(retentionValue) ||
        retentionValue < 1
      ) {
        const message =
          "Data Retention Period accepts numbers only and must be greater than zero";
        setRetentionError(message);
        toast.error("Validation Error", message);
        return;
      }

      saveToastShownRef.current = true;
      setIsSaving(true);
      setRetentionError("");
      try {
        const response = await api.put("/admin/settings/storage", {
          retention: retentionValue,
          backupFrequency: storageSettings.backupFrequency,
          compression: storageSettings.compression,
        });
        if (Number(response.data.settings.retention) !== retentionValue) {
          throw new Error("Data Retention Period was not persisted");
        }
        setStorageSettings((previous) => ({
          ...previous,
          ...response.data.settings,
        }));
        toast.success(
          "Settings Saved",
          "Data & Storage settings have been updated successfully",
        );
        setIsSaved(true);
      } catch (err) {
        console.error("Failed to save storage settings:", err);
        toast.error(
          "Save Failed",
          err?.response?.data?.detail ||
            err?.message ||
            "Could not save storage settings",
        );
      } finally {
        setIsSaving(false);
        setTimeout(() => {
          setIsSaved(false);
          saveToastShownRef.current = false;
        }, 3000);
      }
      return;
    }

    if (activeTab === "Email") {
      const normalizedHost = emailSettings.smtpHost.trim();
      const hostError = !normalizedHost
        ? "SMTP Host is required"
        : !isValidSmtpHost(normalizedHost)
          ? "Enter a valid SMTP hostname or IP address"
          : "";
      const portError = !String(emailSettings.smtpPort).trim()
        ? "SMTP Port is required"
        : !isValidSmtpPort(emailSettings.smtpPort)
          ? "SMTP Port must be a whole number between 1 and 65534"
          : "";
      const addressError = !emailSettings.fromAddress.trim()
        ? "From Email Address is required"
        : !isValidFromEmail(emailSettings.fromAddress)
          ? "Enter a valid From Email Address"
          : "";
      setSmtpHostError(hostError);
      setSmtpPortError(portError);
      setFromAddressError(addressError);
      if (hostError || portError || addressError) {
        toast.error(
          "Validation Error",
          "Complete all required Email Configuration fields",
        );
        return;
      }
      saveToastShownRef.current = true;
      setIsSaving(true);
      setSmtpHostError("");
      setSmtpPortError("");
      setFromAddressError("");
      try {
        const response = await api.put("/admin/settings/email", {
          ...emailSettings,
          smtpHost: normalizedHost,
        });
        setEmailSettings(response.data.settings);
        toast.success(
          "Settings Saved",
          "Email settings have been updated successfully",
        );
        setIsSaved(true);
      } catch (err) {
        console.error("Failed to save email settings:", err);
        toast.error(
          "Save Failed",
          err?.response?.data?.detail ||
            err?.message ||
            "Could not save email settings",
        );
      } finally {
        setIsSaving(false);
        setTimeout(() => {
          setIsSaved(false);
          saveToastShownRef.current = false;
        }, 3000);
      }
      return;
    }

    const languageError = validateDefaultLanguage(
      generalSettings.defaultLanguage,
    );
    setDefaultLanguageError(languageError);
    if (languageError) {
      toast.error("Validation Error", languageError);
      return;
    }

    const normalizedOrgName = generalSettings.orgName.trim();
    if (!normalizedOrgName) {
      const message = "Organization Name is required";
      setOrgNameError(message);
      toast.error("Validation Error", message);
      return;
    }
    if (!/\p{L}/u.test(normalizedOrgName)) {
      const message = "Organization Name must contain at least one letter";
      setOrgNameError(message);
      toast.error("Validation Error", message);
      return;
    }
    if (normalizedOrgName && !/^[\p{L}\p{N} .'&-]+$/u.test(normalizedOrgName)) {
      const message =
        "Organization Name can only contain letters, numbers, spaces, periods, apostrophes, ampersands, and hyphens";
      setOrgNameError(message);
      toast.error("Validation Error", message);
      return;
    }

    saveToastShownRef.current = true;
    setIsSaving(true);
    setOrgNameError("");

    try {
      const saveResponse = await api.put("/admin/settings", {
        orgName: normalizedOrgName,
        timezone: generalSettings.timezone,
        defaultLanguage: generalSettings.defaultLanguage.trim(),
        maintenanceMode: isMaintenanceMode,
        twoFactor: securitySettings.twoFactor,
        sso: securitySettings.sso,
        sessionTimeout: securitySettings.sessionTimeout,
        auditLogging: securitySettings.auditLogging,
        emailAlerts: notificationSettings.emailAlerts,
        slaBreach: notificationSettings.slaBreach,
        aiAnomaly: notificationSettings.aiAnomaly,
        weeklySummary: notificationSettings.weeklySummary,
        autoRetry: integrationSettings.autoRetry,
        debugMode: integrationSettings.debugMode,
        retention: storageSettings.retention,
        backupFrequency: storageSettings.backupFrequency,
        compression: storageSettings.compression,
        smtpHost: emailSettings.smtpHost,
        smtpPort: emailSettings.smtpPort,
        fromAddress: emailSettings.fromAddress,
      });

      if (
        saveResponse.data?.security?.twoFactor !== securitySettings.twoFactor
      ) {
        throw new Error("Two-Factor Authentication setting was not persisted");
      }

      setGeneralSettings((previous) => ({
        ...previous,
        orgName: saveResponse.data.general.orgName,
      }));
      setSecuritySettings((previous) => ({
        ...previous,
        twoFactor: saveResponse.data.security.twoFactor,
      }));

      toast.success(
        "Settings Saved",
        "All settings have been updated successfully",
      );
      setIsSaved(true);
    } catch (err) {
      console.error("Failed to save settings:", err);
      toast.error(
        "Save Failed",
        err?.response?.data?.detail ||
          err?.message ||
          "Could not save settings",
      );
    } finally {
      setIsSaving(false);
      setTimeout(() => {
        setIsSaved(false);
        saveToastShownRef.current = false;
      }, 3000);
    }
  };

  const [emailSettings, setEmailSettings] = useState({
    smtpHost: "Support hub",
    smtpPort: "587",
    fromAddress: "noreply@supporthub.io",
  });

  const [storageSettings, setStorageSettings] = useState({
    retention: "365",
    backupFrequency: "Daily",
    compression: true,
    usage: [
      {
        label: "Execution Logs",
        current: 4.2,
        total: 10,
        color: "bg-[#8B5CF6]",
      },
      { label: "Audit Trails", current: 1.8, total: 5, color: "bg-[#6366F1]" },
      { label: "Attachments", current: 8.1, total: 20, color: "bg-[#3B82F6]" },
    ],
  });

  const [integrationSettings, setIntegrationSettings] = useState({
    autoRetry: true,
    debugMode: false,
    services: [],
  });

  const loadIntegrationLogs = async () => {
    if (!integrationSettings.debugMode) {
      setIntegrationLogs([]);
      return;
    }
    setLogsLoading(true);
    try {
      const response = await api.get("/admin/settings/integrations/logs");
      setIntegrationLogs(response.data.logs || []);
    } catch (error) {
      console.error("Failed to load integration logs:", error);
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "Integrations" || !integrationSettings.debugMode)
      return undefined;
    loadIntegrationLogs();
    const intervalId = window.setInterval(loadIntegrationLogs, 5000);
    return () => window.clearInterval(intervalId);
  }, [activeTab, integrationSettings.debugMode]);

  const [notificationSettings, setNotificationSettings] = useState({
    emailAlerts: true,
    slaBreach: true,
    aiAnomaly: true,
    weeklySummary: true,
  });

  const [securitySettings, setSecuritySettings] = useState({
    twoFactor: true,
    sso: false,
    sessionTimeout: "8",
    auditLogging: true,
  });

  const tabs = [
    { id: "General", icon: Globe, label: "General" },
    { id: "Security", icon: Shield, label: "Security" },
    { id: "Notifications", icon: Bell, label: "Notifications" },
    { id: "Integrations", icon: Zap, label: "Integrations" },
    { id: "Storage", icon: Database, label: "Data & Storage" },
    { id: "Email", icon: Mail, label: "Email" },
  ];

  // Toast helper functions for settings changes
  const handleMaintenanceToggle = () => {
    const newValue = !isMaintenanceMode;
    setIsMaintenanceMode(newValue);
    toast.success(
      "Maintenance Mode",
      newValue
        ? "Maintenance mode has been enabled"
        : "Maintenance mode has been disabled",
    );
  };

  const handle2FAToggle = async () => {
    if (isUpdatingTwoFactor || isSaving || loading) return;

    const previousValue = securitySettings.twoFactor;
    const nextValue = !previousValue;
    setIsUpdatingTwoFactor(true);

    try {
      // Preserve saved security settings without submitting other unsaved edits.
      // PUT is supported by the API's CORS configuration; PATCH is not.
      const current = await api.get("/admin/settings/security");
      const response = await api.put("/admin/settings/security", {
        ...current.data,
        twoFactor: nextValue,
      });
      const savedValue = response.data?.settings?.twoFactor;
      if (savedValue !== nextValue) {
        throw new Error("The server did not confirm the 2FA change. Please try again.");
      }
      setSecuritySettings((previous) => ({
        ...previous,
        twoFactor: savedValue,
      }));
      toast.success(
        savedValue ? "2FA enabled" : "2FA disabled",
        "Two-Factor Authentication has been updated successfully",
      );
    } catch (error) {
      console.error("Failed to update 2FA setting:", error);
      setSecuritySettings((previous) => ({
        ...previous,
        twoFactor: previousValue,
      }));
      toast.error(
        "Update Failed",
        error.response?.data?.detail ||
          error.message ||
          "Could not update Two-Factor Authentication",
      );
    } finally {
      setIsUpdatingTwoFactor(false);
    }
  };

  const handleSSOToggle = () => {
    const newValue = !securitySettings.sso;
    setSecuritySettings({ ...securitySettings, sso: newValue });
    toast.success(
      "Single Sign-On (SSO)",
      newValue
        ? "Click Save Changes to enable SSO"
        : "Click Save Changes to disable SSO",
    );
  };

  const handleAuditLoggingToggle = () => {
    const newValue = !securitySettings.auditLogging;
    setSecuritySettings({ ...securitySettings, auditLogging: newValue });
    toast.success(
      "Audit Logging",
      newValue
        ? "Audit logging has been enabled"
        : "Audit logging has been disabled",
    );
  };

  const handleSessionTimeoutChange = (value) => {
    setSecuritySettings((previous) => ({ ...previous, sessionTimeout: value }));
    if (value === "") {
      setSessionTimeoutError("Session Timeout is required");
    } else if (!/^[0-9]+$/.test(value)) {
      setSessionTimeoutError("Enter numbers only: whole hours from 1 to 24");
    } else if (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 24) {
      setSessionTimeoutError("Session Timeout must be between 1 and 24 hours");
    } else {
      setSessionTimeoutError("");
    }
  };

  const handleRetentionChange = (value) => {
    setStorageSettings((previous) => ({ ...previous, retention: value }));
    if (value !== "" && (!/^\d+$/.test(value) || Number(value) < 1)) {
      setRetentionError(
        "Data Retention Period accepts numbers only and must be greater than zero",
      );
    } else {
      setRetentionError("");
    }
  };

  const handleBackupFrequencyChange = (value) => {
    setStorageSettings({ ...storageSettings, backupFrequency: value });
    toast.info("Backup Frequency", `Backup frequency set to ${value}`);
  };

  const handleCompressionToggle = () => {
    const newValue = !storageSettings.compression;
    setStorageSettings({ ...storageSettings, compression: newValue });
    toast.success(
      "Data Compression",
      newValue
        ? "Data compression has been enabled"
        : "Data compression has been disabled",
    );
  };

  const handleAutoRetryToggle = async () => {
    if (isSaving) return;
    const newValue = !integrationSettings.autoRetry;
    setIsSaving(true);
    try {
      const response = await api.put("/admin/settings/integrations", {
        autoRetry: newValue,
        debugMode: integrationSettings.debugMode,
      });
      if (response.data.settings.autoRetry !== newValue) {
        throw new Error("Auto-Retry setting was not persisted");
      }
      setIntegrationSettings((previous) => ({
        ...previous,
        ...response.data.settings,
      }));
      toast.success(
        "Auto-Retry",
        newValue
          ? "Auto-Retry has been enabled"
          : "Auto-Retry has been disabled",
      );
    } catch (err) {
      toast.error(
        "Save Failed",
        err?.response?.data?.detail ||
          err?.message ||
          "Could not save Auto-Retry",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDebugModeToggle = () => {
    const newValue = !integrationSettings.debugMode;
    setIntegrationSettings({ ...integrationSettings, debugMode: newValue });
    toast.success(
      "Debug Mode",
      newValue ? "Debug mode has been enabled" : "Debug mode has been disabled",
    );
  };

  const handleSendTestEmail = async () => {
    const normalizedHost = emailSettings.smtpHost.trim();
    const hostError = !normalizedHost
      ? "SMTP Host is required"
      : !isValidSmtpHost(normalizedHost)
        ? "Enter a valid SMTP hostname or IP address"
        : "";
    const portError = !String(emailSettings.smtpPort).trim()
      ? "SMTP Port is required"
      : !isValidSmtpPort(emailSettings.smtpPort)
        ? "SMTP Port must be a whole number between 1 and 65534"
        : "";
    const addressError = !emailSettings.fromAddress.trim()
      ? "From Email Address is required"
      : !isValidFromEmail(emailSettings.fromAddress)
        ? "Enter a valid From Email Address"
        : "";
    setSmtpHostError(hostError);
    setSmtpPortError(portError);
    setFromAddressError(addressError);
    if (hostError || portError || addressError) {
      toast.error(
        "Validation Error",
        "Complete all required Email Configuration fields before testing",
      );
      return;
    }
    try {
      const res = await api.post("/admin/settings/send-test-email", {
        smtpHost: emailSettings.smtpHost.trim(),
        smtpPort: emailSettings.smtpPort.trim(),
        fromAddress: emailSettings.fromAddress.trim(),
      });
      toast.success(
        "Test Email Sent",
        res.data.message ||
          "A test email has been sent to the configured address",
      );
    } catch (err) {
      console.error("Failed to send test email:", err);
      toast.error(
        "Send Failed",
        err?.response?.data?.detail || "Could not send test email",
      );
    }
  };

  const handleNotificationToggle = (setting, label) => {
    const newValue = !notificationSettings[setting];
    setNotificationSettings({ ...notificationSettings, [setting]: newValue });
    toast.success(
      label,
      newValue ? `${label} has been enabled` : `${label} has been disabled`,
    );
  };

  return (
    <div className="flex flex-col gap-5 pb-5 font-['Inter'] relative min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between pt-2">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#5D5FEF] dark:bg-indigo-500/10 dark:text-indigo-400">
              <Settings size={22} strokeWidth={2.2} />
            </div>

            <h1 className="text-[28px] sm:text-[32px] leading-tight font-bold text-gray-900 dark:text-white tracking-tight">
              System Settings{" "}
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                (Version - v{appVersion})
              </span>
            </h1>
          </div>
          <p className="text-[14px] leading-5 text-gray-500 dark:text-gray-400 mt-1 ml-0 sm:ml-2">
            Configure platform-wide settings and preferences
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving || isUpdatingTwoFactor}
          className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold transition-all shadow-lg active:scale-95 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5D5FEF]/40 disabled:opacity-60 ${
            isSaved
              ? "bg-[#008000] text-white shadow-green-900/10"
              : "bg-[#5D5FEF] text-white shadow-indigo-500/10 hover:bg-[#4D4FDF]"
          }`}
        >
          {isSaved ? (
            <CheckCircle size={20} strokeWidth={2.5} />
          ) : (
            <Save size={18} />
          )}
          {isSaved ? "Saved" : isSaving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-5 lg:gap-6 mt-1 items-stretch">
        {/* Settings Sidebar Tabs */}
        <div className="w-full lg:w-60 shrink-0 flex flex-col gap-1.5">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-200 ${
                  isActive
                    ? `
    bg-gradient-to-r from-[#5D5FEF] to-[#4F46E5]
    text-white
    font-semibold
    border-transparent
    shadow-lg shadow-indigo-500/20
  `
                    : `
        bg-white
        dark:bg-[#0F172A]
        text-gray-600
        dark:text-slate-400
        border-gray-200
        dark:border-slate-700
        hover:bg-gray-50
        dark:hover:bg-[]
        hover:text-gray-900
        dark:hover:text-slate-100
        hover:border-gray-300
        dark:hover:border-slate-600
      `
                }`}
              >
                <tab.icon
                  size={20}
                  strokeWidth={isActive ? 2.5 : 2}
                  className={
                    isActive
                      ? "text-white dark:text-white shrink-0"
                      : "text-gray-500 dark:text-slate-400 shrink-0"
                  }
                />

                <span
                  className="
      text-[15px]
      leading-5
      whitespace-nowrap
    "
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Settings Content Area */}
        <div className="flex-1 min-w-0 bg-white dark:bg-[#0F172A] rounded-2xl border border-gray-200 dark:border-slate-800 shadow-sm px-5 py-6 sm:px-7 sm:py-7 lg:px-8 lg:py-7">
          <AnimatePresence mode="wait">
            {activeTab === "General" && (
              <motion.div
                key="general"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  General Configuration
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* Organization Name */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="system-name"
                        className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]"
                      >
                        Organization Name / System Name{" "}
                        <span className="text-red-500" aria-hidden="true">
                          *
                        </span>
                        <span className="sr-only"> (required)</span>
                      </label>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        The display name of your organization
                      </p>
                    </div>
                    <div className="w-full sm:w-[260px]">
                      <input
                        id="system-name"
                        name="systemName"
                        type="text"
                        required
                        value={generalSettings.orgName}
                        onChange={(e) => {
                          setGeneralSettings({
                            ...generalSettings,
                            orgName: e.target.value,
                          });
                          if (orgNameError && e.target.value.trim())
                            setOrgNameError("");
                        }}
                        aria-invalid={Boolean(orgNameError)}
                        aria-describedby={
                          orgNameError ? "organization-name-error" : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 shadow-sm ${
                          orgNameError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {orgNameError && (
                        <p
                          id="organization-name-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {orgNameError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Timezone */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Timezone
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Default timezone for all system timestamps
                      </p>
                    </div>
                    <div className="relative w-full sm:w-[260px]">
                      <select
                        value={generalSettings.timezone}
                        onChange={(e) =>
                          setGeneralSettings({
                            ...generalSettings,
                            timezone: e.target.value,
                          })
                        }
                        className="w-full appearance-none px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 pr-10 cursor-pointer focus:border-[#5D5FEF] focus:ring-2 focus:ring-[#5D5FEF]/10 shadow-sm"
                      >
                        <option>UTC-5 (Eastern Time)</option>
                        <option>UTC-6 (Central Time)</option>
                        <option>UTC-7 (Mountain Time)</option>
                        <option>UTC-8 (Pacific Time)</option>
                        <option>UTC+0 (Greenwich)</option>
                        <option>UTC+1 (Central Europe)</option>
                      </select>
                      <ChevronDown
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-800 dark:text-gray-200 pointer-events-none"
                        size={20}
                        strokeWidth={3}
                      />
                    </div>
                  </div>

                  {/* Default Language */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="default-language"
                        className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]"
                      >
                        Default Language
                      </label>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Platform-wide interface language
                      </p>
                    </div>
                    <div className="w-full sm:w-[260px]">
                      <input
                        id="default-language"
                        type="text"
                        required
                        value={generalSettings.defaultLanguage}
                        onChange={(e) => {
                          const value = e.target.value;
                          setGeneralSettings({
                            ...generalSettings,
                            defaultLanguage: value,
                          });
                          setDefaultLanguageError(
                            validateDefaultLanguage(value),
                          );
                        }}
                        onBlur={(e) =>
                          setDefaultLanguageError(
                            validateDefaultLanguage(e.target.value),
                          )
                        }
                        aria-invalid={Boolean(defaultLanguageError)}
                        aria-describedby={
                          defaultLanguageError
                            ? "default-language-error"
                            : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 focus:ring-2 shadow-sm ${
                          defaultLanguageError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {defaultLanguageError && (
                        <p
                          id="default-language-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {defaultLanguageError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Maintenance Mode */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Maintenance Mode
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Temporarily restrict access for maintenance
                      </p>
                    </div>
                    <button
                      onClick={handleMaintenanceToggle}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        isMaintenanceMode
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: isMaintenanceMode ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "Security" && (
              <motion.div
                key="security"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  Security Settings
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* 2FA */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Two-Factor Authentication
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Require Two Factor While login
                      </p>
                      <p
                        role="status"
                        className="text-xs font-medium text-gray-600 dark:text-slate-300"
                      >
                        {isUpdatingTwoFactor
                          ? "Updating 2FA…"
                          : securitySettings.twoFactor
                            ? "2FA enabled"
                            : "2FA disabled"}
                      </p>
                    </div>
                    <button
                      onClick={handle2FAToggle}
                      disabled={isUpdatingTwoFactor || isSaving || loading}
                      aria-label="Toggle two-factor authentication"
                      aria-pressed={securitySettings.twoFactor}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 disabled:cursor-wait disabled:opacity-70 ${
                        securitySettings.twoFactor
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: securitySettings.twoFactor ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* SSO */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Single Sign-On (SSO)
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Enable SAML 2.0 / OAuth SSO integration
                      </p>
                    </div>
                    <button
                      onClick={handleSSOToggle}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        securitySettings.sso
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: securitySettings.sso ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Session Timeout */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Session Timeout
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Auto-logout after inactivity (hours)
                      </p>
                    </div>
                    <div className="w-full sm:w-[220px]">
                      <input
                        id="session-timeout"
                        name="sessionTimeout"
                        type="text"
                        inputMode="numeric"
                        pattern="([1-9]|1[0-9]|2[0-4])"
                        required
                        autoComplete="off"
                        value={securitySettings.sessionTimeout}
                        onChange={(e) =>
                          handleSessionTimeoutChange(e.target.value)
                        }
                        aria-invalid={Boolean(sessionTimeoutError)}
                        aria-describedby={
                          sessionTimeoutError
                            ? "session-timeout-error"
                            : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 text-center focus:ring-2 shadow-sm ${
                          sessionTimeoutError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {sessionTimeoutError && (
                        <p
                          id="session-timeout-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {sessionTimeoutError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Audit Logging */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Audit Logging
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Log all user actions for compliance
                      </p>
                    </div>
                    <button
                      onClick={handleAuditLoggingToggle}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        securitySettings.auditLogging
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: securitySettings.auditLogging ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "Notifications" && (
              <motion.div
                key="notifications"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  Notification Preferences
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* Email Alerts */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Email Alerts
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Send email notifications for critical events
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleNotificationToggle("emailAlerts", "Email Alerts")
                      }
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        notificationSettings.emailAlerts
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{
                          x: notificationSettings.emailAlerts ? 26 : 3,
                        }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* SLA Breach */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        SLA Breach Alerts
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Notify when SLA deadlines are approaching or breached
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleNotificationToggle(
                          "slaBreach",
                          "SLA Breach Alerts",
                        )
                      }
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        notificationSettings.slaBreach
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: notificationSettings.slaBreach ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* AI Anomaly */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        AI Anomaly Alerts
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Receive AI-detected anomaly notifications
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleNotificationToggle(
                          "aiAnomaly",
                          "AI Anomaly Alerts",
                        )
                      }
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        notificationSettings.aiAnomaly
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: notificationSettings.aiAnomaly ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Weekly Summary */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Weekly Summary Report
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Automated weekly platform health report
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleNotificationToggle(
                          "weeklySummary",
                          "Weekly Summary",
                        )
                      }
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        notificationSettings.weeklySummary
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{
                          x: notificationSettings.weeklySummary ? 26 : 3,
                        }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "Integrations" && (
              <motion.div
                key="integrations"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  Integration Settings
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* Auto-Retry */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Auto-Retry Failed Calls
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Automatically retry failed API calls with backoff
                      </p>
                    </div>
                    <button
                      onClick={handleAutoRetryToggle}
                      disabled={isSaving}
                      role="switch"
                      aria-label="Auto-Retry Failed Calls"
                      aria-checked={integrationSettings.autoRetry}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        integrationSettings.autoRetry
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: integrationSettings.autoRetry ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Debug Mode */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Debug Mode
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Enable verbose logging for all integrations
                      </p>
                    </div>
                    <button
                      onClick={handleDebugModeToggle}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        integrationSettings.debugMode
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: integrationSettings.debugMode ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Service Integrations */}
                  {integrationSettings.services.map((service, index) => (
                    <div
                      key={service.name}
                      className={`flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 ${index !== integrationSettings.services.length - 1 ? "border-b border-gray-200 dark:border-slate-800" : ""}`}
                    >
                      <div className="flex flex-col gap-1.5">
                        <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                          {service.name}
                        </h4>
                        <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                          Third-party integration
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                            service.color === "green"
                              ? "bg-green-50 text-green-500 dark:bg-green-500/10"
                              : service.color === "orange"
                                ? "bg-orange-50 text-orange-500 dark:bg-orange-500/10"
                                : "bg-gray-50 text-gray-500 dark:bg-gray-500/10"
                          }`}
                        >
                          {service.status}
                        </span>
                        <button
                          onClick={() =>
                            toast.info(
                              `${service.name} Integration`,
                              `Configuring ${service.name} integration`,
                            )
                          }
                          className="px-4 py-2 border border-gray-200 dark:border-slate-700 rounded-xl text-[12px] font-semibold text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-gray-50 dark:hover:bg-slate-800 transition-all shadow-sm"
                        >
                          Configure
                        </button>
                      </div>
                    </div>
                  ))}

                  {integrationSettings.debugMode && (
                    <div className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 p-5 dark:border-slate-700 dark:bg-slate-900/60">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-slate-100">
                            Integration Request Logs
                          </h4>
                          <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                            Automatically refreshes every 5 seconds while Debug
                            Mode is enabled
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={loadIntegrationLogs}
                          disabled={logsLoading}
                          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {logsLoading ? "Refreshing..." : "Refresh Logs"}
                        </button>
                      </div>
                      {integrationLogs.length === 0 ? (
                        <p className="rounded-xl bg-white p-4 text-sm text-gray-500 dark:bg-slate-800 dark:text-slate-400">
                          No integration requests have been logged yet. Trigger
                          an integration request to generate a debug entry.
                        </p>
                      ) : (
                        <div
                          className="max-h-72 space-y-3 overflow-y-auto"
                          aria-live="polite"
                        >
                          {integrationLogs.map((log) => (
                            <div
                              key={log.id}
                              className="rounded-xl bg-white p-4 text-xs shadow-sm dark:bg-slate-800"
                            >
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-gray-900 dark:text-slate-100">
                                  {log.service} · {log.level}
                                </span>
                                <span className="text-gray-500 dark:text-slate-400">
                                  {new Date(log.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="break-words font-mono leading-5 text-gray-600 dark:text-slate-300">
                                {log.details}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === "Storage" && (
              <motion.div
                key="storage"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  Data & Storage
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* Retention Period */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Data Retention Period
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        How long to keep execution logs and audit data (days)
                      </p>
                    </div>
                    <div className="w-full sm:w-[240px]">
                      <input
                        id="data-retention-period"
                        name="retention"
                        type="text"
                        inputMode="numeric"
                        required
                        value={storageSettings.retention}
                        onChange={(e) => handleRetentionChange(e.target.value)}
                        aria-invalid={Boolean(retentionError)}
                        aria-describedby={
                          retentionError ? "retention-error" : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 text-center focus:ring-2 shadow-sm ${
                          retentionError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {retentionError && (
                        <p
                          id="retention-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {retentionError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Backup Frequency */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Backup Frequency
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        How often to create full data backups
                      </p>
                    </div>
                    <div className="relative w-full sm:w-[180px]">
                      <select
                        value={storageSettings.backupFrequency}
                        onChange={(e) =>
                          handleBackupFrequencyChange(e.target.value)
                        }
                        className="w-full appearance-none px-4 py-2.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 pr-10 cursor-pointer focus:border-[#5D5FEF] focus:ring-2 focus:ring-[#5D5FEF]/10 shadow-sm"
                      >
                        <option>Daily</option>
                        <option>Hourly</option>
                        <option>Weekly</option>
                      </select>
                      <ChevronDown
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-800 dark:text-gray-200 pointer-events-none"
                        size={20}
                        strokeWidth={3}
                      />
                    </div>
                  </div>

                  {/* Data Compression */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        Data Compression
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Compress stored logs to reduce storage usage
                      </p>
                    </div>
                    <button
                      onClick={handleCompressionToggle}
                      className={`w-[52px] h-[28px] rounded-full relative transition-all duration-300 ${
                        storageSettings.compression
                          ? "bg-[#5D5FEF]"
                          : "bg-gray-200 dark:bg-slate-700"
                      }`}
                    >
                      <motion.div
                        animate={{ x: storageSettings.compression ? 26 : 3 }}
                        className="absolute top-1 w-5 h-5 bg-white rounded-full shadow-md"
                      />
                    </button>
                  </div>

                  {/* Storage Usage Visualization */}
                  <div className="bg-gray-50 dark:bg-slate-900/60 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
                    <h4 className="text-gray-900 dark:text-slate-100 font-semibold mb-5">
                      Storage Usage
                    </h4>
                    <div className="space-y-5">
                      {storageSettings.usage.map((item) => (
                        <div key={item.label} className="space-y-2.5">
                          <div className="flex justify-between items-center text-[13px] font-bold">
                            <span className="text-gray-500 dark:text-gray-400">
                              {item.label}
                            </span>
                            <span className="text-gray-600 dark:text-gray-200">
                              {item.displayUsed || `${item.current} GB`} /{" "}
                              {item.displayTotal || `${item.total} GB`}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{
                                width: `${Math.min(100, ((item.usedBytes ?? item.current) / (item.capacityBytes ?? item.total)) * 100)}%`,
                              }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={`h-full rounded-full ${item.color}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "Email" && (
              <motion.div
                key="email"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-0"
              >
                <h3 className="text-xl font-bold leading-7 text-gray-900 dark:text-white mb-7">
                  Email Configuration
                </h3>

                <div className="space-y-0 max-w-full">
                  {/* SMTP Host */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        SMTP Host
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Outgoing mail server hostname
                      </p>
                    </div>
                    <div className="w-full sm:w-[300px]">
                      <input
                        id="smtp-host"
                        name="smtpHost"
                        type="text"
                        required
                        value={emailSettings.smtpHost}
                        onChange={(e) => {
                          const value = e.target.value;
                          setEmailSettings({
                            ...emailSettings,
                            smtpHost: value,
                          });
                          if (value !== "" && !isValidSmtpHost(value)) {
                            setSmtpHostError(
                              "Enter a valid SMTP hostname or IP address",
                            );
                          } else {
                            setSmtpHostError("");
                          }
                        }}
                        onBlur={(e) => {
                          const trimmedValue = e.target.value.trim();
                          setEmailSettings((previous) => ({
                            ...previous,
                            smtpHost: trimmedValue,
                          }));
                          if (trimmedValue && !isValidSmtpHost(trimmedValue)) {
                            setSmtpHostError(
                              "Enter a valid SMTP hostname or IP address",
                            );
                          }
                        }}
                        aria-invalid={Boolean(smtpHostError)}
                        aria-describedby={
                          smtpHostError ? "smtp-host-error" : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 shadow-sm ${
                          smtpHostError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {smtpHostError && (
                        <p
                          id="smtp-host-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {smtpHostError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* SMTP Port */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        SMTP Port
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Port for SMTP connection (587 for TLS)
                      </p>
                    </div>
                    <div className="w-full sm:w-[260px]">
                      <input
                        id="smtp-port"
                        name="smtpPort"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]+"
                        required
                        value={emailSettings.smtpPort}
                        onChange={(e) => {
                          const value = e.target.value;
                          setEmailSettings({
                            ...emailSettings,
                            smtpPort: value,
                          });
                          if (value !== "" && !isValidSmtpPort(value)) {
                            setSmtpPortError(
                              "SMTP Port must be a whole number between 1 and 65534",
                            );
                          } else {
                            setSmtpPortError("");
                          }
                        }}
                        onBlur={(e) => {
                          const trimmedValue = e.target.value.trim();
                          setEmailSettings((previous) => ({
                            ...previous,
                            smtpPort: trimmedValue,
                          }));
                        }}
                        aria-invalid={Boolean(smtpPortError)}
                        aria-describedby={
                          smtpPortError ? "smtp-port-error" : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 text-center focus:ring-2 shadow-sm ${
                          smtpPortError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {smtpPortError && (
                        <p
                          id="smtp-port-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {smtpPortError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* From Email */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between py-6 border-b border-gray-200 dark:border-slate-800">
                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-semibold leading-5 text-gray-900 dark:text-slate-100 text-[15px]">
                        From Email Address
                      </h4>
                      <p className="text-[13px] leading-5 text-gray-500 dark:text-slate-400 font-medium tracking-tight">
                        Sender address for all system emails
                      </p>
                    </div>
                    <div className="w-full sm:w-[300px]">
                      <input
                        id="from-email-address"
                        name="fromAddress"
                        type="email"
                        required
                        value={emailSettings.fromAddress}
                        onChange={(e) => {
                          const value = e.target.value;
                          setEmailSettings({
                            ...emailSettings,
                            fromAddress: value,
                          });
                          if (value !== "" && !isValidFromEmail(value)) {
                            setFromAddressError(
                              "Enter a valid From Email Address",
                            );
                          } else {
                            setFromAddressError("");
                          }
                        }}
                        onBlur={(e) => {
                          const normalizedValue = e.target.value
                            .trim()
                            .toLowerCase();
                          setEmailSettings((previous) => ({
                            ...previous,
                            fromAddress: normalizedValue,
                          }));
                          if (
                            normalizedValue &&
                            !isValidFromEmail(normalizedValue)
                          ) {
                            setFromAddressError(
                              "Enter a valid From Email Address",
                            );
                          }
                        }}
                        aria-invalid={Boolean(fromAddressError)}
                        aria-describedby={
                          fromAddressError ? "from-address-error" : undefined
                        }
                        className={`w-full px-4 py-2.5 bg-white dark:bg-slate-900 border rounded-xl text-sm outline-none transition-all text-gray-800 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:ring-2 shadow-sm ${
                          fromAddressError
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/10"
                            : "border-gray-200 dark:border-slate-700 focus:border-[#5D5FEF] focus:ring-[#5D5FEF]/10"
                        }`}
                      />
                      {fromAddressError && (
                        <p
                          id="from-address-error"
                          className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400"
                          role="alert"
                        >
                          {fromAddressError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Send Test Email Action */}
                  <div className="pt-10">
                    <button
                      onClick={handleSendTestEmail}
                      className="inline-flex items-center gap-3 text-[#5D5FEF] hover:text-[#4D4FDF] font-semibold transition-all px-3 py-2 rounded-xl hover:bg-blue-50 dark:hover:bg-indigo-500/10"
                    >
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-slate-900">
                        <Mail size={16} />
                      </div>
                      <span className="text-[15px]">Send Test Email</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
