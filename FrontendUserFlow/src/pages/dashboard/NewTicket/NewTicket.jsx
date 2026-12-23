import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../../utils/axiosConfig";
import { useToast } from "../../../components/Toast";
import { X, Send, Save, FileText, ChevronDown, Clock, Trash2, Search, Loader2, CloudUpload } from "lucide-react";
import PriorityPopup from "./PriorityPopup";
import SuccessPopup from "./SuccessPopup";
import CancelPopup from "./CancelPopup";


const MIN_TITLE_WORDS = 1;
const MIN_DESCRIPTION_WORDS = 3;

const PLACEHOLDER_TEXTS = new Set([
  "test", "testing", "tests", "test test", "trial", "sample", "dummy", "demo",
  "temp", "temporary", "asdf", "asdfgh", "qwerty", "abc", "abcd", "xyz",
  "random", "blah", "blah blah", "lorem ipsum", "none", "nothing", "nil",
  "null", "undefined", "na", "n a", "no", "yes", "ok", "okay", "hi", "hello",
  "hey", "help", "issue", "problem", "ticket", "title", "description", "text",
]);

// Real technical abbreviations that legitimately contain no vowels.
const ALLOWED_NO_VOWEL_WORDS = new Set([
  "html", "http", "https", "ctrl", "sftp", "smtp", "smtps", "dhcp", "ntfs",
  "mssql", "pgsql", "xlsx", "pptx", "grpc", "sshd", "vpns",
]);

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
// Scripts written without spaces between words (word-count rule is skipped for these)
const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;

// Heuristic for keyboard-mash. Only plain Latin words are judged;
// words in other scripts are always accepted.
const isGibberishWord = (word) => {
  if (word.length < 4 || !/^[A-Za-z]+$/.test(word)) return false;
  const lower = word.toLowerCase();
  if (ALLOWED_NO_VOWEL_WORDS.has(lower)) return false;
  if (KEYBOARD_ROWS.some((row) => row.includes(lower) || [...row].reverse().join("").includes(lower))) return true; // asdf, qwert, zxcv
  if (word.length <= 4 && word === word.toUpperCase()) return false; // short acronym, e.g. NGFW
  if (!/[aeiouy]/.test(lower)) return true;       // bcdfg
  if (/[^aeiouy]{6,}/.test(lower)) return true;   // asdfjkl
  if (/(.)\1{3,}/.test(lower)) return true;       // aaaa, hhhhh
  if (/^(.{2,3})\1{2,}$/.test(lower)) return true; // hahaha, ababab
  return false;
};


const getMeaningfulError = (value, label, { minWords = 1, live = false } = {}) => {
  const text = (value || "").trim();
  if (!text) return live ? "" : `${label} cannot be empty`;

  let words = text.match(/[\p{L}\p{M}]+/gu) || [];
  if (live && /[\p{L}\p{M}]$/u.test(value)) words = words.slice(0, -1);
  const realWords = words.filter((w) => w.length >= 2);

  if (!live) {
    if (!realWords.some((w) => w.length >= 3)) return `${label} must contain at least one real word`;
    if (PLACEHOLDER_TEXTS.has(words.join(" ").toLowerCase())) {
      return `${label} is too generic. Please describe the actual issue`;
    }
    if (realWords.length < minWords && !CJK_RE.test(text)) {
      return `${label} must contain at least ${minWords} word${minWords > 1 ? "s" : ""}`;
    }
  }

  const lowered = realWords.map((w) => w.toLowerCase());
  if (lowered.length >= 3 && new Set(lowered).size / lowered.length <= 0.34) {
    return `${label} repeats the same words. Please describe the issue clearly`;
  }

  const gibberish = realWords.filter(isGibberishWord);
  if (gibberish.length && gibberish.length * 2 >= realWords.length) {
    return `${label} contains text that does not look meaningful ("${gibberish[0]}")`;
  }
  return "";
};


const SUPPORTED_ATTACHMENT_FORMATS = "JPEG, PNG, PDF, and MP4";
const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.pdf,.mp4,image/jpeg,image/png,application/pdf,video/mp4";
const ATTACHMENT_MIME_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
  mp4: "video/mp4",
};

const isSupportedAttachment = (file) => {
  const name = file?.name || "";
  const dot = name.lastIndexOf(".");
  if (dot === -1) return false;
  const expectedType = ATTACHMENT_MIME_BY_EXT[name.slice(dot + 1).toLowerCase()];
  if (!expectedType) return false; // e.g. .gif .tiff .bmp .ico .zip .msi .txt .jmx
  // Some browsers/OSes report no MIME type; otherwise it must agree with the extension.
  return !file.type || file.type === expectedType;
};

export default function CreateTicket() {
  const location = useLocation();
  const navigate = useNavigate();
  const editTicket = location.state?.editTicket || null;
  const existingAttachments = editTicket
    ? (Array.isArray(editTicket.attachments) && editTicket.attachments.length
      ? editTicket.attachments
      : editTicket.screenshot ? [editTicket.screenshot] : [])
    : [];
  const uploadsBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";
  const fileInputRef = useRef(null);
  const TAG_MAX_LENGTH = 50;
  const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;
  const [attachmentError, setAttachmentError] = useState("");
  const [removedAttachments, setRemovedAttachments] = useState([]);
  const toast = useToast();

  const [form, setForm] = useState({
    department: "",
    department_id: null,
    project: "",
    project_id: null,
    team_id: null,
    team_name: "",
    priority: "low",
    title: "",
    tag: "",
    description: "",
    screenshot: null,
    files: [],
  });

  useEffect(() => {
    if (!editTicket) return;
    setForm((current) => ({
      ...current,
      department: editTicket.department || "",
      project: editTicket.project || "",
      team_id: editTicket.team_id ?? null,
      team_name: editTicket.team_name || "",
      priority: (editTicket.priority || "low").toLowerCase(),
      title: editTicket.issue_title || "",
      tag: editTicket.tag || "",
      description: editTicket.description || "",
    }));
  }, [editTicket]);

  const [errors, setErrors] = useState({});
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [backendError, setBackendError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [activeDraftId, setActiveDraftId] = useState(null);

  // Validation state for real-time validation
  const [titleError, setTitleError] = useState("");
  const [tagError, setTagError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");

  const priorities = [
    { key: "low", title: "Low Priority", desc: "Minor issue" },
    { key: "medium", title: "Medium Priority", desc: "Work affected" },
    { key: "high", title: "High Priority", desc: "Critical impact" },
    { key: "critical", title: "Critical Priority", desc: "Service down" },
  ];

  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);
  const [showPriorityDropdown, setShowPriorityDropdown] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // ── Search states ──────────────────────────────────────────────
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");

  const [drafts, setDrafts] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [deptTeams, setDeptTeams] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);

  // ── Set filteredProjects to all projects (no department filter) ──
  useEffect(() => {
    // Ensure projects is an array before setting
    if (Array.isArray(projects)) {
      setFilteredProjects(projects);
    } else {
      setFilteredProjects([]);
    }
  }, [projects]);

  // ── Further filter projects by search ─────────────────────────
  const searchedProjects = useMemo(() => {
    // Ensure filteredProjects is an array
    if (!Array.isArray(filteredProjects)) return [];
    if (!projectSearch) return filteredProjects;
    return filteredProjects.filter(p =>
      p.name?.toLowerCase().includes(projectSearch.toLowerCase())
    );
  }, [filteredProjects, projectSearch]);

  // ── Teams created by department (only the selected department) ──
  const searchedDeptTeams = useMemo(() => {
    if (!Array.isArray(deptTeams)) return [];
    const dept = (form.department || "").toLowerCase();
    const q = projectSearch.toLowerCase();
    return deptTeams.filter(
      (tm) =>
        (!dept || String(tm.department ?? "").toLowerCase() === dept) &&
        (!q || String(tm.team_name ?? "").toLowerCase().includes(q))
    );
  }, [deptTeams, form.department, projectSearch]);

  // ── Filter departments by search ──────────────────────────────
  const searchedDepartments = useMemo(() => {
    // Ensure departments is an array
    if (!Array.isArray(departments)) return [];
    if (!departmentSearch) return departments;
    return departments.filter(d =>
      d.department_name?.toLowerCase().includes(departmentSearch.toLowerCase())
    );
  }, [departments, departmentSearch]);

  const handleBrowseClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = (e) => {
    selectAttachment(e.target.files);
    e.target.value = "";
  };

  const selectAttachment = (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;

    const unsupported = selected.filter((file) => !isSupportedAttachment(file));
    const oversized = selected.filter(
      (file) => isSupportedAttachment(file) && file.size > MAX_ATTACHMENT_BYTES
    );
    const accepted = selected.filter(
      (file) => !unsupported.includes(file) && !oversized.includes(file)
    );

    const messages = [];
    if (unsupported.length) {
      messages.push(
        `Unsupported file format: ${unsupported.map((file) => file.name).join(", ")}. Supported formats: ${SUPPORTED_ATTACHMENT_FORMATS}.`
      );
    }
    if (oversized.length) {
      messages.push(
        `Max. file size is exceeded. Each file must be 50 MB or smaller: ${oversized.map((file) => file.name).join(", ")}`
      );
    }
    const message = messages.join(" ");
    setAttachmentError(message);
    if (message) toast.error(message);

    if (accepted.length) {
      setForm((current) => ({ ...current, files: [...current.files, ...accepted] }));
    }
  };

  const handleFileDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    setIsDraggingFile(true);
  };

  const handleFileDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget)) setIsDraggingFile(false);
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    selectAttachment(e.dataTransfer.files);
  };

  // Validation functions
  const getTitleError = (value, { strict = false } = {}) => {
    if (!value) return "";
    if (value.length > 100) return "Title must not exceed 100 characters";
    if (/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u20E3\uFE0F]/u.test(value)) {
      return "Title should not contain emojis";
    }
    if (/\p{N}/u.test(value)) return "Title should not contain numbers";
    if (/[^\p{L}\p{M}\s]/u.test(value)) return "Title should not contain special characters";
    return getMeaningfulError(value, "Title", { minWords: MIN_TITLE_WORDS, live: !strict });
  };

  const validateTitle = (value) => {
    const message = getTitleError(value);
    setTitleError(message);
    return !message;
  };

  // UPDATED: Tag validation - only allow letters, numbers, and #
  const validateTag = (value) => {
    if (!value) {
      setTagError("");
      return true;
    }
    if (value.length > TAG_MAX_LENGTH) {
      setTagError(`Tag must not exceed ${TAG_MAX_LENGTH} characters`);
      return false;
    }
    if (!/^[a-zA-Z0-9#]+$/.test(value)) {
      setTagError("Tag should only contain letters, numbers, and # symbol");
      return false;
    }
    setTagError("");
    return true;
  };

  const validateDescription = (value) => {
    if (!value) {
      setDescriptionError("");
      return true;
    }
    if (value.length > 200) {
      setDescriptionError("Description must not exceed 200 characters");
      return false;
    }
    // Allow letters, numbers, spaces, and common punctuation
    // Allowed: .,!?;:'"()- and spaces
    if (!/^[a-zA-Z0-9\s.,!?;:'"()-]+$/.test(value)) {
      setDescriptionError("Description contains invalid characters");
      return false;
    }
    const meaningfulMessage = getMeaningfulError(value, "Description", {
      minWords: MIN_DESCRIPTION_WORDS,
      live: true,
    });
    if (meaningfulMessage) {
      setDescriptionError(meaningfulMessage);
      return false;
    }
    setDescriptionError("");
    return true;
  };

  // Handle title change with validation
  const handleTitleChange = (e) => {
    const value = e.target.value.slice(0, 100);
    setForm(current => ({ ...current, title: value }));
    validateTitle(value);
    if (backendError) setBackendError("");
  };

  // Handle tag change with validation
  const handleTagChange = (e) => {
    const value = e.target.value.slice(0, TAG_MAX_LENGTH);
    setForm(current => ({ ...current, tag: value }));
    validateTag(value);
  };

  // Handle description change with validation
  const handleDescriptionChange = (e) => {
    const value = e.target.value.slice(0, 200);
    setForm(current => ({ ...current, description: value }));
    validateDescription(value);
    e.target.style.height = "auto";
    e.target.style.height = `${e.target.scrollHeight}px`;
  };

  // Full meaningful-text check when the user leaves the field
  const handleTitleBlur = () => {
    if (form.title) setTitleError(getTitleError(form.title, { strict: true }));
  };

  const handleDescriptionBlur = () => {
    if (!form.description || !validateDescription(form.description)) return;
    setDescriptionError(
      getMeaningfulError(form.description, "Description", { minWords: MIN_DESCRIPTION_WORDS })
    );
  };

  // VALIDATION for submit - Project is now optional
  const validate = () => {
    let newErrors = {};
    if (!form.department) newErrors.department = "Please select a department";
    // Project validation removed - it's now optional

    // Share live and submit-time rules, including emoji and Unicode symbols.
    const titleMessage = form.title ? getTitleError(form.title, { strict: true }) : "Please enter issue title";
    if (titleMessage) newErrors.title = titleMessage;

    // Tag validation
    if (form.tag) {
      if (form.tag.length > TAG_MAX_LENGTH) {
        newErrors.tag = `Tag must not exceed ${TAG_MAX_LENGTH} characters`;
      } else if (!/^[a-zA-Z0-9#]+$/.test(form.tag)) {
        newErrors.tag = "Tag should only contain letters, numbers, and # symbol";
      }
    }

    // Description validation
    if (!form.description) {
      newErrors.description = "Please enter description";
    } else if (form.description.length > 200) {
      newErrors.description = "Description must not exceed 200 characters";
    } else if (/\d/.test(form.description)) {
      newErrors.description = "Description should not contain numbers";
    } else if (/[!@#$%^&*()_+\-=\[\]{};:'"\\|,.<>\/?]+/.test(form.description)) {
      newErrors.description = "Description should not contain special characters";
    } else {
      const meaningfulMessage = getMeaningfulError(form.description, "Description", {
        minWords: MIN_DESCRIPTION_WORDS,
      });
      if (meaningfulMessage) newErrors.description = meaningfulMessage;
    }

    setErrors(newErrors);
    setBackendError("");
    return Object.keys(newErrors).length === 0;
  };

  // ── SUBMIT ──────────────────────────────────────────────────────
  const handleSubmit = async () => {
    // PREVENT DUPLICATE SUBMISSIONS
    if (isSubmitting) {
      console.log("⚠️ Submission already in progress, ignoring duplicate click");
      if (toast && typeof toast.warning === 'function') {
        toast.warning("Please wait, your ticket is being submitted...", {
          title: "Processing",
          duration: 3000,
        });
      }
      return;
    }

    console.log("Submit button clicked");
    console.log("Form data:", form);

    setBackendError("");

    const invalidFiles = (form.files || []).filter(
      (file) => !isSupportedAttachment(file) || file.size > MAX_ATTACHMENT_BYTES
    );
    if (invalidFiles.length) {
      const message = `Please remove unsupported or oversized files: ${invalidFiles.map((file) => file.name).join(", ")}. Supported formats: ${SUPPORTED_ATTACHMENT_FORMATS}, up to 50 MB per file.`;
      setAttachmentError(message);
      toast.error(message);
      return;
    }

    if (!validate()) {
      if (toast && typeof toast.error === 'function') {
        toast.error("Please fix all validation errors ❌", {
          title: "Validation Error",
          duration: 4000,
        });
      }
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();

      formData.append("department", form.department);
      // Only append project if it exists
      if (form.project) {
        formData.append("project", form.project);
      }

      if (form.team_id) {
        formData.append("team_id", form.team_id);
      }
      formData.append("priority", form.priority);
      formData.append("issue_title", form.title);
      formData.append("tag", form.tag);
      formData.append("description", form.description);

      form.files.forEach((file) => formData.append("attachments", file));

      console.log("Sending FormData:");
      for (let [key, value] of formData.entries()) {
        console.log(key, ":", value);
      }

      if (editTicket) {
        removedAttachments.forEach((filename) => {
          formData.append("remove_attachments", filename);
        });
      }

      const response = editTicket
        ? await api.put(`/tickets/${editTicket.id}/reporter-edit`, formData, {
          withCredentials: true,
          headers: { "Content-Type": "multipart/form-data" },
        })
        : await api.post("/tickets", formData, {
          withCredentials: true,
          headers: { "Content-Type": "multipart/form-data" },
        });

      if (editTicket) {
        toast.success("Ticket updated successfully", { duration: 3000 });
        navigate("/my-tickets", { replace: true });
        return;
      }

      console.log("Response:", response.data);
      window.dispatchEvent(new CustomEvent("ticketSubmitted"));

      // A submitted draft is no longer needed. Remove only the draft that was
      // explicitly loaded with "Continue", leaving other saved drafts intact.
      if (activeDraftId) {
        try {
          await api.delete(`/tickets/drafts/${activeDraftId}`);
          setDrafts((currentDrafts) =>
            currentDrafts.filter((draft) => draft.id !== activeDraftId)
          );
          setActiveDraftId(null);
        } catch (draftError) {
          console.error("Submitted ticket, but could not remove its draft:", draftError);
          if (toast && typeof toast.warning === "function") {
            toast.warning("Ticket was submitted, but its draft could not be removed.", {
              title: "Draft not removed",
              duration: 5000,
            });
          }
        }
      }

      if (toast && typeof toast.success === 'function') {
        toast.success("Ticket created successfully ✅", {
          title: "Success",
          duration: 3000,
        });
      }

      setShowSuccess(true);

      setForm({
        department: "",
        department_id: null,
        project: "",
        project_id: null,
        team_id: null,
        team_name: "",
        priority: "low",
        title: "",
        tag: "",
        description: "",
        files: [],
      });

      setTitleError("");
      setTagError("");
      setDescriptionError("");
      setBackendError("");

    } catch (error) {
      console.error("Submit error:", error);
      console.error("Error response:", error.response?.data);

      if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        console.log("Status:", status);
        console.log("Response data:", data);

        // Handle duplicate ticket error (409 Conflict)
        if (status === 409) {
          const errorMessage = data.detail || "Duplicate ticket detected";
          setBackendError(errorMessage);

          if (toast && typeof toast.warning === 'function') {
            toast.warning(errorMessage, {
              title: "Duplicate Detected",
              duration: 6000,
            });
          }
        } else if (status === 400) {
          const errorMessage = data.detail || data.message || "Validation error";
          console.log("Validation error message:", errorMessage);

          if (/^issue title/i.test(errorMessage)) {
            setBackendError(errorMessage);
            document.getElementById("issue_title")?.focus();

            if (toast && typeof toast.error === 'function') {
              toast.error(errorMessage, {
                title: "Validation Error",
                duration: 6000,
              });
            }
          } else if (/^description/i.test(errorMessage)) {
            setErrors(prev => ({ ...prev, description: errorMessage }));
            document.getElementById("issue_description")?.focus();

            if (toast && typeof toast.error === 'function') {
              toast.error(errorMessage, {
                title: "Validation Error",
                duration: 6000,
              });
            }
          } else if (/^unsupported file format/i.test(errorMessage)) {
            setAttachmentError(errorMessage);

            if (toast && typeof toast.error === 'function') {
              toast.error(errorMessage, {
                title: "Unsupported File",
                duration: 6000,
              });
            }
          } else if (errorMessage.toLowerCase().includes("department")) {
            setErrors(prev => ({ ...prev, department: errorMessage }));

            if (toast && typeof toast.error === 'function') {
              toast.error(errorMessage, {
                title: "Validation Error",
                duration: 6000,
              });
            }
          } else {
            if (toast && typeof toast.error === 'function') {
              toast.error(errorMessage, {
                title: "Validation Error",
                duration: 5000,
              });
            }
          }
        } else {
          if (toast && typeof toast.error === 'function') {
            toast.error(
              data.detail || data.message || "Failed to create ticket ❌",
              {
                title: "Error",
                duration: 5000,
              }
            );
          }
        }
      } else {
        if (toast && typeof toast.error === 'function') {
          toast.error("Failed to connect to server ❌", {
            title: "Error",
            duration: 5000,
          });
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fetchDrafts = async () => {
    try {
      const response = await api.get("/tickets/drafts");
      setDrafts(response.data);
      console.log("DRAFTS:", response.data);
    } catch (error) {
      console.log("FETCH DRAFT ERROR:", error);
      if (error.response) {
        console.log("Response status:", error.response.status);
        console.log("Response data:", error.response.data);
      }
      if (toast && typeof toast.error === 'function') {
        toast.error("Failed to fetch drafts ❌", {
          title: "Error",
          duration: 3000,
        });
      }
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await api.get("/departments/active");
      console.log("Departments:", response.data);
      setDepartments(response.data);
    } catch (error) {
      console.log("Department fetch error:", error);
      if (toast && typeof toast.error === 'function') {
        toast.error("Failed to fetch departments ❌", {
          title: "Error",
          duration: 3000,
        });
      }
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await api.get("/projects", {
        params: { status: "Active", has_team: true },
      });
      console.log("Projects:", response.data);
      setProjects(response.data);
    } catch (error) {
      console.log("Project fetch error:", error);
      if (toast && typeof toast.error === 'function') {
        toast.error("Failed to fetch projects ❌", {
          title: "Error",
          duration: 3000,
        });
      }
    }
  };

  const fetchDeptTeams = async () => {
    try {
      const response = await api.get("/tickets/team-options");
      setDeptTeams(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.log("Department team fetch error:", error);
      setDeptTeams([]);
    }
  };

  useEffect(() => {
    fetchDrafts();
    fetchDepartments();
    fetchProjects();
    fetchDeptTeams();
  }, []);

  // ================================================================
  // FIXED: handleSaveDraft - Prevents duplicate drafts
  // ================================================================
  const handleSaveDraft = async () => {
    // PREVENT DUPLICATE SAVE REQUESTS
    if (isSavingDraft) {
      console.log("⚠️ Draft save already in progress, ignoring duplicate click");
      if (toast && typeof toast.warning === 'function') {
        toast.warning("Please wait, your draft is being saved...", {
          title: "Processing",
          duration: 3000,
        });
      }
      return;
    }

    console.log("SAVE DRAFT CLICKED");

    // Check if draft has any meaningful content before saving
    const hasMeaningfulContent = form.title?.trim() || form.description?.trim() || form.department || form.project;

    if (!hasMeaningfulContent) {
      if (toast && typeof toast.warning === 'function') {
        toast.warning("Cannot save empty draft. Please add ticket information first.", {
          title: "Empty Draft",
          duration: 4000,
        });
      }
      return;
    }

    // Check if title is "Untitled" or meaningless
    if (form.title?.trim() && ["untitled", "untitled draft", "draft"].includes(form.title.trim().toLowerCase())) {
      if (toast && typeof toast.warning === 'function') {
        toast.warning("Please provide a meaningful title for your draft.", {
          title: "Invalid Title",
          duration: 4000,
        });
      }
      return;
    }

    setIsSavingDraft(true); // Disable button

    try {
      let response;

      // CHECK IF DRAFT ALREADY EXISTS FOR THIS TICKET (based on title)
      const existingDraft = drafts.find(d =>
        d.issue_title === form.title &&
        d.department === form.department &&
        d.project === form.project
      );

      if (existingDraft && activeDraftId === existingDraft.id) {
        // UPDATE existing draft instead of creating new one
        console.log("🔄 Updating existing draft:", existingDraft.id);
        response = await api.put(
          `/tickets/drafts/${existingDraft.id}`,
          {
            department: form.department,
            project: form.project,
            priority: form.priority,
            issue_title: form.title,
            tag: form.tag,
            description: form.description,
            screenshot: null,
          },
          {
            withCredentials: true,
          }
        );
        console.log("DRAFT UPDATED:", response.data);

        if (toast && typeof toast.success === 'function') {
          toast.success("Draft updated successfully ✅", {
            title: "Success",
            duration: 3000,
          });
        }
      } else {
        // If there's another draft with same title but different ID, delete it first
        if (existingDraft) {
          try {
            await api.delete(`/tickets/drafts/${existingDraft.id}`);
          } catch (deleteError) {
            console.log("Could not delete duplicate draft:", deleteError);
          }
        }

        // CREATE NEW draft (only if no active draft exists)
        if (!activeDraftId) {
          console.log("📝 Creating new draft...");
          response = await api.post(
            "/tickets/drafts",
            {
              department: form.department,
              project: form.project,
              priority: form.priority,
              issue_title: form.title,
            tag: form.tag,
              description: form.description,
              screenshot: null,
            },
            {
              withCredentials: true,
            }
          );
          console.log("DRAFT SAVED:", response.data);

          if (toast && typeof toast.success === 'function') {
            toast.success("Draft saved successfully ✅", {
              title: "Success",
              duration: 3000,
            });
          }
        } else {
          // If we have an active draft ID, update it
          console.log("🔄 Updating active draft:", activeDraftId);
          response = await api.put(
            `/tickets/drafts/${activeDraftId}`,
            {
              department: form.department,
              project: form.project,
              priority: form.priority,
              issue_title: form.title,
            tag: form.tag,
              description: form.description,
              screenshot: null,
            },
            {
              withCredentials: true,
            }
          );
          console.log("DRAFT UPDATED:", response.data);

          if (toast && typeof toast.success === 'function') {
            toast.success("Draft updated successfully ✅", {
              title: "Success",
              duration: 3000,
            });
          }
        }
      }

      await fetchDrafts();

    } catch (error) {
      console.log("FULL ERROR:", error);
      const errorMsg = error.response?.data?.detail || "Failed to save draft";

      if (toast && typeof toast.error === 'function') {
        toast.error(errorMsg, {
          title: "Error",
          duration: 5000,
        });
      }
    } finally {
      setIsSavingDraft(false); // Re-enable button
    }
  };

  const handleContinueDraft = (d) => {
    setActiveDraftId(d.id);
    setForm({
      department: d.department || "",
      department_id: null,
      project: d.project || "",
      project_id: null,
      team_id: null,
      team_name: "",
      priority: d.priority || "low",
      title: d.issue_title || "",
      tag: d.tag || "",
      description: d.description || "",
      files: [],
    });

    setShowDrafts(false);

    if (toast && typeof toast.success === 'function') {
      toast.success("Draft loaded successfully ✅", {
        title: "Success",
        duration: 3000,
      });
    }
  };

  // UPDATED: Show confirmation before deleting
  const handleDeleteDraftClick = (draftId) => {
    setDraftToDelete(draftId);
    setShowDeleteConfirm(true);
  };

  // UPDATED: Delete after confirmation
  const handleConfirmDelete = async () => {
    if (!draftToDelete) return;

    try {
      await api.delete(`/tickets/drafts/${draftToDelete}`);
      setDrafts(drafts.filter((draft) => draft.id !== draftToDelete));
      if (activeDraftId === draftToDelete) {
        setActiveDraftId(null);
      }

      if (toast && typeof toast.success === 'function') {
        toast.success("Draft deleted successfully ✅", {
          title: "Success",
          duration: 3000,
        });
      }
    } catch (error) {
      console.log(error);
      if (toast && typeof toast.error === 'function') {
        toast.error("Failed to delete draft ❌", {
          title: "Error",
          duration: 3000,
        });
      }
    } finally {
      setShowDeleteConfirm(false);
      setDraftToDelete(null);
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
    setDraftToDelete(null);
  };

  return (
    <div className="w-full max-w-full min-w-0 font-[Inter] bg-white dark:bg-[#101828] pb-28 md:pb-10">

      {/* HEADER */}
      <div className="mb-5 md:mb-6 flex flex-col items-start gap-3 sm:flex-row sm:justify-between sm:items-center sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight sm:text-[30px] font-bold text-gray-900 dark:text-white">
            {editTicket ? "Edit Ticket" : "Create Support Ticket"}
          </h1>
          <p className="mt-1 text-[13px] sm:text-[16px] text-gray-500 dark:text-gray-400">
            Submit a support request and assign it to a team member
          </p>
        </div>

        {/* Draft Badge */}
        <div
          onClick={() => setShowDrafts(!showDrafts)}
          className="shrink-0 whitespace-nowrap flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#101828] shadow-sm hover:shadow-md transition cursor-pointer"
        >
          <div className="flex items-center gap-2 text-sm sm:text-base text-gray-700 dark:text-gray-400">
            <FileText size={16} className="text-gray-500 dark:text-gray-400" />
            <span className="font-medium">Drafts</span>
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-orange-100 text-orange-600 dark:bg-orange-200/20 dark:text-orange-400">
              {drafts.length}
            </span>
            <ChevronDown
              size={16}
              className={`ml-1 text-gray-400 transition-transform ${showDrafts ? "rotate-180" : ""}`}
            />
          </div>
        </div>
      </div>

      {showDrafts && (
        <div className="mb-5 md:mb-6 bg-yellow-50 dark:bg-[#101828] border border-yellow-200 dark:border-yellow-700 p-3 sm:p-5 rounded-[16px] sm:rounded-[20px]">
          <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm text-orange-600 mb-3">
            <div className="w-6 h-6 shrink-0 rounded-md bg-orange-100 flex items-center justify-center">
              <Save size={14} className="text-orange-500" />
            </div>
            <span>Saved Drafts — Click a draft to continue editing</span>
          </div>

          {drafts.length === 0 ? (
            <p className="text-gray-400 dark:text-gray-500 text-sm">No drafts available</p>
          ) : (
            drafts.map((d, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 sm:p-4 mb-3 last:mb-0 rounded-[16px] sm:rounded-[20px] border border-yellow-400 dark:border-yellow-500 bg-white dark:bg-[#0B1220] shadow-sm"
              >
                <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center rounded-xl bg-orange-100 text-orange-500 dark:bg-orange-500/20 dark:text-orange-300">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-gray-900 dark:text-white break-words">
                      {d.issue_title || "Untitled Draft"}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
                      <span className="break-words max-w-full">{d.department}</span>
                      <span>•</span>
                      <span className="break-words max-w-full">{d.project}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 whitespace-nowrap">
                        <Clock size={14} />
                        Just now
                      </span>
                      <span className="sm:ml-2 px-2 py-0.5 text-xs capitalize whitespace-nowrap rounded-md bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-300">
                        {d.priority || "Low"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={() => handleContinueDraft(d)}
                    className="flex-1 sm:flex-none whitespace-nowrap px-5 py-2 rounded-xl text-white font-medium bg-blue-500 shadow-[0_10px_24px_rgba(37,99,235,0.30)] hover:shadow-[0_14px_30px_rgba(37,99,235,0.38)] transition-all duration-300"
                  >
                    Continue
                  </button>
                  <button
                    onClick={() => handleDeleteDraftClick(d.id)}
                    className="shrink-0 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-[#1F2937]"
                  >
                    <Trash2 size={18} className="text-gray-400" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#1E293B] rounded-[20px] p-5 sm:p-6 max-w-md w-[calc(100%-2rem)] mx-4 shadow-xl">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Are you sure?
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Are you sure you want to delete this draft? This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={handleCancelDelete}
                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-700 transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BACKEND ERROR DISPLAY */}
      {backendError && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-[14px]">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 flex-shrink-0 mt-0.5">
              <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-red-800 dark:text-red-300">Error</p>
              <p className="text-sm text-red-700 dark:text-red-400">{backendError}</p>
            </div>
          </div>
        </div>
      )}

      {/* FORM */}
      <div className="bg-white dark:bg-[#101828] border dark:border-gray-700 rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 lg:p-8">

        {/* DEPARTMENT + PROJECT */}
        <div className="mb-5 sm:mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* DEPARTMENT */}
          <div className="relative">
            <label className="text-[14px] font-medium text-gray-700 dark:text-white">
              Select Department <span className="text-red-500">*</span>
            </label>

            <div
              onClick={() => {
                setShowDepartmentDropdown(true);
                setDepartmentSearch("");
              }}
              className="w-full mt-2 h-[45px] rounded-[14px] px-4 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0A111F] text-gray-900 dark:text-gray-300 flex items-center justify-between cursor-pointer"
            >
              <span className={`truncate pr-2 ${form.department ? "" : "text-gray-400"}`}>
                {form.department || "Select Department"}
              </span>
              <ChevronDown size={16} className="shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
            </div>

            {showDepartmentDropdown && (
              <div className="absolute z-50 mt-1 w-full bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search departments..."
                      value={departmentSearch}
                      onChange={(e) => setDepartmentSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-[#0A111F] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setShowDepartmentDropdown(false);
                      setDepartmentSearch("");
                    }}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#2A3444] rounded-lg transition-colors"
                  >
                    <X size={18} className="text-gray-500 dark:text-gray-400" />
                  </button>
                </div>

                <div className="py-1 max-h-60 overflow-y-auto">
                  {searchedDepartments.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 text-center">
                      No departments found
                    </div>
                  ) : (
                    searchedDepartments.map((dept) => (
                      <div
                        key={dept.id}
                        onClick={() => {
                          setForm({
                            ...form,
                            department: dept.department_name,
                            department_id: dept.id,
                            project: "",
                            project_id: null,
                            team_id: null,
                            team_name: "",
                          });
                          setShowDepartmentDropdown(false);
                          setDepartmentSearch("");
                        }}
                        className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-[#2A3444] cursor-pointer text-sm text-gray-700 dark:text-gray-300"
                      >
                        {dept.department_name}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {errors.department && (
              <p className="text-red-500 text-sm mt-1">{errors.department}</p>
            )}
          </div>

          {/* PROJECT - Now optional */}
          <div className="relative">
            <label className="text-[14px] font-medium text-gray-700 dark:text-white">
              Select Project Team {/* Removed required asterisk */}
            </label>

            <div
              onClick={() => {
                setShowProjectDropdown(true);
                setProjectSearch("");
              }}
              className="w-full mt-2 h-[45px] rounded-[14px] px-4 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0A111F] text-gray-900 dark:text-gray-300 flex items-center justify-between cursor-pointer"
            >
              <span className={`truncate pr-2 ${form.project || form.team_name ? "" : "text-gray-400"}`}>
                {form.team_name || form.project || "Select Project"}
              </span>
              <ChevronDown size={16} className="shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
            </div>

            {showProjectDropdown && (
              <div className="absolute z-50 mt-1 w-full bg-white dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search projects or teams..."
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-[#0A111F] text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                  <button
                    onClick={() => {
                      setShowProjectDropdown(false);
                      setProjectSearch("");
                    }}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-[#2A3444] rounded-lg transition-colors"
                  >
                    <X size={18} className="text-gray-500 dark:text-gray-400" />
                  </button>
                </div>

                <div className="py-1 max-h-60 overflow-y-auto">
                  {searchedProjects.length === 0 && searchedDeptTeams.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 text-center">
                      No projects or teams found
                    </div>
                  ) : (
                    <>
                      {searchedProjects.length > 0 && (
                        <div className="px-4 pt-2 pb-1 text-xs font-semibold text-gray-400 dark:text-gray-500">
                          Projects
                        </div>
                      )}
                      {searchedProjects.map((project) => (
                        <div
                          key={project.id}
                          onClick={() => {
                            setForm({
                              ...form,
                              project: project.name,
                              project_id: project.id,
                              team_id: null,
                              team_name: "",
                            });
                            setShowProjectDropdown(false);
                            setProjectSearch("");
                          }}
                          className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-[#2A3444] cursor-pointer text-sm text-gray-700 dark:text-gray-300"
                        >
                          {project.name}
                        </div>
                      ))}

                      {searchedDeptTeams.length > 0 && (
                        <div className="px-4 pt-2 pb-1 text-xs font-semibold text-gray-400 dark:text-gray-500">
                          Department Teams
                        </div>
                      )}
                      {searchedDeptTeams.map((tm) => (
                        <div
                          key={`team-${tm.team_id}`}
                          onClick={() => {
                            setForm({
                              ...form,
                              project: "",
                              project_id: null,
                              team_id: tm.team_id,
                              team_name: tm.team_name,
                            });
                            setShowProjectDropdown(false);
                            setProjectSearch("");
                          }}
                          className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-[#2A3444] cursor-pointer text-sm text-gray-700 dark:text-gray-300"
                        >
                          {tm.team_name}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Removed project error validation display */}
          </div>
        </div>

        {/* PRIORITY */}
        <div className="mb-5 sm:mb-6 relative">
          <label className="text-[14px] font-medium text-gray-700 dark:text-gray-300">
            Priority Level <span className="text-red-500">*</span>
          </label>

          <div
            onClick={() => setShowPriorityDropdown(true)}
            className="w-full mt-2 h-[45px] rounded-[14px] px-4 text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0A111F] text-gray-900 dark:text-gray-300 flex items-center justify-between cursor-pointer"
          >
            <span className="truncate pr-2">
              {priorities.find(p => p.key === form.priority)?.title || "Choose the Priority"}
            </span>
            <ChevronDown size={16} className="shrink-0 text-gray-500 dark:text-gray-400" aria-hidden="true" />
          </div>

          {showPriorityDropdown && (
            <PriorityPopup
              priorities={priorities}
              form={form}
              setForm={setForm}
              setShowPriorityDropdown={setShowPriorityDropdown}
            />
          )}
        </div>

        {/* TITLE + TAG */}
        <div className="mb-5 sm:mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* ISSUE TITLE */}
          <div>
            <label className="text-[14px] font-medium text-gray-700 dark:text-white">
              Issue Title <span className="text-red-500">*</span>
            </label>

            <input
              id="issue_title"
              maxLength={100}
              type="text"
              placeholder="Brief description of your issue"
              value={form.title}
              onChange={handleTitleChange}
              onBlur={handleTitleBlur}
              className={`w-full mt-2 h-[45px] rounded-[14px] px-4 text-sm border ${backendError ? 'border-red-500 dark:border-red-500' : 'border-gray-200 dark:border-gray-600'
                } bg-white dark:bg-[#0A111F] text-gray-900 dark:text-white`}
            />
            {titleError && (
              <p className="text-red-500 text-sm mt-1">{titleError}</p>
            )}
            {errors.title && !titleError && (
              <p className="text-red-500 text-sm mt-1">{errors.title}</p>
            )}
            {backendError && !titleError && !errors.title && (
              <p className="text-red-500 text-sm mt-1">{backendError}</p>
            )}
            <p className="text-xs text-gray-400 mt-1">
              {form.title.length}/100 characters
            </p>
          </div>

          {/* TAG */}
          <div>
            <label className="text-[14px] font-medium text-gray-700 dark:text-white">
              Tag
            </label>

            <input
              type="text"
              placeholder="e.g. #login #urgent"
              maxLength={TAG_MAX_LENGTH}
              value={form.tag}
              onChange={handleTagChange}
              className={`w-full mt-2 h-[45px] rounded-[14px] px-4 text-sm border ${tagError ? 'border-red-500 dark:border-red-500' : 'border-gray-200 dark:border-gray-600'
                } bg-white dark:bg-[#0A111F] text-gray-900 dark:text-white`}
            />
            {tagError && (
              <p className="text-red-500 text-sm mt-1">{tagError}</p>
            )}
            {errors.tag && !tagError && (
              <p className="text-red-500 text-sm mt-1">{errors.tag}</p>
            )}
            <div className="mt-1 flex items-start justify-between gap-2 text-xs text-gray-400">
              <span>Tag with # (letters, numbers, # only)</span>
              <span className="shrink-0 whitespace-nowrap">{form.tag.length}/{TAG_MAX_LENGTH}</span>
            </div>
          </div>
        </div>

        {/* DESCRIPTION */}
        <div className="mb-5 sm:mb-6">
          <label className="text-[14px] font-medium text-gray-700 dark:text-white">
            Description <span className="text-red-500">*</span>
          </label>

          <textarea
            id="issue_description"
            maxLength={200}
            rows={1}
            placeholder="Please provide detailed information about your issue, including steps to reproduce if applicable"
            value={form.description}
            onChange={handleDescriptionChange}
            onBlur={handleDescriptionBlur}
            className={`w-full mt-2 min-h-[104px] sm:min-h-[62px] rounded-[14px] px-4 py-3 sm:py-4 text-sm resize-none overflow-hidden border ${descriptionError ? 'border-red-500 dark:border-red-500' : 'border-gray-200 dark:border-gray-600'
              } bg-white dark:bg-[#0A111F] text-gray-900 dark:text-white leading-[24px]`}
          />
          {descriptionError && (
            <p className="text-red-500 text-sm mt-1">{descriptionError}</p>
          )}
          {errors.description && !descriptionError && (
            <p className="text-red-500 text-sm mt-1">{errors.description}</p>
          )}
          <p className="text-xs text-gray-400 mt-1">
            {form.description.length}/200 characters
          </p>
        </div>

        {/* FILE UPLOAD */}
        <div className="mb-6 sm:mb-8">
          <label className="text-[14px] font-medium text-gray-700 dark:text-white">
            Upload attachments (Optional):
          </label>

          <div
            onDragOver={handleFileDragOver}
            onDragLeave={handleFileDragLeave}
            onDrop={handleFileDrop}
            className={`mt-3 sm:mt-4 border-2 border-dashed rounded-[16px] sm:rounded-[20px] py-8 sm:py-12 px-4 sm:px-6 text-center ${isDraggingFile
              ? "border-blue-500 bg-blue-50 dark:bg-blue-950"
              : "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#0A111F]"}`}
          >
            <div className="flex justify-center mb-5 sm:mb-8">
              <CloudUpload
                className="w-16 h-16 sm:w-[92px] sm:h-[92px] shrink-0 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
            </div>

            <p className="text-base sm:text-[20px] font-medium text-gray-800 dark:text-white">
              Choose files or drag & drop them here
            </p>

            <p className="mt-2 text-xs sm:text-[14px] text-gray-400">
              JPEG, PNG, PDF, and MP4 formats, up to 50 MB per file
            </p>

            <button
              type="button"
              onClick={handleBrowseClick}
              className="mt-5 sm:mt-6 px-8 py-2.5 rounded-full bg-[#B7D3FF] text-[#2563EB] font-medium hover:bg-[#9FC3FF] transition"
            >
              Browse Files
            </button>

            <input
              type="file"
              multiple
              ref={fileInputRef}
              className="hidden"
              accept={ATTACHMENT_ACCEPT}
              onChange={handleFileChange}
            />

            {attachmentError && (
              <div className="mt-4 text-sm text-red-600 dark:text-red-400">
                <p role="alert">{attachmentError}</p>
                <button type="button" className="mt-2 underline"
                  onClick={() => {
                    setForm(current => ({ ...current, files: current.files.filter(file => isSupportedAttachment(file) && file.size <= MAX_ATTACHMENT_BYTES) }));
                    setAttachmentError("");
                  }}>
                  Dismiss
                </button>
              </div>
            )}

            <ul className="mt-4 space-y-2" aria-live="polite">
              {existingAttachments.filter((filename) => !removedAttachments.includes(filename)).map((filename) => {
                const fileName = String(filename).split("/").pop();
                const fileUrl = String(filename).startsWith("http")
                  ? filename
                  : `${uploadsBaseUrl}/ticket_uploads/${encodeURIComponent(filename)}`;
                const isImage = /\.(jpe?g|png|gif|webp|bmp)$/i.test(fileName);
                return (
                  <li key={`existing-${filename}`} className="flex flex-col items-center gap-2 text-sm text-green-600 min-w-0">
                    {isImage && (
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                        <img src={fileUrl} alt={fileName} className="max-h-40 max-w-full rounded-lg object-contain" />
                      </a>
                    )}
                    <div className="flex items-center justify-center gap-3 max-w-full min-w-0">
                      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="underline break-all min-w-0">
                        {fileName}
                      </a>
                      <button
                        type="button"
                        aria-label={`Remove existing ${fileName}`}
                        title="Remove this uploaded file"
                        onClick={() => setRemovedAttachments((current) => [...current, filename])}
                        className="shrink-0 text-red-600 hover:text-red-800"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
              {removedAttachments.map((filename) => (
                <li key={`removed-${filename}`} className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-gray-500">
                  <span className="break-all">{String(filename).split("/").pop()} — will be removed on save</span>
                  <button
                    type="button"
                    onClick={() => setRemovedAttachments((current) => current.filter((item) => item !== filename))}
                    className="text-blue-600 underline"
                  >
                    Undo
                  </button>
                </li>
              ))}
              {(form.files || []).map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center justify-center gap-3 text-sm text-green-600 min-w-0">
                  <span className="break-all min-w-0">{file.name}</span>
                  <button type="button" className="shrink-0" aria-label={`Remove ${file.name}`}
                    onClick={() => setForm((current) => ({ ...current, files: current.files.filter((_, i) => i !== index) }))}>
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* BUTTONS */}
        <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-4 mt-6">
          <div className="grid grid-cols-2 sm:flex gap-3 order-2 sm:order-1">
            <button
              onClick={() => setShowCancelModal(true)}
              disabled={isSubmitting || isSavingDraft}
              className="w-full sm:w-auto min-w-0 px-3 sm:px-6 py-2.5 text-sm sm:text-base border dark:border-gray-600 rounded-[14px] flex gap-2 items-center justify-center text-gray-900 dark:text-gray-300 bg-white dark:bg-transparent hover:bg-gray-50 dark:hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X size={16} className="shrink-0" />
              <span>Cancel</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSubmitting || isSavingDraft}
              className="w-full sm:w-auto min-w-0 px-3 sm:px-6 py-2.5 text-sm sm:text-base border dark:border-gray-600 rounded-[14px] flex gap-2 items-center justify-center text-orange-500 dark:text-orange-400 bg-orange-50 dark:bg-[#FFFBEB] hover:bg-orange-100 dark:hover:bg-orange-50/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavingDraft ? (
                <>
                  <Loader2 size={16} className="shrink-0 animate-spin" />
                  <span className="whitespace-nowrap">Saving...</span>
                </>
              ) : (
                <>
                  <Save size={16} className="shrink-0" />
                  <span className="whitespace-nowrap">Save as Draft</span>
                </>
              )}
            </button>
          </div>

          <button
            onClick={handleSubmit}
            disabled={isSubmitting || isSavingDraft}
            className="order-1 sm:order-2 w-full sm:w-auto px-4 sm:px-6 py-3 sm:py-2.5 bg-[#2563EB] text-white rounded-[14px] flex items-center justify-center gap-3 shadow-[0_10px_24px_rgba(37,99,235,0.30)] hover:shadow-[0_14px_30px_rgba(37,99,235,0.38)] transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span className="font-medium whitespace-nowrap">{editTicket ? "Saving..." : "Submitting..."}</span>
              </>
            ) : (
              <>
                <div className="w-7 h-7 rounded-[10px] bg-white/15 flex items-center justify-center">
                  <Send size={15} />
                </div>
                <span className="font-medium whitespace-nowrap">{editTicket ? "Save Changes" : "Submit Ticket"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* TIPS SECTION */}
      <div className="mt-5 sm:mt-6 mb-6 sm:mb-8 bg-blue-50 dark:bg-[#0A111F] p-4 sm:p-6 rounded-[16px] sm:rounded-[20px]">
        <h3 className="font-semibold mb-3 text-black-100 dark:text-blue-300">Tips for a great ticket</h3>
        <ul className="text-sm text-blue-700 dark:text-blue-700 space-y-3">
          {[
            "Be specific about the issue and when it started",
            "Include steps to reproduce the problem",
            "Mention any error messages or codes",
            "Note affected users or environments",
          ].map((text, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="w-[22px] h-[22px] shrink-0 flex items-center justify-center rounded-full text-xs font-semibold bg-blue-100 text-blue-600 dark:bg-[#DBEAFE] dark:text-blue-600">
                {i + 1}
              </span>
              <span className="min-w-0 break-words">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* MODALS */}
      {showSuccess && (
        <SuccessPopup
          setShowSuccess={setShowSuccess}
        />
      )}
      {showCancelModal && (
        <CancelPopup
          setShowCancelModal={setShowCancelModal}
        />
      )}
    </div>
  );
}
