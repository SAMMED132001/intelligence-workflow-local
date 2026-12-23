// import { useState, useEffect, useRef } from "react";
// import { motion, AnimatePresence } from "framer-motion";
// import {
//   Edit,
//   Trash2,
//   Mail,
//   UserCheck,
//   Shield,
//   Users,
//   Activity,
//   Plus,
//   Search,
//   MoreVertical,
//   Download,
//   User,
//   Upload,
//   FileSpreadsheet,
//   X,
//   CheckCircle,
//   AlertCircle,
//   FileUp,
//   ChevronLeft,
//   ChevronRight,
//   RefreshCw
// } from "lucide-react";
// import api from "../../utils/axiosConfig";
// import toast from "../../components/toast";
// import Swal from "sweetalert2";
// import { useNavigate } from "react-router-dom";
// import * as XLSX from 'xlsx';
// import { UserX } from "lucide-react";

// export default function Usermanagement() {
//   const [tempEmails, setTempEmails] = useState([]);
//   const [currentEmail, setCurrentEmail] = useState("");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [isRefreshing, setIsRefreshing] = useState(false);
//   const [roleFilter, setRoleFilter] = useState("");
//   const [statusFilter, setStatusFilter] = useState("");
//   const [usersData, setUsersData] = useState([]);
//   const [showModal, setShowModal] = useState(false);
//   const [isEdit, setIsEdit] = useState(false);
//   const [selectedUserIndex, setSelectedUserIndex] = useState(null);
//   const [openMenu, setOpenMenu] = useState(null);
//   const [dropdownPosition, setDropdownPosition] = useState('bottom');
//   const [departments, setDepartments] = useState([]);
//   const [activeUsersCount, setActiveUsersCount] = useState(0);

//   const [showRoleModal, setShowRoleModal] = useState(false);
//   const [roleUser, setRoleUser] = useState(null);
//   const [selectedLevel, setSelectedLevel] = useState("");
//   const [teamCount, setTeamCount] = useState(0);

//   // Delete User Modal States
//   const [showDeleteModal, setShowDeleteModal] = useState(false);
//   const [userToDelete, setUserToDelete] = useState(null);
//   const [deleting, setDeleting] = useState(false);

//   // Custom Modals States
//   const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);
//   const [showSuccessModal, setShowSuccessModal] = useState(false);
//   const [successConfig, setSuccessConfig] = useState({ title: "", text: "" });

//   const [formData, setFormData] = useState({
//     name: "",
//     dept: "Engineering",
//     role: "Developer"
//   });
//   const [roles, setRoles] = useState([]);
//   const navigate = useNavigate();

//   // Pagination States
//   const [currentPage, setCurrentPage] = useState(1);
//   const [itemsPerPage, setItemsPerPage] = useState(10);

//   // Bulk Import States
//   const [showBulkImportModal, setShowBulkImportModal] = useState(false);
//   const [importFile, setImportFile] = useState(null);
//   const [importPreview, setImportPreview] = useState([]);
//   const [importing, setImporting] = useState(false);
//   const [importErrors, setImportErrors] = useState([]);
//   const [importSuccessCount, setImportSuccessCount] = useState(0);
//   const fileInputRef = useRef(null);

//   const rowRefs = useRef({});
//   const containerRef = useRef(null);
//   const [userPermissions, setUserPermissions] = useState({});

//   const userPermission = userPermissions["User Management"] || {};
//   const canView = Boolean(userPermission.can_view);
//   const canCreate = Boolean(userPermission.can_create);
//   const canEdit = Boolean(userPermission.can_edit);
//   const canDelete = Boolean(userPermission.can_delete);
//   const canExport = Boolean(userPermission.can_view);
//   const hasAnyWriteAccess = canCreate || canEdit || canDelete;
//   const permissionsReady = Object.keys(userPermissions).length > 0;

//   // Default avatar colors for users without images
//   const avatarColors = [
//     'bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500',
//     'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500',
//     'bg-orange-500', 'bg-cyan-500', 'bg-rose-500', 'bg-violet-500'
//   ];

//   useEffect(() => {
//     if (usersData.length > 0) {
//       const activeUsers = usersData.filter(user => user.is_active === true).length;
//       setActiveUsersCount(activeUsers);
//     }
//   }, [usersData]);

//   const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

//   useEffect(() => {
//     const loadPermissions = async () => {
//       try {
//         const response = await api.get("/admin/auth/my-permissions", {
//           withCredentials: true,
//         });

//         const permissionsMap = {};
//         response.data.forEach((item) => {
//           permissionsMap[item.module_name] = item;
//         });

//         setUserPermissions(permissionsMap);
//       } catch (error) {
//         console.error("Failed to load User Management permissions:", error);
//         setUserPermissions({});
//       }
//     };

//     loadPermissions();
//     fetchUsers();
//     fetchDepartments();
//     fetchActiveUsers();
//     fetchRoles();
//     fetchTeamCount();

//     const interval = setInterval(() => {
//       fetchUsers();
//     }, 30000);

//     // ✅ Refresh roles when tab becomes visible
//     const handleVisibilityChange = () => {
//       if (!document.hidden) {
//         fetchRoles();
//       }
//     };

//     document.addEventListener('visibilitychange', handleVisibilityChange);

//     return () => {
//       clearInterval(interval);
//       document.removeEventListener('visibilitychange', handleVisibilityChange);
//     };
//   }, []);

//   // ✅ Auto-refresh roles every 30 seconds
//   useEffect(() => {
//     const roleInterval = setInterval(() => {
//       if (!document.hidden) {
//         fetchRoles();
//       }
//     }, 30000);

//     return () => clearInterval(roleInterval);
//   }, []);

//   const permissionsFallback = {
//     can_view: false,
//     can_create: false,
//     can_edit: false,
//     can_delete: false,
//   };

//   const effectivePermission = permissionsReady ? userPermission : permissionsFallback;
//   const effectiveCanView = Boolean(effectivePermission.can_view);
//   const effectiveCanCreate = Boolean(effectivePermission.can_create);
//   const effectiveCanEdit = Boolean(effectivePermission.can_edit);
//   const effectiveCanDelete = Boolean(effectivePermission.can_delete);
//   const effectiveCanExport = Boolean(effectivePermission.can_view);
//   const effectiveHasAnyWriteAccess = effectiveCanCreate || effectiveCanEdit || effectiveCanDelete;
//   const showActionsColumn =
//     effectiveCanCreate || effectiveCanEdit || effectiveCanDelete;

//   // ✅ UPDATED: Fetch users from admin endpoint
//   const fetchUsers = async () => {
//     try {
//       const response = await api.get("/admin/users", {
//         withCredentials: true
//       });

//       console.log("Users data:", response.data);
//       const users = response.data.users || response.data || [];
//       setUsersData(users);

//       const activeUsers = users.filter(user => user.is_active === true).length;
//       setActiveUsersCount(activeUsers);
//     } catch (error) {
//       console.error("Error fetching users:", error);
//       toast.error("Failed to fetch users");
//     }
//   };
//  const fetchTeamCount = async () => {
//   try {
//     // Unga existing /teams backend API-a call panrom
//     const res = await api.get("/teams", {
//       withCredentials: true,
//     });

//     // Backend teams array-a return pannum, so array length dhaan Total Team Count!
//     if (Array.isArray(res.data)) {
//       setTeamCount(res.data.length);
//     } else if (res.data && res.data.teams && Array.isArray(res.data.teams)) {
//       setTeamCount(res.data.teams.length);
//     } else if (res.data && res.data.total_teams !== undefined) {
//       setTeamCount(res.data.total_teams);
//     }
//   } catch (err) {
//     console.error("Team Count Error:", err);
//   }
// };

//   const fetchDepartments = async () => {
//     try {
//       const response = await api.get("/departments/active");
//       setDepartments(response.data);
//     } catch (error) {
//       console.error("Department fetch error", error);
//     }
//   };

//   const fetchRoles = async () => {
//     try {
//       const response = await api.get("/all-roles", {
//         withCredentials: true,
//       });
//       console.log("Fetched roles for dropdown:", response.data);
//       setRoles(response.data);
//     } catch (error) {
//       console.error("Error fetching roles:", error);
//       toast.error("Failed to fetch roles");
//     }
//   };

//   // ✅ Refresh all data function
//   const refreshAllData = async () => {
//     if (isRefreshing) return;

//     setIsRefreshing(true);
//     try {
//       await Promise.all([
//         fetchUsers(),
//         fetchDepartments(),
//         fetchActiveUsers(),
//         fetchRoles(),
//         fetchTeamCount(),
//       ]);
//       toast.success("Data refreshed");
//     } finally {
//       setIsRefreshing(false);
//     }
//   };

//   // Filter users
//   const filteredUsers = usersData
//     .filter((u) => u.role !== "Admin")
//     .filter((u) => {
//       const search = searchTerm.toLowerCase();
//       return (
//         (u.full_name || "").toLowerCase().includes(search) ||
//         (u.department || "").toLowerCase().includes(search) ||
//         (u.email || "").toLowerCase().includes(search)
//       );
//     })
//     .filter((u) => roleFilter ? u.role === roleFilter : true)
//     .filter((u) => statusFilter ? (u.is_active ? "active" : "inactive") === statusFilter : true);

//   // Pagination logic
//   const totalFilteredItems = filteredUsers.length;
//   const totalPages = Math.ceil(totalFilteredItems / itemsPerPage);
//   const startIndex = (currentPage - 1) * itemsPerPage;
//   const endIndex = Math.min(startIndex + itemsPerPage, totalFilteredItems);
//   const currentUsers = filteredUsers.slice(startIndex, endIndex);

//   useEffect(() => {
//     setCurrentPage(1);
//   }, [searchTerm, roleFilter, statusFilter]);

//   // Get user initials for avatar
//   const getInitials = (name) => {
//     if (!name) return '?';
//     const parts = name.split(' ');
//     if (parts.length >= 2) {
//       return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
//     }
//     return name.substring(0, 2).toUpperCase();
//   };

//   const getAvatarColor = (userId) => {
//     const index = (userId || 0) % avatarColors.length;
//     return avatarColors[index];
//   };

//   const getUserImageUrl = (user) => {
//     if (!user) return null;

//     const imageValue = user.image || user.profile_picture || "";

//     if (!imageValue || imageValue === "null" || imageValue === "undefined" || imageValue === "") {
//       return null;
//     }

//     if (imageValue.startsWith('data:image')) {
//       return imageValue;
//     }

//     if (imageValue.includes('profilepic_uploads/')) {
//       const filename = imageValue.split('profilepic_uploads/').pop();
//       return `${API_BASE_URL}/profilepic_uploads/${filename}`;
//     }

//     if (imageValue.startsWith('profilepic_uploads/')) {
//       return `${API_BASE_URL}/${imageValue}`;
//     }

//     if (!imageValue.includes('/') && !imageValue.includes('\\')) {
//       return `${API_BASE_URL}/profilepic_uploads/${imageValue}`;
//     }

//     if (imageValue.startsWith('http://') || imageValue.startsWith('https://')) {
//       return imageValue;
//     }

//     return `${API_BASE_URL}/profilepic_uploads/${imageValue}`;
//   };

//   const handleChange = (e) => {
//     setFormData({ ...formData, [e.target.name]: e.target.value });
//   };

//   // ========================
//   // BULK IMPORT FUNCTIONS
//   // ========================

//   const downloadTemplate = () => {
//     const templateData = [

//     ];

//     const ws = XLSX.utils.json_to_sheet(templateData);
//     const wb = XLSX.utils.book_new();
//     XLSX.utils.book_append_sheet(wb, ws, 'Users');

//     ws['!cols'] = [
//       { wch: 20 },
//       { wch: 30 },
//       { wch: 20 },
//       { wch: 20 },
//       { wch: 15 }
//     ];

//     const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
//     const blob = new Blob([wbout], { type: 'application/octet-stream' });
//     const url = URL.createObjectURL(blob);
//     const link = document.createElement('a');
//     link.href = url;
//     link.download = 'user_import_template.xlsx';
//     document.body.appendChild(link);
//     link.click();
//     document.body.removeChild(link);
//     URL.revokeObjectURL(url);
//   };

//   const handleFileUpload = (e) => {
//     const file = e.target.files[0];
//     if (!file) return;

//     const validTypes = [
//       'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//       'application/vnd.ms-excel',
//       'text/csv'
//     ];

//     if (!validTypes.includes(file.type) && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls') && !file.name.endsWith('.csv')) {
//       toast.error('Please upload a valid Excel or CSV file');
//       return;
//     }

//     setImportFile(file);
//     setImportErrors([]);
//     setImportSuccessCount(0);
//     previewFile(file);
//   };

//   const previewFile = (file) => {
//     const reader = new FileReader();
//     reader.onload = (e) => {
//       try {
//         const data = new Uint8Array(e.target.result);
//         const workbook = XLSX.read(data, { type: 'array' });
//         const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
//         const jsonData = XLSX.utils.sheet_to_json(firstSheet);

//         const expectedHeaders = ['Full Name', 'Email', 'Department', 'Role', 'Level'];
//         const actualHeaders = Object.keys(jsonData[0] || {});
//         const missingHeaders = expectedHeaders.filter(h => !actualHeaders.includes(h));

//         if (missingHeaders.length > 0) {
//           toast.error(`Missing columns: ${missingHeaders.join(', ')}`);
//           setImportFile(null);
//           return;
//         }

//         setImportPreview(jsonData.slice(0, 10));
//       } catch (error) {
//         console.error('Error reading file:', error);
//         toast.error('Failed to read file');
//         setImportFile(null);
//       }
//     };
//     reader.readAsArrayBuffer(file);
//   };

//   // UPDATED: Import users with admin endpoint
//   const handleImportUsers = async () => {
//     if (!importFile) {
//       toast.error('Please select a file first');
//       return;
//     }

//     const reader = new FileReader();
//     reader.onload = async (e) => {
//       try {
//         setImporting(true);
//         const data = new Uint8Array(e.target.result);
//         const workbook = XLSX.read(data, { type: 'array' });
//         const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
//         const jsonData = XLSX.utils.sheet_to_json(firstSheet);

//         const errors = [];
//         let successCount = 0;

//         for (let i = 0; i < jsonData.length; i++) {
//           const row = jsonData[i];
//           const rowNum = i + 2;

//           if (!row['Full Name'] || !row['Email']) {
//             errors.push(`Row ${rowNum}: Full Name and Email are required`);
//             continue;
//           }

//           const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//           if (!emailRegex.test(row['Email'])) {
//             errors.push(`Row ${rowNum}: Invalid email format - ${row['Email']}`);
//             continue;
//           }

//           try {
//             const payload = {
//               full_name: row['Full Name'].trim(),
//               email: row['Email'].trim(),
//               department: row['Department']?.trim() || 'Engineering',
//               role: row['Role']?.trim() || 'Developer',
//               level: row['Level']?.trim() || 'Junior',
//               project: 'Support Hub',
//               contact: '',
//               image: ''
//             };

//             //  Updated endpoint
//             await api.post("/admin/users/create", payload, {
//               withCredentials: true
//             });
//             successCount++;
//           } catch (error) {
//             const errorMsg = error?.response?.data?.detail || error.message || 'Unknown error';
//             errors.push(`Row ${rowNum}: ${errorMsg}`);
//           }
//         }

//         setImportSuccessCount(successCount);
//         setImportErrors(errors);

//         if (errors.length === 0) {
//           toast.success(`Successfully imported ${successCount} users`);
//           setShowBulkImportModal(false);
//           setImportFile(null);
//           setImportPreview([]);
//           setImportErrors([]);
//           await fetchUsers();
//         } else {
//           toast.warning(`Imported ${successCount} users with ${errors.length} errors`);
//         }
//       } catch (error) {
//         console.error('Import error:', error);
//         toast.error('Failed to import users');
//       } finally {
//         setImporting(false);
//       }
//     };
//     reader.readAsArrayBuffer(importFile);
//   };

//   const clearImport = () => {
//     setImportFile(null);
//     setImportPreview([]);
//     setImportErrors([]);
//     setImportSuccessCount(0);
//     if (fileInputRef.current) {
//       fileInputRef.current.value = '';
//     }
//   };

//   // ========================
//   // END BULK IMPORT FUNCTIONS
//   // ========================

//   // UPDATED: Export users with admin endpoint
//   const handleExport = async () => {
//     if (!effectiveCanExport) {
//       toast.error("You do not have permission to export users");
//       return;
//     }

//     try {
//       const response = await api.get("/admin/users/export", {
//         responseType: "blob",
//         withCredentials: true,
//       });

//       const blob = new Blob([response.data], {
//         type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
//       });

//       const url = window.URL.createObjectURL(blob);

//       const link = document.createElement("a");
//       link.href = url;
//       link.download = "users_report.xlsx";

//       document.body.appendChild(link);
//       link.click();

//       document.body.removeChild(link);
//       window.URL.revokeObjectURL(url);

//       toast.success("Users exported successfully");
//     } catch (error) {
//       console.error(error);
//       toast.error("Export failed");
//     }
//   };

//   const validateForm = () => {
//     if (!formData.name.trim()) {
//       toast.error("Please enter a name");
//       return false;
//     }
//     if (tempEmails.length === 0 && !currentEmail.trim()) {
//       toast.error("Please enter at least one email");
//       return false;
//     }
//     return true;
//   };

//   const removeEmailField = (index) => {
//     const newEmails = [...tempEmails];
//     newEmails.splice(index, 1);
//     setTempEmails(newEmails);
//   };

//   const resetForm = () => {
//     setFormData({
//       name: "",
//       dept: "Engineering",
//       role: "Developer"
//     });
//     setTempEmails([]);
//     setCurrentEmail("");
//     setIsEdit(false);
//     setSelectedUserIndex(null);
//   };

//   // UPDATED: Fetch active users with admin endpoint
//   const fetchActiveUsers = async () => {
//     try {
//       const response = await api.get("/admin/users/count/active", {
//         withCredentials: true
//       });
//       setActiveUsersCount(response.data.active_users);
//     } catch (error) {
//       console.error("Active Users Error:", error);
//     }
//   };

//   //  UPDATED: Add user with admin endpoint
//   const handleAddUser = async () => {
//     if (!effectiveCanCreate) {
//       toast.error("You do not have create permission for User Management");
//       return;
//     }

//     if (!validateForm()) return;

//     const allEmails = [...tempEmails];
//     if (currentEmail.trim() !== "") {
//       allEmails.push(currentEmail.trim());
//     }

//     try {
//       const payload = {
//         full_name: formData.name,
//         email: allEmails[0],
//         department: formData.dept,
//         project: "Support Hub",
//         role: formData.role,
//         level: "Junior",
//         contact: "",
//         image: ""
//       };

//       //  Updated endpoint
//       await api.post("/admin/users/create", payload, {
//         withCredentials: true
//       });

//       await fetchUsers();
//       setSearchTerm("");
//       setShowModal(false);
//       resetForm();
//       toast.success("User Created Successfully");
//     } catch (error) {
//       console.error("Create user error:", error);
//       toast.error(error?.response?.data?.detail || "Failed to create user");
//     }
//   };

//   const handleEditClick = (user, index) => {
//     if (!effectiveCanEdit) {
//       toast.error('You do not have edit permission for User Management');
//       return;
//     }

//     if (user.role === 'Admin' || user.role === 'super_admin') {
//       toast.error('Cannot edit Admin users');
//       return;
//     }

//     setFormData({
//       name: user.full_name || "",
//       dept: user.department || "Engineering",
//       role: user.role || "Developer"
//     });
//     setTempEmails(user.email ? [user.email] : []);
//     setCurrentEmail("");
//     setSelectedUserIndex(index);
//     setIsEdit(true);
//     setShowModal(true);
//     setOpenMenu(null);
//   };

//   // UPDATED: Trigger Update User Modal
//   const handleUpdateUser = async () => {
//     if (!effectiveCanEdit) {
//       toast.error('You do not have edit permission for User Management');
//       return;
//     }

//     if (!validateForm()) return;

//     // Open the custom confirm modal instead of Swal
//     setShowSaveConfirmModal(true);
//   };

//   // The actual update execution
//   const confirmUpdateUser = async () => {
//     setShowSaveConfirmModal(false);
//     try {
//       const userId = usersData[selectedUserIndex].id;

//       const payload = {
//         full_name: formData.name,
//         email: tempEmails.length > 0 ? tempEmails[0] : currentEmail,
//         department: formData.dept,
//         role: formData.role,
//         image: ""
//       };

//       // Updated endpoint
//       await api.put(`/admin/users/${userId}`, payload, {
//         withCredentials: true
//       });

//       await fetchUsers();
//       setShowModal(false);
//       resetForm();
//       toast.success("User Updated Successfully");
//     } catch (error) {
//       console.error("Update user error:", error);
//       toast.error(error?.response?.data?.detail || "Update Failed");
//     }
//   };

//   // Delete User with Custom Modal
//   const handleDeleteUser = (user) => {
//     if (!effectiveCanDelete) {
//       toast.error('You do not have delete permission for User Management');
//       return;
//     }

//     if (user.role === 'Admin' || user.role === 'super_admin') {
//       toast.error('Cannot delete Admin users');
//       return;
//     }

//     setUserToDelete(user);
//     setShowDeleteModal(true);
//     setOpenMenu(null);
//   };

//   const confirmDeleteUser = async () => {
//     if (!userToDelete) return;
//     setDeleting(true);
//     try {
//       await api.delete(`/admin/users/${userToDelete.id}`, { withCredentials: true });
//       await fetchUsers();
//       setShowDeleteModal(false);
//       setUserToDelete(null);
//       toast.success("User deleted successfully.");
//     } catch (error) {
//       console.error("Delete error:", error);


//       setShowDeleteModal(false);
//       setUserToDelete(null);

//       toast.error(error?.response?.data?.detail || "Failed to delete user");
//     } finally {
//       setDeleting(false);
//     }
//   };

//   // UPDATED: Send credentials with admin endpoint
//   const handleSendCredentials = async (user) => {
//     if (!effectiveCanCreate) {
//       toast.error('You do not have create permission for User Management');
//       return;
//     }

//     try {
//       await api.post(`/admin/users/send-credentials/${user.id}`);
//       toast.success(`Credentials sent to ${user.email}`);
//     } catch (error) {
//       toast.error(error?.response?.data?.detail || "Failed to send credentials");
//     }
//   };

//   const getRoleStyle = (role) => {
//     if (role === 'Admin' || role === 'super_admin') {
//       return "bg-gradient-to-r from-red-500 to-orange-500 text-white";
//     }
//     switch (role) {
//       case "Developer":
//         return "bg-gradient-to-r from-blue-500 to-cyan-500 text-white";
//       case "Business User":
//         return "bg-gradient-to-r from-purple-500 to-pink-500 text-white";
//       case "Viewer":
//         return "bg-gray-500 text-white";
//       default:
//         return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300";
//     }
//   };

//   const getStatusStyle = (status) => {
//     return status === "active"
//       ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-300"
//       : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300";
//   };

//   const calculateDropdownPosition = (index) => {
//     const row = rowRefs.current[index];
//     if (!row) return;

//     const rowRect = row.getBoundingClientRect();
//     const windowHeight = window.innerHeight;
//     const spaceBelowWindow = windowHeight - rowRect.bottom;
//     const itemIndexOnPage = (index - startIndex);

//     if (spaceBelowWindow < 240 || itemIndexOnPage >= Math.max(1, currentUsers.length - 3)) {
//       setDropdownPosition('top');
//     } else {
//       setDropdownPosition('bottom');
//     }
//   };

//   const handleMenuToggle = (index, e) => {
//     e.stopPropagation();
//     if (openMenu === index) {
//       setOpenMenu(null);
//       return;
//     }
//     calculateDropdownPosition(index);
//     setOpenMenu(index);
//   };

//   const handleChangeLevel = async () => {
//     if (!effectiveCanEdit) {
//       toast.error('You do not have edit permission for User Management');
//       return;
//     }

//     if (!roleUser || !selectedLevel) {
//       toast.warning("Please select a role");
//       return;
//     }

//     try {
//       const response = await api.put(`/admin/users/${roleUser.id}`, {
//         role: selectedLevel,
//       }, {
//         withCredentials: true,
//       });

//       setShowRoleModal(false);
//       setRoleUser(null);
//       setSelectedLevel("");
//       await fetchUsers();

//       // Show custom success modal
//       setSuccessConfig({
//         title: "Role Changed Successfully",
//         text: response.data?.message || "User role has been updated."
//       });
//       setShowSuccessModal(true);

//       // Auto-hide success modal after 2 seconds
//       setTimeout(() => {
//         setShowSuccessModal(false);
//       }, 2000);

//     } catch (error) {
//       console.error("Role change error:", error);
//       toast.error(error?.response?.data?.detail || "Failed to change role");
//     }
//   };

//   // Pagination handlers
//   const goToPage = (page) => {
//     if (page >= 1 && page <= totalPages) {
//       setCurrentPage(page);
//     }
//   };

//   const goToPreviousPage = () => {
//     if (currentPage > 1) {
//       setCurrentPage(currentPage - 1);
//     }
//   };

//   const goToNextPage = () => {
//     if (currentPage < totalPages) {
//       setCurrentPage(currentPage + 1);
//     }
//   };

//   useEffect(() => {
//     const handleClickOutside = (event) => {
//       if (openMenu !== null) {
//         const dropdown = document.querySelector('.dropdown-menu');
//         const moreIcon = event.target.closest('.more-icon');
//         if (dropdown && !dropdown.contains(event.target) && !moreIcon) {
//           setOpenMenu(null);
//         }
//       }
//     };

//     document.addEventListener('mousedown', handleClickOutside);
//     return () => {
//       document.removeEventListener('mousedown', handleClickOutside);
//     };
//   }, [openMenu]);

//   useEffect(() => {
//     if (openMenu !== null) {
//       const handleUpdate = () => {
//         calculateDropdownPosition(openMenu);
//       };
//       window.addEventListener('scroll', handleUpdate);
//       window.addEventListener('resize', handleUpdate);
//       return () => {
//         window.removeEventListener('scroll', handleUpdate);
//         window.removeEventListener('resize', handleUpdate);
//       };
//     }
//   }, [openMenu]);

//   return (
//     <>
//       <style>{`
//         #user-management-root {
//           --um-blue: #2563eb;
//           --um-light-surface: #ffffff;
//           --um-dark-surface: #111827;
//           --um-light-border: #e5e7eb;
//           --um-dark-border: #374151;
//         }

//         #user-management-root * {
//           box-sizing: border-box;
//         }

//         #user-management-root .um-control,
//         #user-management-root select {
//           min-height: 40px;
//         }

//         #user-management-root select {
//           appearance: none;
//           -webkit-appearance: none;
//           background-repeat: no-repeat;
//           background-position: right 0.75rem center;
//           background-size: 1rem;
//           background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
//         }

//         #user-management-root .um-control:hover,
//         #user-management-root select:hover {
//           border-color: #93c5fd;
//         }

//         #user-management-root select option {
//           background: #ffffff;
//           color: #111827;
//           padding: 8px;
//         }

//         .dark #user-management-root select {
//           background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
//           color-scheme: dark;
//         }

//         .dark #user-management-root select option {
//           background: #172033;
//           color: #f9fafb;
//         }

//         #user-management-root .um-input::placeholder {
//           opacity: 0.75;
//         }
//           /* Remove inner focus border from search input */
// #user-management-root .um-input {
//   border: none !important;
//   outline: none !important;
//   box-shadow: none !important;
//   background: transparent !important;
// }

// #user-management-root .um-input:focus,
// #user-management-root .um-input:focus-visible,
// #user-management-root .um-input:active {
//   border: none !important;
//   outline: none !important;
//   box-shadow: none !important;
// }

//         #user-management-root .um-action-menu {
//           min-width: 190px;
//           padding: 6px;
//           border-radius: 12px;
//           border-color: #e5e7eb;
//           background: #ffffff;
//           box-shadow: 0 18px 45px rgba(15, 23, 42, 0.16);
//           overflow: hidden;
//         }

//         .dark #user-management-root .um-action-menu {
//           border-color: #374151;
//           background: #172033;
//           box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
//         }

//         #user-management-root .um-action-menu button {
//           min-height: 38px;
//           border-radius: 8px;
//           font-weight: 500;
//         }

//         #user-management-root .um-modal {
//           animation: umModalIn 180ms ease-out;
//         }

//         #user-management-root .um-modal input,
//         #user-management-root .um-modal select {
//           box-shadow: inset 0 1px 1px rgba(15, 23, 42, 0.025);
//         }

//         #user-management-root .um-table {
//           isolation: isolate;
//         }

//         #user-management-root button {
//           -webkit-tap-highlight-color: transparent;
//         }

//        #user-management-root button:focus-visible,
// #user-management-root select:focus-visible {
//   outline: 2px solid rgba(37, 99, 235, 0.35);
//   outline-offset: 2px;
// }
//         #user-management-root ::-webkit-scrollbar {
//           width: 8px;
//           height: 8px;
//         }

//         #user-management-root ::-webkit-scrollbar-track {
//           background: transparent;
//         }

//         #user-management-root ::-webkit-scrollbar-thumb {
//           background: #cbd5e1;
//           border-radius: 999px;
//         }

//         .dark #user-management-root ::-webkit-scrollbar-thumb {
//           background: #475569;
//         }

//         @keyframes umModalIn {
//           from { opacity: 0; transform: translateY(8px) scale(0.985); }
//           to { opacity: 1; transform: translateY(0) scale(1); }
//         }

//         @media (max-width: 640px) {
//           #user-management-root .um-action-menu {
//             min-width: 175px;
//           }
//         }

//         @media (prefers-reduced-motion: reduce) {
//           #user-management-root .um-modal {
//             animation: none;
//           }
//         }

//         /* ===== User Management visual system ===== */
//         #user-management-root {
//           padding: 0px;
//           color-scheme: light;
//         }

//         .dark #user-management-root {
//           color-scheme: dark;
//         }

//         #user-management-root .um-filterbar {
//           background-image: linear-gradient(to bottom, rgba(255,255,255,.98), rgba(248,250,252,.98));
//         }

//         .dark #user-management-root .um-filterbar {
//           background-image: linear-gradient(to bottom, rgba(17,24,39,.98), rgba(15,23,42,.98));
//         }

//         #user-management-root .um-table > div:first-child {
//           background-color: #f8fafc;
//           border-bottom-color: #e2e8f0;
//         }

//         .dark #user-management-root .um-table > div:first-child {
//           background-color: #172033;
//           border-bottom-color: #334155;
//         }

//         #user-management-root select {
//           min-width: 110px;
//           min-height: 40px;
//           padding-right: 38px;
//           color: #0f172a;
//           background-color: #f8fafc;
//           border-color: #cbd5e1;
//           color-scheme: light;
//           cursor: pointer;
//         }

//         .dark #user-management-root select {
//           color: #f8fafc;
//           background-color: #172033;
//           border-color: #475569;
//           color-scheme: dark;
//         }

//         #user-management-root select:hover {
//           border-color: #60a5fa;
//           background-color: #f1f5f9;
//         }

//         .dark #user-management-root select:hover {
//           border-color: #60a5fa;
//           background-color: #1e293b;
//         }

//         #user-management-root select:focus {
//           border-color: #3b82f6;
//           box-shadow: 0 0 0 3px rgba(59,130,246,.15);
//         }

//         #user-management-root select option,
//         #user-management-root select optgroup {
//           color: #0f172a;
//           background: #ffffff;
//         }

//         .dark #user-management-root select option,
//         .dark #user-management-root select optgroup {
//           color: #f8fafc;
//           background: #172033;
//         }

//         #user-management-root input:not([type="file"]) {
//           color: #0f172a;
//           caret-color: #2563eb;
//         }

//         .dark #user-management-root input:not([type="file"]) {
//           color: #f8fafc;
//           caret-color: #60a5fa;
//         }

//         /* Prevent Chrome autofill from forcing a white field in dark mode. */
//         #user-management-root input:-webkit-autofill,
//         #user-management-root input:-webkit-autofill:hover,
//         #user-management-root input:-webkit-autofill:focus,
//         #user-management-root textarea:-webkit-autofill,
//         #user-management-root textarea:-webkit-autofill:hover,
//         #user-management-root textarea:-webkit-autofill:focus,
//         #user-management-root select:-webkit-autofill {
//           -webkit-text-fill-color: #0f172a;
//           -webkit-box-shadow: 0 0 0 1000px #f8fafc inset;
//           box-shadow: 0 0 0 1000px #f8fafc inset;
//           transition: background-color 9999s ease-in-out 0s;
//         }

//         .dark #user-management-root input:-webkit-autofill,
//         .dark #user-management-root input:-webkit-autofill:hover,
//         .dark #user-management-root input:-webkit-autofill:focus,
//         .dark #user-management-root textarea:-webkit-autofill,
//         .dark #user-management-root textarea:-webkit-autofill:hover,
//         .dark #user-management-root textarea:-webkit-autofill:focus,
//         .dark #user-management-root select:-webkit-autofill {
//           -webkit-text-fill-color: #f8fafc;
//           -webkit-box-shadow: 0 0 0 1000px #172033 inset;
//           box-shadow: 0 0 0 1000px #172033 inset;
//           caret-color: #60a5fa;
//         }

//         #user-management-root .um-modal {
//           border-color: #e2e8f0;
//           background: #ffffff;
//           box-shadow: 0 24px 70px rgba(15,23,42,.22);
//         }

//         .dark #user-management-root .um-modal {
//           border-color: #334155;
//           background: #111827;
//           box-shadow: 0 24px 70px rgba(0,0,0,.55);
//         }

//         #user-management-root .um-modal input,
//         #user-management-root .um-modal select {
//           min-height: 42px;
//           border-radius: 10px;
//         }

//         #user-management-root .um-modal input:focus,
//         #user-management-root .um-modal select:focus {
//           border-color: #3b82f6;
//           box-shadow: 0 0 0 3px rgba(59,130,246,.14);
//         }

//         #user-management-root .dropdown-menu {
//           background: #ffffff !important;
//           border: 1px solid #e2e8f0 !important;
//           box-shadow: 0 18px 45px rgba(15,23,42,.18) !important;
//           border-radius: 12px !important;
//           padding: 6px !important;
//         }

//         .dark #user-management-root .dropdown-menu {
//           background: #172033 !important;
//           border-color: #334155 !important;
//           box-shadow: 0 18px 50px rgba(0,0,0,.48) !important;
//         }

//         #user-management-root .dropdown-menu button {
//           min-height: 38px;
//           border-radius: 8px;
//         }

//         #user-management-root .um-overlay {
//           isolation: isolate;
//         }

//         #user-management-root .um-overlay > .um-modal {
//           max-height: calc(100vh - 32px);
//         }

//         @media (max-width: 768px) {
//           #user-management-root {
//             padding: 0px;
//           }
//         }

//         @media (max-width: 640px) {
//           #user-management-root {
//             padding: 0px;
//           }
//         }

//       `}</style>
//       <motion.div
//         initial={{ opacity: 0, y: 10 }}
//         animate={{ opacity: 1, y: 0 }}
//         transition={{ duration: 0.4, ease: "easeOut" }}
//         className="min-h-screen w-full overflow-x-hidden space-y-6 px-2 sm:px-2 lg:px-2 xl:px-2 pb-8 pt-4 bg-[#F8FAFC] dark:bg-[#0F172A] transition-all duration-300"
//       >
//       {/* PAGE HEADER */}
//       <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
//         <div className="flex items-center gap-3">
//           <div className="p-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex-shrink-0">
//             <Users size={32} />
//           </div>
//           <div>
//             <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
//               User & Access Management
//             </h1>
//             <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
//               Manage users, roles, and secure system access
//             </p>
//           </div>
//         </div>

//         <div className="flex items-center gap-3 self-end sm:self-auto ml-auto flex-shrink-0">
//           {effectiveHasAnyWriteAccess && (
//             <button
//               onClick={handleExport}
//               className="flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-600/40 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-medium text-sm transition shadow-sm"
//             >
//               <Download size={17} />
//               <span>Export</span>
//             </button>
//           )}
//           {effectiveCanCreate && (
//             <button
//               onClick={() => setShowBulkImportModal(true)}
//               className="flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-600/40 text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-medium text-sm transition shadow-sm"
//             >
//               <FileUp size={17} />
//               <span>Bulk Import</span>
//             </button>
//           )}
//           {effectiveCanCreate && (
//             <button
//               onClick={() => {
//                 resetForm();
//                 setShowModal(true);
//               }}
//               className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm text-sm"
//             >
//               <Plus size={18} />
//               <span>Add User</span>
//             </button>
//           )}
//         </div>
//       </div>

//       {/* STATS */}
//       <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
//         <StatCard
//           title="Total Users"
//           value={filteredUsers.length}
//           icon={<Users />}
//           color="bg-gradient-to-r from-blue-500 to-cyan-500"
//         />
//         <StatCard
//           title="Active Users"
//           value={filteredUsers.filter(user => user.is_active).length}
//           icon={<Users />}
//           color="bg-gradient-to-r from-green-500 to-emerald-500"
//         />
//         <StatCard
//           title="Inactive Users"
//           value={filteredUsers.filter(user => !user.is_active).length}
//           icon={<UserX />}
//           color="bg-gradient-to-r from-red-500 to-pink-500"
//         />
//         <StatCard
//           title="Team Count"
//           value={teamCount}
//           icon={<Users />}
//           color="bg-gradient-to-r from-purple-500 to-pink-500"
//         />
//       </div>

//       {/* Search and Filters */}
//       <div className="um-filterbar bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl shadow-sm flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 border border-slate-200 dark:border-slate-700 transition-colors duration-200">
//         <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700/70 text-gray-900 dark:text-white px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flex-1 min-w-[200px] xl:max-w-[480px]">
//           <Search size={16} className="text-gray-400 flex-shrink-0" />

//           <input
//             type="search"
//             name="user-management-search"
//             autoComplete="off"
//             autoCorrect="off"
//             spellCheck={false}
//             placeholder="Search users by name, email, or department..."
//             className="um-input bg-transparent outline-none text-xs sm:text-sm w-full text-gray-900 dark:text-white placeholder-gray-400"
//             value={searchTerm}
//             onChange={(e) => setSearchTerm(e.target.value)}
//           />
//         </div>
//         <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
//           <select
//             className="
//   h-10
//   min-w-[110px]
//   px-3
//   pr-9
//   rounded-xl
//   border
//   border-slate-300
//   dark:border-slate-600
//   bg-white
//   dark:bg-[#1E293B]
//   text-sm
//   font-medium
//   text-slate-800
//   dark:text-white
//   outline-none
//   appearance-auto
//   cursor-pointer
//   transition-all
//   duration-200
//   hover:border-blue-400
//   dark:hover:border-blue-500
//   focus:border-blue-500
//   dark:focus:border-blue-400
//   focus:ring-2
//   focus:ring-blue-500/20
// "
//             onChange={(e) => setRoleFilter(e.target.value)}
//           >
//             <option value="">All Roles</option>
//             {roles.map((role) => (
//               <option key={role.id} value={role.role_name}>
//                 {role.role_name}
//               </option>
//             ))}
//           </select>
//           <select
//             className="
//   h-10
//   min-w-[110px]
//   px-3
//   pr-9
//   rounded-xl
//   border
//   border-slate-300
//   dark:border-slate-600
//   bg-white
//   dark:bg-[#1E293B]
//   text-sm
//   font-medium
//   text-slate-800
//   dark:text-white
//   outline-none
//   appearance-auto
//   cursor-pointer
//   transition-all
//   duration-200
//   hover:border-blue-400
//   dark:hover:border-blue-500
//   focus:border-blue-500
//   dark:focus:border-blue-400
//   focus:ring-2
//   focus:ring-blue-500/20
// "
//             onChange={(e) => setStatusFilter(e.target.value)}
//           >
//             <option value="">All Status</option>
//             <option value="active">Active</option>
//             <option value="inactive">Inactive</option>
//           </select>
//           <select
//             className="
//   h-10
//   min-w-[110px]
//   px-3
//   pr-9
//   rounded-xl
//   border
//   border-slate-300
//   dark:border-slate-600
//   bg-white
//   dark:bg-[#1E293B]
//   text-sm
//   font-medium
//   text-slate-800
//   dark:text-white
//   outline-none
//   appearance-auto
//   cursor-pointer
//   transition-all
//   duration-200
//   hover:border-blue-400
//   dark:hover:border-blue-500
//   focus:border-blue-500
//   dark:focus:border-blue-400
//   focus:ring-2
//   focus:ring-blue-500/20
// "
//             value={itemsPerPage}
//             onChange={(e) => {
//               setItemsPerPage(Number(e.target.value));
//               setCurrentPage(1);
//             }}
//           >
//             <option value={5}>5 / page</option>
//             <option value={10}>10 / page</option>
//             <option value={25}>25 / page</option>
//             <option value={50}>50 / page</option>
//           </select>

//           <button
//             onClick={refreshAllData}
//             disabled={isRefreshing}
//             className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200 font-medium text-xs sm:text-sm flex items-center gap-1.5 flex-shrink-0"
//             title={isRefreshing ? "Refreshing data..." : "Refresh data"}
//           >
//             <RefreshCw
//               size={15}
//               className={isRefreshing ? "animate-spin" : ""}
//             />
//             <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
//           </button>
//         </div>
//       </div>

//       {/* User Table */}
//       <div
//         ref={containerRef}
//         className="um-table bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-visible w-full transition-colors duration-200"
//       >
//         {/* Header */}
//         <div className={`grid ${showActionsColumn ? "grid-cols-[2.4fr_1.2fr_1.2fr_1fr_1.3fr_0.6fr]" : "grid-cols-[2.8fr_1.8fr_1.8fr_1.4fr_2fr]"} px-3 sm:px-5 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b dark:border-gray-700 bg-gray-50/50 dark:bg-[#1E293B] gap-2 sm:gap-3 items-center w-full rounded-t-2xl`}>
//           <p className="truncate">User</p>
//           <p className="truncate">Role</p>
//           <p className="truncate">Department</p>
//           <p className="truncate">Status</p>
//           <p className="truncate">Last Login</p>
//           {showActionsColumn && (
//             <p className="text-right pr-2 truncate">Actions</p>
//           )}
//         </div>

//         {currentUsers.length === 0 ? (
//           <div className="text-center py-12 text-gray-500 dark:text-gray-400">
//             <Users size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
//             <p className="text-lg font-medium">No users found</p>
//             <p className="text-sm mt-1">Try adjusting your filters or add a new user</p>
//           </div>
//         ) : (
//           currentUsers.map((user, i) => {
//             const imageUrl = getUserImageUrl(user);
//             const initials = getInitials(user.full_name);
//             const avatarColor = getAvatarColor(user.id);
//             const isAdmin = user.role === 'Admin' || user.role === 'super_admin';
//             const globalIndex = startIndex + i;

//             return (
//               <motion.div
//                 key={user.id || i}
//                 ref={el => rowRefs.current[globalIndex] = el}
//                 initial={{ opacity: 0, y: 10 }}
//                 animate={{ opacity: 1, y: 0 }}
//                 transition={{ delay: i * 0.03 }}
//                 className={`
//                   grid
//                   ${showActionsColumn
//                     ? "grid-cols-[2.4fr_1.2fr_1.2fr_1fr_1.3fr_0.6fr]"
//                     : "grid-cols-[2.8fr_1.8fr_1.8fr_1.4fr_2fr]"
//                   }
//                   items-center
//                   px-3 sm:px-5 py-3
//                   border-b dark:border-gray-700/80
//                   gap-2 sm:gap-3
//                   hover:bg-gray-50/80
//                   dark:hover:bg-[#1F2937]/70
//                   transition-colors
//                   relative
//                   w-full
//                   ${openMenu === globalIndex ? "z-10" : "z-0"}
//                   ${isAdmin ? "bg-red-50/20 dark:bg-red-900/10" : ""}
//                   last:border-b-0 last:rounded-b-2xl
//                 `}
//               >
//                 <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
//                   {imageUrl ? (
//                     <img
//                       src={imageUrl}
//                       className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-gray-200 dark:border-gray-600 flex-shrink-0"
//                       alt={user.full_name}
//                       onError={(e) => {
//                         console.error(`Failed to load image for ${user.full_name}: ${imageUrl}`);
//                         e.target.style.display = 'none';
//                         const parent = e.target.parentElement;
//                         const avatar = document.createElement('div');
//                         avatar.className = `w-9 h-9 sm:w-10 sm:h-10 rounded-full ${getAvatarColor(user.id)} flex items-center justify-center text-white font-semibold text-xs sm:text-sm border-2 border-gray-200 dark:border-gray-600 flex-shrink-0`;
//                         avatar.textContent = getInitials(user.full_name);
//                         parent.appendChild(avatar);
//                       }}
//                     />
//                   ) : (
//                     <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full ${avatarColor} flex items-center justify-center text-white font-semibold text-xs sm:text-sm border-2 border-gray-200 dark:border-gray-600 flex-shrink-0`}>
//                       {initials}
//                     </div>
//                   )}
//                   <div className="min-w-0">
//                     <p className="font-semibold text-xs sm:text-sm truncate text-gray-900 dark:text-white">
//                       {user.full_name}
//                       {isAdmin && (
//                         <span className="ml-1.5 text-[9px] sm:text-[10px] bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-1.5 py-0.5 rounded-full font-medium">
//                           Admin
//                         </span>
//                       )}
//                     </p>
//                     <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 truncate">
//                       {user.email}
//                     </p>
//                   </div>
//                 </div>

//                 <div className="min-w-0">
//                   <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold whitespace-nowrap ${getRoleStyle(user.role)}`}>
//                     {user.role}
//                   </span>
//                 </div>

//                 <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 font-medium truncate">{user.department}</p>

//                 <div className="min-w-0">
//                   <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium capitalize whitespace-nowrap ${getStatusStyle(user.is_active ? "active" : "inactive")}`}>
//                     {user.is_active ? "Active" : "Inactive"}
//                   </span>
//                 </div>

//                 <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 truncate">
//                   {user.last_login_at
//                     ? new Date(user.last_login_at).toLocaleString()
//                     : "Never Logged In"}
//                 </p>
//                 {showActionsColumn && (
//                   <div className="flex justify-end relative min-w-0">
//                     <MoreVertical
//                       size={18}
//                       className={`cursor-pointer ml-auto mr-2 sm:mr-4 more-icon ${isAdmin || !effectiveHasAnyWriteAccess ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed' : 'text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg'}`}
//                       onClick={(e) => {
//                         if (!isAdmin && effectiveHasAnyWriteAccess) {
//                           handleMenuToggle(globalIndex, e);
//                         }
//                       }}
//                     />

//                     <AnimatePresence>
//                       {openMenu === globalIndex && !isAdmin && (
//                         <motion.div
//                           initial={{
//                             opacity: 0,
//                             scale: 0.95,
//                             y: dropdownPosition === 'top' ? 10 : -10
//                           }}
//                           animate={{
//                             opacity: 1,
//                             scale: 1,
//                             y: 0
//                           }}
//                           exit={{
//                             opacity: 0,
//                             scale: 0.95,
//                             y: dropdownPosition === 'top' ? 10 : -10
//                           }}
//                           transition={{ duration: 0.15 }}
//                           className="
//                           dropdown-menu
//                           absolute
//                           right-2
//                           w-44
//                           bg-white
//                           dark:bg-[#1E293B]
//                           border
//                           dark:border-gray-700
//                           rounded-lg
//                           shadow-xl
//                           z-50
//                           py-1
//                           text-left
//                           "
//                           style={{
//                             [dropdownPosition === 'top' ? 'bottom' : 'top']: '100%',
//                             marginBottom: dropdownPosition === 'top' ? '8px' : '0',
//                             marginTop: dropdownPosition === 'bottom' ? '8px' : '0'
//                           }}
//                           onClick={(e) => e.stopPropagation()}
//                         >
//                           {effectiveCanEdit && (
//                             <button
//                               onClick={() => {
//                                 handleEditClick(user, globalIndex);
//                                 setOpenMenu(null);
//                               }}
//                               className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] w-full text-xs transition-colors text-black dark:text-white"
//                             >
//                               <Edit size={14} /> Edit user
//                             </button>
//                           )}

//                           {effectiveCanCreate && (
//                             <button
//                               onClick={() => {
//                                 handleSendCredentials(user);
//                                 setOpenMenu(null);
//                               }}
//                               className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
//                             >
//                               <Mail size={14} /> Send Email
//                             </button>
//                           )}

//                           {effectiveCanEdit && (
//                             <button
//                               onClick={() => {
//                                 setRoleUser(user);
//                                 setSelectedLevel(user.role || "");
//                                 setShowRoleModal(true);
//                                 setOpenMenu(null);
//                               }}
//                               className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
//                             >
//                               <UserCheck size={14} /> Change role
//                             </button>
//                           )}

//                           {(effectiveCanEdit || effectiveCanDelete) && (
//                             <button
//                               onClick={() => {
//                                 navigate("/role");
//                                 setOpenMenu(null);
//                               }}
//                               className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
//                             >
//                               <Shield size={14} /> Permissions
//                             </button>
//                           )}

//                           {effectiveCanDelete && <div className="border-t dark:border-gray-700"></div>}

//                           {effectiveCanDelete && (
//                             <button
//                               onClick={() => {
//                                 handleDeleteUser(user);
//                                 setOpenMenu(null);
//                               }}
//                               className="
//                               flex items-center gap-2.5
//                               w-full
//                               px-3 py-2
//                               text-red-500
//                               whitespace-nowrap
//                               hover:bg-red-50
//                               dark:hover:bg-red-900/20
//                               transition-colors
//                               text-xs
//                             "
//                             >
//                               <Trash2 size={14} />
//                               Remove user
//                             </button>
//                           )}
//                         </motion.div>
//                       )}
//                     </AnimatePresence>
//                   </div>
//                 )}
//               </motion.div>
//             );
//           })
//         )}
//       </div>

//       {/* Pagination */}
//       {totalPages > 1 && (
//         <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 rounded-xl shadow border dark:border-gray-700">
//           <div className="text-sm text-gray-600 dark:text-gray-400">
//             Showing <span className="font-semibold">{startIndex + 1}</span> to{' '}
//             <span className="font-semibold">{Math.min(endIndex, totalFilteredItems)}</span> of{' '}
//             <span className="font-semibold">{totalFilteredItems}</span> users
//           </div>

//           <div className="flex items-center gap-2">
//             <button
//               onClick={goToPreviousPage}
//               disabled={currentPage === 1}
//               className={`p-2 rounded-lg border dark:border-gray-600 transition ${currentPage === 1
//                 ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
//                 : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
//                 }`}
//             >
//               <ChevronLeft size={18} />
//             </button>

//             {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
//               let pageNumber;
//               if (totalPages <= 5) {
//                 pageNumber = i + 1;
//               } else if (currentPage <= 3) {
//                 pageNumber = i + 1;
//               } else if (currentPage >= totalPages - 2) {
//                 pageNumber = totalPages - 4 + i;
//               } else {
//                 pageNumber = currentPage - 2 + i;
//               }

//               return (
//                 <button
//                   key={pageNumber}
//                   onClick={() => goToPage(pageNumber)}
//                   className={`w-10 h-10 rounded-lg border dark:border-gray-600 transition ${currentPage === pageNumber
//                     ? 'bg-blue-600 text-white border-blue-600'
//                     : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
//                     }`}
//                 >
//                   {pageNumber}
//                 </button>
//               );
//             })}

//             <button
//               onClick={goToNextPage}
//               disabled={currentPage === totalPages}
//               className={`p-2 rounded-lg border dark:border-gray-600 transition ${currentPage === totalPages
//                 ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
//                 : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
//                 }`}
//             >
//               <ChevronRight size={18} />
//             </button>
//           </div>
//         </div>
//       )}

//       {/* Bulk Import Modal */}
//       {showBulkImportModal && (
//         <div className="um-overlay fixed inset-0 flex items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-[2px] z-50 p-4">
//           <div className="um-modal bg-white dark:bg-slate-900 dark:text-white p-6 rounded-2xl w-[700px] max-w-[95vw] max-h-[90vh] shadow-xl relative border dark:border-gray-700 overflow-y-auto hide-scrollbar">
//             <button
//               className="absolute top-4 right-4 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl"
//               onClick={() => {
//                 setShowBulkImportModal(false);
//                 clearImport();
//               }}
//             >
//               ✕
//             </button>

//             <h2 className="text-2xl font-semibold mb-1 text-black dark:text-white flex items-center gap-2">
//               <FileUp size={24} className="text-green-500" />
//               Bulk Import Users
//             </h2>
//             <p className="text-gray-500 dark:text-gray-400 mb-4">
//               Upload an Excel or CSV file to import multiple users at once.
//             </p>

//             <div className="space-y-4">
//               {/* Step 1: Download Template */}
//               <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-200 dark:border-blue-800">
//                 <h3 className="font-medium text-blue-700 dark:text-blue-300 mb-2 flex items-center gap-2">
//                   <FileSpreadsheet size={18} />
//                   Step 1: Download Template
//                 </h3>
//                 <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
//                   Download the template file with the correct column headers.
//                 </p>
//                 <button
//                   onClick={downloadTemplate}
//                   className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition"
//                 >
//                   <Download size={16} />
//                   Download Template
//                 </button>
//               </div>

//               {/* Step 2: Upload File */}
//               <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl border border-green-200 dark:border-green-800">
//                 <h3 className="font-medium text-green-700 dark:text-green-300 mb-2 flex items-center gap-2">
//                   <Upload size={18} />
//                   Step 2: Upload File
//                 </h3>
//                 <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
//                   Upload your completed Excel or CSV file.
//                 </p>
//                 <div className="flex items-center gap-3 flex-wrap">
//                   <input
//                     ref={fileInputRef}
//                     type="file"
//                     accept=".xlsx,.xls,.csv"
//                     onChange={handleFileUpload}
//                     className="hidden"
//                     id="file-upload"
//                   />
//                   <label
//                     htmlFor="file-upload"
//                     className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition cursor-pointer"
//                   >
//                     <Upload size={16} />
//                     Choose File
//                   </label>
//                   {importFile && (
//                     <span className="text-sm text-gray-600 dark:text-gray-300">
//                       {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
//                     </span>
//                   )}
//                 </div>
//               </div>

//               {/* Preview */}
//               {importPreview.length > 0 && (
//                 <div className="border dark:border-gray-700 rounded-xl overflow-hidden">
//                   <div className="bg-gray-50 dark:bg-[#1E293B] px-4 py-2 border-b dark:border-gray-700">
//                     <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
//                       Preview (showing first {Math.min(importPreview.length, 10)} rows)
//                     </span>
//                   </div>
//                   <div className="overflow-x-auto p-2">
//                     <table className="w-full text-sm">
//                       <thead>
//                         <tr className="bg-gray-100 dark:bg-[#1E293B]">
//                           {Object.keys(importPreview[0] || {}).map((key) => (
//                             <th key={key} className="px-3 py-2 text-left text-gray-600 dark:text-gray-400 font-medium">
//                               {key}
//                             </th>
//                           ))}
//                         </tr>
//                       </thead>
//                       <tbody>
//                         {importPreview.map((row, idx) => (
//                           <tr key={idx} className="border-b dark:border-gray-700">
//                             {Object.values(row).map((val, j) => (
//                               <td key={j} className="px-3 py-2 text-gray-700 dark:text-gray-300">
//                                 {String(val)}
//                               </td>
//                             ))}
//                           </tr>
//                         ))}
//                       </tbody>
//                     </table>
//                   </div>
//                 </div>
//               )}

//               {/* Errors */}
//               {importErrors.length > 0 && (
//                 <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl border border-red-200 dark:border-red-800 max-h-40 overflow-y-auto">
//                   <h4 className="font-medium text-red-700 dark:text-red-300 mb-2 flex items-center gap-2">
//                     <AlertCircle size={16} />
//                     Errors ({importErrors.length})
//                   </h4>
//                   <ul className="list-disc list-inside text-sm text-red-600 dark:text-red-400 space-y-1">
//                     {importErrors.map((error, idx) => (
//                       <li key={idx}>{error}</li>
//                     ))}
//                   </ul>
//                 </div>
//               )}

//               {/* Success Count */}
//               {importSuccessCount > 0 && (
//                 <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-200 dark:border-green-800">
//                   <p className="text-green-700 dark:text-green-300 flex items-center gap-2">
//                     <CheckCircle size={16} />
//                     Successfully imported {importSuccessCount} users
//                   </p>
//                 </div>
//               )}

//               {/* Actions */}
//               <div className="flex justify-end gap-3 pt-4 border-t dark:border-gray-700">
//                 <button
//                   onClick={() => {
//                     setShowBulkImportModal(false);
//                     clearImport();
//                   }}
//                   className="px-5 py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#374151] transition"
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   onClick={handleImportUsers}
//                   disabled={!importFile || importing}
//                   className="px-6 py-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-md hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
//                 >
//                   {importing ? (
//                     <>
//                       <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
//                       Importing...
//                     </>
//                   ) : (
//                     <>
//                       <Upload size={16} />
//                       Import Users
//                     </>
//                   )}
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       )}

//       {/* Modal - Add/Edit User */}
//       {showModal && (
//         <div className="um-overlay fixed inset-0 flex items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-[2px] z-50 p-4">
//           <div className="um-modal bg-white dark:bg-slate-900 dark:text-white p-5 sm:p-6 rounded-2xl w-[480px] max-w-[95vw] shadow-2xl relative border dark:border-gray-700 overflow-hidden">
//             <button
//               className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl transition-colors"
//               onClick={() => {
//                 setShowModal(false);
//                 resetForm();
//               }}
//             >
//               ✕
//             </button>

//             <h2 className="text-lg sm:text-xl font-bold mb-0.5 text-gray-900 dark:text-white">
//               {isEdit ? "Edit User" : "Add User"}
//             </h2>

//             <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
//               {isEdit ? "Update user details, department, and role permissions." : "Add a new user to the system."}
//             </p>

//             <div className="space-y-2.5">
//               {/* Name */}
//               <div>
//                 <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
//                   Full Name <span className="text-red-500">*</span>
//                 </label>
//                 <input
//                   name="name"
//                   value={formData.name}
//                   onChange={handleChange}
//                   placeholder="Enter full name"
//                   className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
//                   required
//                 />
//               </div>

//               {/* Email */}
//               <div>
//                 <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
//                   Email Address <span className="text-red-500">*</span>
//                 </label>
//                 <div className="w-full min-h-[42px] bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 px-3 py-1.5 rounded-xl flex flex-wrap gap-1.5 items-center">
//                   {tempEmails.map((email, index) => (
//                     <span
//                       key={index}
//                       className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1"
//                     >
//                       {email}
//                       <button
//                         onClick={() => removeEmailField(index)}
//                         className="text-blue-500 hover:text-red-500 font-bold"
//                       >
//                         ×
//                       </button>
//                     </span>
//                   ))}
//                   <input
//                     type="email"
//                     placeholder="Enter email and press Enter"
//                     value={currentEmail}
//                     onChange={(e) => setCurrentEmail(e.target.value)}
//                     className="flex-1 min-w-[120px] w-full bg-transparent border-0 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 shadow-none text-xs px-1 py-1 text-gray-900 dark:text-white placeholder-gray-400"
//                     onKeyDown={(e) => {
//                       if (e.key === "Enter" && currentEmail.trim() !== "") {
//                         e.preventDefault();
//                         setTempEmails([...tempEmails, currentEmail.trim()]);
//                         setCurrentEmail("");
//                       }
//                     }}
//                   />                </div>
//                 <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
//                   Press Enter to add multiple email addresses
//                 </p>
//               </div>

//               {/* Department */}
//               <div>
//                 <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
//                   Department
//                 </label>
//                 <select
//                   name="dept"
//                   value={formData.dept}
//                   onChange={handleChange}
//                   className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
//                 >
//                   <option value="">Select Department</option>
//                   {departments.map((dept) => (
//                     <option key={dept.id} value={dept.department_name}>
//                       {dept.department_name}
//                     </option>
//                   ))}
//                 </select>
//               </div>

//               {/* Role */}
//               <div>
//                 <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
//                   Role
//                 </label>
//                 <select
//                   name="role"
//                   value={formData.role}
//                   onChange={handleChange}
//                   className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
//                 >
//                   <option value="">Select Role</option>
//                   {roles
//                     .filter(r => r.role_name !== 'Admin' && r.role_name !== 'super_admin')
//                     .map((role) => (
//                       <option key={role.id} value={role.role_name}>
//                         {role.role_name}
//                       </option>
//                     ))}
//                 </select>
//               </div>
//             </div>

//             <div className="flex justify-end gap-2.5 mt-4 pt-3 border-t dark:border-gray-700">
//               <button
//                 onClick={() => {
//                   setShowModal(false);
//                   resetForm();
//                 }}
//                 className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#374151] text-xs font-semibold transition"
//               >
//                 Cancel
//               </button>
//               <button
//                 onClick={isEdit ? handleUpdateUser : handleAddUser}
//                 className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-md transition-all active:scale-95"
//               >
//                 {isEdit ? "Save Changes" : "Add User"}
//               </button>
//             </div>
//           </div>
//         </div>
//       )}

//       {/* Role Change Modal */}
//       <AnimatePresence>
//         {showRoleModal && (
//           <motion.div
//             initial={{ opacity: 0 }}
//             animate={{ opacity: 1 }}
//             exit={{ opacity: 0 }}
//             className="
//               fixed inset-0
//               bg-black/50
//               backdrop-blur-sm
//               flex items-center justify-center
//               z-[999999]
//             "
//             onClick={() => {
//               setShowRoleModal(false);
//               setRoleUser(null);
//               setSelectedLevel("");
//             }}
//           >
//             <motion.div
//               initial={{ opacity: 0, scale: 0.9, y: 20 }}
//               animate={{ opacity: 1, scale: 1, y: 0 }}
//               exit={{ opacity: 0, scale: 0.9, y: 20 }}
//               transition={{ duration: 0.2 }}
//               onClick={(e) => e.stopPropagation()}
//               className="
//                 relative
//                 w-[430px]
//                 bg-white
//                 dark:bg-[#0F172A]
//                 rounded-2xl
//                 shadow-2xl
//                 border
//                 dark:border-gray-700
//                 p-6
//               "
//             >
//               <button
//                 onClick={() => {
//                   setShowRoleModal(false);
//                   setRoleUser(null);
//                   setSelectedLevel("");
//                 }}
//                 className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl"
//               >
//                 ✕
//               </button>

//               <div className="flex items-center gap-3 mb-2">
//                 <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
//                   <UserCheck size={22} className="text-blue-600" />
//                 </div>
//                 <div>
//                   <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
//                     Change Role Level
//                   </h2>
//                   <p className="text-sm text-gray-500 dark:text-gray-400">
//                     Update user seniority level
//                   </p>
//                 </div>
//               </div>

//               <div className="mt-5 p-3 bg-gray-50 dark:bg-[#1E293B] rounded-xl flex items-center gap-3">
//                 <img
//                   src={getUserImageUrl(roleUser) || `https://i.pravatar.cc/40?img=${(roleUser?.id || 1) % 70}`}
//                   alt={roleUser?.full_name}
//                   className="w-10 h-10 rounded-full object-cover"
//                   onError={(e) => {
//                     e.target.src = `https://i.pravatar.cc/40?img=${(roleUser?.id || 1) % 70}`;
//                   }}
//                 />
//                 <div>
//                   <p className="font-medium text-gray-900 dark:text-white">
//                     {roleUser?.full_name}
//                   </p>
//                   <p className="text-xs text-gray-500 dark:text-gray-400">
//                     {roleUser?.email}
//                   </p>
//                 </div>
//               </div>

//               <div className="mt-5">
//                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
//                   Current Role
//                 </label>
//                 <div className="px-4 py-3 bg-gray-100 dark:bg-[#1E293B] rounded-xl text-sm text-gray-700 dark:text-gray-300">
//                   {roleUser?.role || "-"}
//                 </div>
//               </div>

//               <div className="mt-5">
//                 <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
//                   Select Level
//                 </label>
//                 <select
//                   value={selectedLevel}
//                   onChange={(e) => setSelectedLevel(e.target.value)}
//                   className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
//                 >
//                   <option value="">Select Role</option>
//                   {roles
//                     .filter(r => r.role_name !== 'Admin' && r.role_name !== 'super_admin')
//                     .map((role) => (
//                       <option key={role.id} value={role.role_name}>
//                         {role.role_name}
//                       </option>
//                     ))}
//                 </select>
//               </div>

//               <div className="flex justify-end gap-3 mt-6 pt-4 border-t dark:border-gray-700">
//                 <button
//                   onClick={() => {
//                     setShowRoleModal(false);
//                     setRoleUser(null);
//                     setSelectedLevel("");
//                   }}
//                   className="px-6 py-2.5 rounded-full border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937] font-medium text-sm transition"
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   onClick={handleChangeLevel}
//                   className="px-6 py-2.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition"
//                 >
//                   Save Changes
//                 </button>
//               </div>
//             </motion.div>
//           </motion.div>
//         )}
//       </AnimatePresence>

//       {/* DELETE CONFIRMATION MODAL - Matches Department Management Design */}
//       <AnimatePresence>
//         {showDeleteModal && userToDelete && (
//           <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
//             <motion.div
//               initial={{ opacity: 0, scale: 0.95, y: 10 }}
//               animate={{ opacity: 1, scale: 1, y: 0 }}
//               exit={{ opacity: 0, scale: 0.95, y: 10 }}
//               transition={{ duration: 0.2 }}
//               onClick={(e) => e.stopPropagation()}
//               className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
//             >
//               <button
//                 onClick={() => {
//                   if (!deleting) {
//                     setShowDeleteModal(false);
//                     setUserToDelete(null);
//                   }
//                 }}
//                 className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
//               >
//                 <X size={18} className="text-slate-500 dark:text-slate-400" />
//               </button>

//               <div className="text-center">
//                 <div className="w-14 h-14 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
//                   <Trash2 size={28} className="text-red-500 dark:text-red-400" />
//                 </div>
//                 <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
//                   Delete User
//                 </h3>
//                 <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
//                   Are you sure you want to delete <span className="font-semibold text-slate-900 dark:text-white">"{userToDelete.full_name}"</span>? This action cannot be undone.
//                 </p>

//                 <div className="flex gap-3 justify-center">
//                   <button
//                     onClick={() => {
//                       setShowDeleteModal(false);
//                       setUserToDelete(null);
//                     }}
//                     disabled={deleting}
//                     className="px-5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm disabled:opacity-50"
//                   >
//                     Cancel
//                   </button>
//                   <button
//                     onClick={confirmDeleteUser}
//                     disabled={deleting}
//                     className="px-5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium text-sm transition-colors shadow-lg shadow-red-200 dark:shadow-red-900/30 flex items-center gap-2 disabled:opacity-50"
//                   >
//                     {deleting ? (
//                       <>
//                         <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
//                         <span>Deleting...</span>
//                       </>
//                     ) : (
//                       "Delete"
//                     )}
//                   </button>
//                 </div>
//               </div>
//             </motion.div>
//           </div>
//         )}
//       </AnimatePresence>
//       {/* SAVE CONFIRMATION MODAL - Matches Department Management Design */}
//       <AnimatePresence>
//         {showSaveConfirmModal && (
//           <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
//             <motion.div
//               initial={{ opacity: 0, scale: 0.95, y: 10 }}
//               animate={{ opacity: 1, scale: 1, y: 0 }}
//               exit={{ opacity: 0, scale: 0.95, y: 10 }}
//               transition={{ duration: 0.2 }}
//               onClick={(e) => e.stopPropagation()}
//               className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
//             >
//               <button
//                 onClick={() => setShowSaveConfirmModal(false)}
//                 className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
//               >
//                 <X size={18} className="text-slate-500 dark:text-slate-400" />
//               </button>

//               <div className="text-center">
//                 <div className="w-14 h-14 mx-auto bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
//                   <span className="text-blue-500 dark:text-blue-400 text-3xl font-bold">?</span>
//                 </div>
//                 <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
//                   Save Changes?
//                 </h3>
//                 <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
//                   Do you want to update this user?
//                 </p>

//                 <div className="flex gap-3 justify-center">
//                   <button
//                     onClick={() => setShowSaveConfirmModal(false)}
//                     className="px-6 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm"
//                   >
//                     Cancel
//                   </button>
//                   <button
//                     onClick={confirmUpdateUser}
//                     className="px-6 py-2 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold text-sm transition-colors shadow-md hover:shadow-lg"
//                   >
//                     Save Changes
//                   </button>
//                 </div>
//               </div>
//             </motion.div>
//           </div>
//         )}
//       </AnimatePresence>

//       {/* SUCCESS MODAL - Matches Department Management Design */}
//       <AnimatePresence>
//         {showSuccessModal && (
//           <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
//             <motion.div
//               initial={{ opacity: 0, scale: 0.95, y: 10 }}
//               animate={{ opacity: 1, scale: 1, y: 0 }}
//               exit={{ opacity: 0, scale: 0.95, y: 10 }}
//               transition={{ duration: 0.2 }}
//               onClick={(e) => e.stopPropagation()}
//               className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
//             >
//               <div className="text-center">
//                 <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
//                   <CheckCircle size={32} className="text-green-500 dark:text-green-400" />
//                 </div>
//                 <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
//                   {successConfig.title}
//                 </h3>
//                 <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
//                   {successConfig.text}
//                 </p>
//               </div>
//             </motion.div>
//           </div>
//         )}
//       </AnimatePresence>
//     </motion.div>
//     </>
//   );
// }

// function StatCard({ title, value, icon, color }) {
//   return (
//     <motion.div
//       whileHover={{ y: -3, scale: 1.01 }}
//       transition={{ type: "spring", stiffness: 300 }}
//       className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all duration-200"
//     >
//       <div className="flex justify-between items-center gap-3">
//         <div className="min-w-0 flex-1">
//           <p className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 truncate tracking-wide">{title}</p>
//           <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1 tracking-tight truncate">{value}</h2>
//         </div>
//         <motion.div
//           whileHover={{ rotate: 8 }}
//           className={`${color} text-white p-2.5 sm:p-3 rounded-xl shadow-xs flex-shrink-0`}
//         >
//           {icon}
//         </motion.div>
//       </div>
//     </motion.div>
//   );
// }
















import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Edit,
  Trash2,
  Mail,
  UserCheck,
  Shield,
  Users,
  Activity,
  Plus,
  Search,
  MoreVertical,
  Download,
  User,
  Upload,
  FileSpreadsheet,
  X,
  CheckCircle,
  AlertCircle,
  FileUp,
  ChevronLeft,
  ChevronRight,
  RefreshCw
} from "lucide-react";
import api from "../../utils/axiosConfig";
import toast from "../../components/toast";
import Swal from "sweetalert2";
import { useNavigate } from "react-router-dom";
import * as XLSX from 'xlsx';
import { UserX } from "lucide-react";

export default function Usermanagement() {
  const [tempEmails, setTempEmails] = useState([]);
  const [currentEmail, setCurrentEmail] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [usersData, setUsersData] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [originalUserRole, setOriginalUserRole] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [dropdownPosition, setDropdownPosition] = useState('bottom');
  const [departments, setDepartments] = useState([]);
  const [activeUsersCount, setActiveUsersCount] = useState(0);

  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleUser, setRoleUser] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [teamCount, setTeamCount] = useState(0);

  // Delete User Modal States
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Custom Modals States
  const [showSaveConfirmModal, setShowSaveConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successConfig, setSuccessConfig] = useState({ title: "", text: "" });

  const [currentUserRole, setCurrentUserRole] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user"));
      return u?.role || "";
    } catch {
      return "";
    }
  });
  const isCurrentSuperAdmin = String(currentUserRole || '').trim().toLowerCase().replace(/[\s-_]+/g, '') === 'superadmin';

  const [formData, setFormData] = useState({
    name: "",
    dept: "",
    role: "Developer"
  });
  const [roles, setRoles] = useState([]);
  const navigate = useNavigate();

  // Pagination States
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalFilteredItems, setTotalFilteredItems] = useState(0);
  const [userCounts, setUserCounts] = useState({ active: 0, inactive: 0 });
  const [usersLoading, setUsersLoading] = useState(false);
  const usersRequestId = useRef(0);

  // Bulk Import States
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState([]);
  const [importSuccessCount, setImportSuccessCount] = useState(0);
  const fileInputRef = useRef(null);

  const rowRefs = useRef({});
  const containerRef = useRef(null);
  const [userPermissions, setUserPermissions] = useState({});

  const userPermission = userPermissions["User Management"] || {};
  const canView = Boolean(userPermission.can_view);
  const canCreate = Boolean(userPermission.can_create);
  const canEdit = Boolean(userPermission.can_edit);
  const canDelete = Boolean(userPermission.can_delete);
  const canExport = Boolean(userPermission.can_view);
  const hasAnyWriteAccess = canCreate || canEdit || canDelete;
  const permissionsReady = Object.keys(userPermissions).length > 0;

  // Default avatar colors for users without images
  const avatarColors = [
    'bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500',
    'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500',
    'bg-orange-500', 'bg-cyan-500', 'bg-rose-500', 'bg-violet-500'
  ];

  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

  useEffect(() => {
    const loadPermissions = async () => {
      try {
        const response = await api.get("/admin/auth/my-permissions", {
          withCredentials: true,
        });

        const permissionsMap = {};
        response.data.forEach((item) => {
          permissionsMap[item.module_name] = item;
        });

        setUserPermissions(permissionsMap);

        try {
          const meResponse = await api.get("/admin/auth/me", { withCredentials: true });
          if (meResponse.data?.role) {
            setCurrentUserRole(meResponse.data.role);
          }
        } catch {}
      } catch (error) {
        
        setUserPermissions({});
      }
    };

    loadPermissions();
    fetchDepartments();
    fetchActiveUsers();
    fetchRoles();
    fetchTeamCount();



    // ✅ Refresh roles when tab becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchRoles();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // ✅ Auto-refresh roles every 30 seconds
  useEffect(() => {
    const roleInterval = setInterval(() => {
      if (!document.hidden) {
        fetchRoles();
      }
    }, 30000);

    return () => clearInterval(roleInterval);
  }, []);

  const permissionsFallback = {
    can_view: false,
    can_create: false,
    can_edit: false,
    can_delete: false,
  };

  const effectivePermission = permissionsReady ? userPermission : permissionsFallback;
  const effectiveCanView = Boolean(effectivePermission.can_view);
  const effectiveCanCreate = Boolean(effectivePermission.can_create);
  const effectiveCanEdit = Boolean(effectivePermission.can_edit);
  const effectiveCanDelete = Boolean(effectivePermission.can_delete);
  const effectiveCanExport = Boolean(effectivePermission.can_view);
  const effectiveHasAnyWriteAccess = effectiveCanCreate || effectiveCanEdit || effectiveCanDelete;
  const showActionsColumn =
    effectiveCanCreate || effectiveCanEdit || effectiveCanDelete;

  // ✅ UPDATED: Fetch users from admin endpoint
  const getUserListParams = useCallback((skip, limit) => ({
    skip,
    limit,
    search: searchTerm || undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
    exclude_admin: false,
  }), [searchTerm, roleFilter, statusFilter]);

  const fetchUsers = useCallback(async () => {
    const requestId = ++usersRequestId.current;
    setUsersLoading(true);
    try {
      const response = await api.get("/admin/users/", {
        params: getUserListParams((currentPage - 1) * itemsPerPage, itemsPerPage),
        withCredentials: true,
      });
      if (requestId !== usersRequestId.current) return;
      const { users = [], total = 0, active = 0, inactive = 0 } = response.data;
      const lastPage = Math.max(1, Math.ceil(total / itemsPerPage));
      if (currentPage > lastPage) {
        setCurrentPage(lastPage);
        return;
      }
      setUsersData(users);
      setTotalFilteredItems(total);
      setUserCounts({ active, inactive });
    } catch (error) {
      if (requestId !== usersRequestId.current) return;
      setUsersData([]);
      setTotalFilteredItems(0);
      setUserCounts({ active: 0, inactive: 0 });
      
      toast.error("Failed to fetch users");
    } finally {
      if (requestId === usersRequestId.current) setUsersLoading(false);
    }
  }, [currentPage, itemsPerPage, getUserListParams]);

  useEffect(() => {
    fetchUsers();
    const interval = setInterval(() => {
      if (!document.hidden) fetchUsers();
    }, 30000);
    return () => {
      clearInterval(interval);
      usersRequestId.current++;
    };
  }, [fetchUsers]);

  const fetchTeamCount = async () => {
    try {
      // Unga existing /teams backend API-a call panrom
      const res = await api.get("/teams", {
        withCredentials: true,
      });

      // Backend teams array-a return pannum, so array length dhaan Total Team Count!
      if (Array.isArray(res.data)) {
        setTeamCount(res.data.length);
      } else if (res.data && res.data.teams && Array.isArray(res.data.teams)) {
        setTeamCount(res.data.teams.length);
      } else if (res.data && res.data.total_teams !== undefined) {
        setTeamCount(res.data.total_teams);
      }
    } catch (err) {
      
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await api.get("/departments/active");
      setDepartments(response.data);
    } catch (error) {
      
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await api.get("/all-roles", {
        withCredentials: true,
      });
      
      setRoles(response.data);
    } catch (error) {
      
      toast.error("Failed to fetch roles");
    }
  };

  // ✅ Refresh all data function
  const refreshAllData = async () => {
    if (isRefreshing) return;

    setIsRefreshing(true);
    try {
      await Promise.all([
        fetchUsers(),
        fetchDepartments(),
        fetchActiveUsers(),
        fetchRoles(),
        fetchTeamCount(),
      ]);
      toast.success("Data refreshed");
    } finally {
      setIsRefreshing(false);
    }
  };

  // The API filters before applying the offset, so every page is reachable.
  const totalPages = Math.ceil(totalFilteredItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + usersData.length, totalFilteredItems);
  const isSuperAdminRole = (role) => String(role || '').trim().toLowerCase().replace(/[\s-_]+/g, '') === 'superadmin';
  const currentUsers = usersLoading ? [] : usersData.filter(u => !isSuperAdminRole(u.role));

  // Get user initials for avatar
  const getInitials = (name) => {
    if (!name) return '?';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const getAvatarColor = (userId) => {
    const index = (userId || 0) % avatarColors.length;
    return avatarColors[index];
  };

  const getUserImageUrl = (user) => {
    if (!user) return null;

    const imageValue = user.image || user.profile_picture || "";

    if (!imageValue || imageValue === "null" || imageValue === "undefined" || imageValue === "") {
      return null;
    }

    if (imageValue.startsWith('data:image')) {
      return imageValue;
    }

    if (imageValue.includes('profilepic_uploads/')) {
      const filename = imageValue.split('profilepic_uploads/').pop();
      return `${API_BASE_URL}/profilepic_uploads/${filename}`;
    }

    if (imageValue.startsWith('profilepic_uploads/')) {
      return `${API_BASE_URL}/${imageValue}`;
    }

    if (!imageValue.includes('/') && !imageValue.includes('\\')) {
      return `${API_BASE_URL}/profilepic_uploads/${imageValue}`;
    }

    if (imageValue.startsWith('http://') || imageValue.startsWith('https://')) {
      return imageValue;
    }

    return `${API_BASE_URL}/profilepic_uploads/${imageValue}`;
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // ========================
  // BULK IMPORT FUNCTIONS
  // ========================

  const importHeaders = ['Full Name', 'Email', 'Department', 'Role', 'Level'];

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([importHeaders]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Users');

    ws['!cols'] = [
      { wch: 20 },
      { wch: 30 },
      { wch: 20 },
      { wch: 20 },
      { wch: 15 }
    ];

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'user_import_template.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];

    if (!validTypes.includes(file.type) && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls') && !file.name.endsWith('.csv')) {
      toast.error('Please upload a valid Excel or CSV file');
      return;
    }

    setImportFile(file);
    setImportErrors([]);
    setImportSuccessCount(0);
    previewFile(file);
  };

  // Read cells by column position so missing values cannot shift later columns.
  const readImportRows = (buffer) => {
    const workbook = XLSX.read(new Uint8Array(buffer), { type: 'array', raw: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const [headerRow = [], ...dataRows] = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
      raw: false,
    });
    const headers = headerRow.map(value => String(value ?? '').replace(/^\uFEFF/, '').trim());
    const missing = importHeaders.filter(header => !headers.includes(header));
    if (missing.length) throw new Error(`Missing columns: ${missing.join(', ')}`);
    if (importHeaders.some(header => headers.indexOf(header) !== headers.lastIndexOf(header))) {
      throw new Error('Duplicate import column headers');
    }
    const rows = dataRows
      .filter(cells => cells.some(value => String(value ?? '').trim() !== ''))
      .map(cells => Object.fromEntries(importHeaders.map(header => [
        header, String(cells[headers.indexOf(header)] ?? ''),
      ])));
    if (!rows.length) throw new Error('Please add at least one user below the template headers');
    return rows;
  };

  const previewFile = (file) => {
    setImportPreview([]);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const jsonData = readImportRows(e.target.result);

        setImportPreview(jsonData.slice(0, 10));
      } catch (error) {
        
        toast.error(error.message || 'Failed to read file');
        setImportFile(null);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // UPDATED: Import users with admin endpoint
  const handleImportUsers = async () => {
    if (importing) return;
    if (!importFile) {
      toast.error('Please select a file first');
      return;
    }

    setImporting(true);
    setImportErrors([]);
    setImportSuccessCount(0);
    const reader = new FileReader();
    reader.onerror = () => {
      setImporting(false);
      toast.error('Unable to read the import file. Please select it again.');
    };
    reader.onload = async (e) => {
      const errors = [];
      let successCount = 0;
      let preparationError = '';
      try {
        const jsonData = readImportRows(e.target.result);
        let departmentResponse;
        let roleResponse;
        try {
          [departmentResponse, roleResponse] = await Promise.all([
            api.get('/departments/active'),
            api.get('/all-roles', { withCredentials: true }),
          ]);
          if (!Array.isArray(departmentResponse.data) || !Array.isArray(roleResponse.data)) {
            throw new Error('Invalid lookup response');
          }
        } catch {
          throw new Error('Unable to validate departments and roles. Please try again.');
        }
        const normalize = value => String(value ?? '').trim().toLowerCase();
        const validDepartments = new Map(departmentResponse.data
          .filter(dept => typeof dept.department_name === 'string' && normalize(dept.department_name))
          .map(dept => [normalize(dept.department_name), dept.department_name]));
        const validRoles = new Map(roleResponse.data
          .filter(role => typeof role.role_name === 'string' && normalize(role.role_name) &&
            !['super_admin'].includes(normalize(role.role_name)))
          .map(role => [normalize(role.role_name), role.role_name]));
        if (!validRoles.has('admin')) {
          validRoles.set('admin', 'Admin');
        }

        for (let i = 0; i < jsonData.length; i++) {
          const row = jsonData[i];
          const rowNum = i + 2;
          try {
            const fullName = String(row['Full Name'] ?? '').trim();
            const email = String(row['Email'] ?? '').trim();
            if (!fullName || !email) throw new Error('Full Name and Email are required');
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              throw new Error(`Invalid email format - ${email}`);
            }
            const departmentInput = String(row['Department'] ?? '').trim() || 'Engineering';
            const roleInput = String(row['Role'] ?? '').trim() || 'Developer';
            const department = validDepartments.get(normalize(departmentInput));
            const role = validRoles.get(normalize(roleInput));
            const invalidFields = [];
            if (!department) invalidFields.push(`Invalid Department: ${departmentInput}`);
            if (!role) invalidFields.push(`Invalid Role: ${roleInput}`);
            if (invalidFields.length) throw new Error(invalidFields.join('; '));

            await api.post('/admin/users/create', {
              full_name: fullName,
              email,
              department,
              role,
              level: String(row['Level'] ?? '').trim() || 'Junior',
              project: 'Support Hub',
              contact: '',
              image: '',
            }, { withCredentials: true });
            successCount++;
          } catch (error) {
            const detail = error?.response?.data?.detail;
            const message = typeof detail === 'string' ? detail : error.message || 'Unable to create user';
            errors.push(`Row ${rowNum}: ${message}`);
          }
        }
      } catch (error) {
        preparationError = error.message || 'Unable to prepare the import file';
      }

      // Report completed results outside the import error handler. A notification
      // problem must never turn a successful row into "Failed to import users".
      setImportSuccessCount(successCount);
      setImportErrors(errors);
      try {
        if (preparationError) {
          toast.error(preparationError);
          return;
        }
        if (successCount > 0) await fetchUsers();
        if (errors.length > 0) {
          const message = `Imported ${successCount} users with ${errors.length} errors`;
          if (successCount > 0) {
            const showWarning = typeof toast.warning === 'function' ? toast.warning : toast.info;
            showWarning(message);
          } else {
            toast.error(message);
          }
        } else {
          toast.success(`Successfully imported ${successCount} users`);
          setShowBulkImportModal(false);
          setImportFile(null);
          setImportPreview([]);
        }
      } finally {
        setImporting(false);
      }
    };
    reader.readAsArrayBuffer(importFile);
  };

  const clearImport = () => {
    setImportFile(null);
    setImportPreview([]);
    setImportErrors([]);
    setImportSuccessCount(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // ========================
  // END BULK IMPORT FUNCTIONS
  // ========================

  // Use the same local-time text in the table and the Excel report.
  const formatLastLogin = (lastLogin) => lastLogin
    ? new Date(lastLogin).toLocaleString()
    : "Never Logged In";

  // Export all matching rows before pagination, using the table's values.
  const handleExport = async () => {
    if (!effectiveCanExport) {
      toast.error("You do not have permission to export users");
      return;
    }

    try {
      // Export every matching server page, not just the currently displayed page.
      const exportUsers = [];
      let skip = 0;
      let total = 0;
      do {
        const response = await api.get("/admin/users/", {
          params: getUserListParams(skip, 100),
          withCredentials: true,
        });
        const batch = response.data.users || [];
        total = response.data.total;
        if (!batch.length && skip < total) throw new Error("Incomplete export response");
        exportUsers.push(...batch);
        skip += batch.length;
      } while (skip < total);
      const rows = exportUsers.map((user) => ({
        "Full Name": user.full_name ?? "",
        "Email": user.email ?? "",
        "Role": user.role ?? "",
        "Department": user.department ?? "",
        "Status": user.is_active ? "Active" : "Inactive",
        "Last Login": formatLastLogin(user.last_login_at),
      }));
      const worksheet = XLSX.utils.json_to_sheet(rows, {
        header: ["Full Name", "Email", "Role", "Department", "Status", "Last Login"],
      });
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Users");
      XLSX.writeFile(workbook, "users_report.xlsx");

      toast.success("Users exported successfully");
    } catch (error) {
      
      toast.error("Export failed");
    }
  };

  const validateEmailFormat = (email) => {
    if (!email || typeof email !== "string") return false;
    const trimmed = email.trim();
    if (trimmed.length > 254 || trimmed.includes("..")) return false;
    const pattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9]+([.-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/;
    return pattern.test(trimmed);
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a name");
      return false;
    }
    if (tempEmails.length === 0 && !currentEmail.trim()) {
      toast.error("Please enter at least one email");
      return false;
    }
    for (const email of tempEmails) {
      if (!validateEmailFormat(email)) {
        toast.error("Invalid email format");
        return false;
      }
    }
    if (currentEmail.trim() && !validateEmailFormat(currentEmail.trim())) {
      toast.error("Invalid email format");
      return false;
    }
    return true;
  };

  const removeEmailField = (index) => {
    const newEmails = [...tempEmails];
    newEmails.splice(index, 1);
    setTempEmails(newEmails);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      dept: "",
      role: "Developer"
    });
    setTempEmails([]);
    setCurrentEmail("");
    setIsEdit(false);
    setSelectedUserId(null);
    setOriginalUserRole(null);
  };

  // UPDATED: Fetch active users with admin endpoint
  const fetchActiveUsers = async () => {
    try {
      const response = await api.get("/admin/users/count/active", {
        withCredentials: true
      });
      setActiveUsersCount(response.data.active_users);
    } catch (error) {
      
    }
  };

  //  UPDATED: Add user with admin endpoint (Multi-User support for TC_UM_026)
  const handleAddUser = async () => {
    if (!effectiveCanCreate) {
      toast.error("You do not have create permission for User Management");
      return;
    }

    if (!validateForm()) return;

    const allEmails = [...tempEmails];
    if (currentEmail.trim() !== "") {
      allEmails.push(currentEmail.trim());
    }

    const succeededEmails = [];
    const failedEmails = [];

    for (const email of allEmails) {
      try {
        const payload = {
          full_name: formData.name,
          email: email,
          department: formData.dept,
          project: "Support Hub",
          role: formData.role,
          level: "Junior",
          contact: "",
          image: ""
        };

        await api.post("/admin/users/create", payload, {
          withCredentials: true
        });
        succeededEmails.push(email);
      } catch (error) {
        
        const detail = error?.response?.data?.detail || "Failed to create user";
        failedEmails.push({ email, detail });
      }
    }

    if (succeededEmails.length > 0) {
      await fetchUsers();
    }

    if (failedEmails.length === 0) {
      setSearchTerm("");
      setShowModal(false);
      resetForm();
      if (allEmails.length === 1) {
        toast.success("User Created Successfully");
      } else {
        toast.success(`Successfully created ${succeededEmails.length} users`);
      }
    } else {
      failedEmails.forEach(({ email, detail }) => {
        if (allEmails.length === 1) {
          toast.error(detail);
        } else {
          toast.error(`${email}: ${detail}`);
        }
      });

      if (succeededEmails.length > 0) {
        toast.success(`Successfully created ${succeededEmails.length} user(s)`);
        setTempEmails(failedEmails.map((f) => f.email));
        setCurrentEmail("");
      }
    }
  };

  const handleEditClick = (user) => {
    if (!effectiveCanEdit) {
      toast.error('You do not have edit permission for User Management');
      return;
    }

    const roleLower = String(user.role || '').trim().toLowerCase();
    if (roleLower === 'admin' || roleLower === 'super_admin') {
      toast.error('Cannot edit Admin users');
      return;
    }

    setFormData({
      name: user.full_name || "",
      dept: user.department || "",
      role: user.role || "Developer"
    });
    setTempEmails([]);
    setCurrentEmail(user.email || "");
    setSelectedUserId(user.id);
    setOriginalUserRole(user.role || "Developer");
    setIsEdit(true);
    setShowModal(true);
    setOpenMenu(null);
  };

  // UPDATED: Trigger Update User Modal
  const handleUpdateUser = async () => {
    if (!effectiveCanEdit) {
      toast.error('You do not have edit permission for User Management');
      return;
    }

    if (!validateForm()) return;

    // Open the custom confirm modal instead of Swal
    setShowSaveConfirmModal(true);
  };

  // The actual update execution
  const confirmUpdateUser = async () => {
    setShowSaveConfirmModal(false);
    if (selectedUserId == null) {
      toast.error("Please select a user to update");
      return;
    }

    try {
      const payload = {
        full_name: formData.name.trim(),
        email: currentEmail.trim() || tempEmails[0],
        department: formData.dept,
        ...(formData.role !== originalUserRole ? { role: formData.role } : {})
      };

      // Updated endpoint
      await api.put(`/admin/users/${selectedUserId}`, payload, {
        withCredentials: true
      });

      await fetchUsers();
      setShowModal(false);
      resetForm();
      setSuccessConfig({ title: "Success", text: "User Updated Successfully" });
      setShowSuccessModal(true);
      setTimeout(() => setShowSuccessModal(false), 2000);
    } catch (error) {
      
      toast.error(error?.response?.data?.detail || "Update Failed");
    }
  };

  // Delete User with Custom Modal
  const handleDeleteUser = (user) => {
    if (!effectiveCanDelete) {
      toast.error('You do not have delete permission for User Management');
      return;
    }

    const roleLower = String(user.role || '').trim().toLowerCase();
    if (roleLower === 'admin' || roleLower === 'super_admin') {
      toast.error('Cannot delete Admin users');
      return;
    }

    setUserToDelete(user);
    setShowDeleteModal(true);
    setOpenMenu(null);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/users/${userToDelete.id}`, { withCredentials: true });
      await fetchUsers();
      setShowDeleteModal(false);
      setUserToDelete(null);
      toast.success("User deleted successfully.");
    } catch (error) {
      


      setShowDeleteModal(false);
      setUserToDelete(null);

      toast.error(error?.response?.data?.detail || "Failed to delete user");
    } finally {
      setDeleting(false);
    }
  };

  // UPDATED: Send credentials with admin endpoint
  const handleSendCredentials = async (user) => {
    if (!effectiveCanCreate) {
      toast.error('You do not have create permission for User Management');
      return;
    }

    try {
      await api.post(`/admin/users/send-credentials/${user.id}`);
      toast.success(`Credentials sent to ${user.email}`);
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Failed to send credentials");
    }
  };

  const getRoleStyle = (role) => {
    const normalizedRole = String(role || '').trim().toLowerCase();
    if (normalizedRole === 'admin' || normalizedRole === 'super_admin') {
      return "bg-gradient-to-r from-red-500 to-orange-500 text-white";
    }
    switch (role) {
      case "Developer":
        return "bg-gradient-to-r from-blue-500 to-cyan-500 text-white";
      case "Business User":
        return "bg-gradient-to-r from-purple-500 to-pink-500 text-white";
      case "Viewer":
        return "bg-gray-500 text-white";
      default:
        return "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300";
    }
  };

  const getStatusStyle = (status) => {
    return status === "active"
      ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-300"
      : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300";
  };

  const calculateDropdownPosition = (index) => {
    const row = rowRefs.current[index];
    if (!row) return;

    const rowRect = row.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    const spaceBelowWindow = windowHeight - rowRect.bottom;
    const itemIndexOnPage = (index - startIndex);

    if (spaceBelowWindow < 240 || itemIndexOnPage >= Math.max(1, currentUsers.length - 3)) {
      setDropdownPosition('top');
    } else {
      setDropdownPosition('bottom');
    }
  };

  const handleMenuToggle = (index, e) => {
    e.stopPropagation();
    if (openMenu === index) {
      setOpenMenu(null);
      return;
    }
    calculateDropdownPosition(index);
    setOpenMenu(index);
  };

  const handleChangeLevel = async () => {
    if (!effectiveCanEdit) {
      toast.error('You do not have edit permission for User Management');
      return;
    }

    if (!isCurrentSuperAdmin) {
      toast.error('Only Super Admin can change user roles');
      return;
    }

    if (!roleUser || !selectedLevel) {
      toast.error("Please select a role");
      return;
    }

    try {
      const response = await api.put(`/admin/users/${roleUser.id}`, {
        role: selectedLevel,
      }, {
        withCredentials: true,
      });

      setShowRoleModal(false);
      setRoleUser(null);
      setSelectedLevel("");
      await fetchUsers();

      setSuccessConfig({ title: "Role Changed Successfully", text: response.data?.message || "User role has been updated." });
      setShowSuccessModal(true);
      setTimeout(() => setShowSuccessModal(false), 2000);
    } catch (error) {
      
      toast.error(error?.response?.data?.detail || "Failed to change role");
    }
  };

  // Pagination handlers
  const goToPage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openMenu !== null) {
        const dropdown = document.querySelector('.dropdown-menu');
        const moreIcon = event.target.closest('.more-icon');
        if (dropdown && !dropdown.contains(event.target) && !moreIcon) {
          setOpenMenu(null);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openMenu]);

  useEffect(() => {
    if (openMenu !== null) {
      const handleUpdate = () => {
        calculateDropdownPosition(openMenu);
      };
      window.addEventListener('scroll', handleUpdate);
      window.addEventListener('resize', handleUpdate);
      return () => {
        window.removeEventListener('scroll', handleUpdate);
        window.removeEventListener('resize', handleUpdate);
      };
    }
  }, [openMenu]);

  return (
    <motion.div
      id="user-management-root" className="um-shell space-y-5 bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 min-h-screen transition-colors duration-300"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >

      <style>{`
        #user-management-root {
          --um-blue: #2563eb;
          --um-light-surface: #ffffff;
          --um-dark-surface: #111827;
          --um-light-border: #e5e7eb;
          --um-dark-border: #374151;
        }

        #user-management-root * {
          box-sizing: border-box;
        }

        #user-management-root .um-control,
        #user-management-root select {
          min-height: 40px;
        }

        #user-management-root select {
          appearance: none;
          -webkit-appearance: none;
          background-repeat: no-repeat;
          background-position: right 0.75rem center;
          background-size: 1rem;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
        }

        #user-management-root .um-control:hover,
        #user-management-root select:hover {
          border-color: #93c5fd;
        }

        #user-management-root select option {
          background: #ffffff;
          color: #111827;
          padding: 8px;
        }

        .dark #user-management-root select {
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
          color-scheme: dark;
        }

        .dark #user-management-root select option {
          background: #172033;
          color: #f9fafb;
        }

        #user-management-root .um-input::placeholder {
          opacity: 0.75;
        }
          /* Remove inner focus border from search input */
#user-management-root .um-input {
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  background: transparent !important;
}

#user-management-root .um-input:focus,
#user-management-root .um-input:focus-visible,
#user-management-root .um-input:active {
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

        #user-management-root .um-action-menu {
          min-width: 190px;
          padding: 6px;
          border-radius: 12px;
          border-color: #e5e7eb;
          background: #ffffff;
          box-shadow: 0 18px 45px rgba(15, 23, 42, 0.16);
          overflow: hidden;
        }

        .dark #user-management-root .um-action-menu {
          border-color: #374151;
          background: #172033;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
        }

        #user-management-root .um-action-menu button {
          min-height: 38px;
          border-radius: 8px;
          font-weight: 500;
        }

        #user-management-root .um-modal {
          animation: umModalIn 180ms ease-out;
        }

        #user-management-root .um-modal input,
        #user-management-root .um-modal select {
          box-shadow: inset 0 1px 1px rgba(15, 23, 42, 0.025);
        }

        #user-management-root .um-table {
          isolation: isolate;
        }

        #user-management-root button {
          -webkit-tap-highlight-color: transparent;
        }

       #user-management-root button:focus-visible,
#user-management-root select:focus-visible {
  outline: 2px solid rgba(37, 99, 235, 0.35);
  outline-offset: 2px;
}
        #user-management-root ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        #user-management-root ::-webkit-scrollbar-track {
          background: transparent;
        }

        #user-management-root ::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 999px;
        }

        .dark #user-management-root ::-webkit-scrollbar-thumb {
          background: #475569;
        }

        @keyframes umModalIn {
          from { opacity: 0; transform: translateY(8px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 640px) {
          #user-management-root .um-action-menu {
            min-width: 175px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          #user-management-root .um-modal {
            animation: none;
          }
        }

        /* ===== User Management visual system ===== */
        #user-management-root {
          padding: 0px;
          min-width: 0;
          width: 100%;
          color-scheme: light;
        }

        .dark #user-management-root {
          color-scheme: dark;
        }

        #user-management-root .um-filterbar {
          background-image: linear-gradient(to bottom, rgba(255,255,255,.98), rgba(248,250,252,.98));
        }

        .dark #user-management-root .um-filterbar {
          background-image: linear-gradient(to bottom, rgba(17,24,39,.98), rgba(15,23,42,.98));
        }

        #user-management-root .um-table > div:first-child {
          background-color: #f8fafc;
          border-bottom-color: #e2e8f0;
        }

        .dark #user-management-root .um-table > div:first-child {
          background-color: #172033;
          border-bottom-color: #334155;
        }

        #user-management-root select {
          min-width: 110px;
          min-height: 40px;
          padding-right: 38px;
          color: #0f172a;
          background-color: #f8fafc;
          border-color: #cbd5e1;
          color-scheme: light;
          cursor: pointer;
        }

        .dark #user-management-root select {
          color: #f8fafc;
          background-color: #172033;
          border-color: #475569;
          color-scheme: dark;
        }

        #user-management-root select:hover {
          border-color: #60a5fa;
          background-color: #f1f5f9;
        }

        .dark #user-management-root select:hover {
          border-color: #60a5fa;
          background-color: #1e293b;
        }

        #user-management-root select:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59,130,246,.15);
        }

        #user-management-root select option,
        #user-management-root select optgroup {
          color: #0f172a;
          background: #ffffff;
        }

        .dark #user-management-root select option,
        .dark #user-management-root select optgroup {
          color: #f8fafc;
          background: #172033;
        }

        #user-management-root input:not([type="file"]) {
          color: #0f172a;
          caret-color: #2563eb;
        }

        .dark #user-management-root input:not([type="file"]) {
          color: #f8fafc;
          caret-color: #60a5fa;
        }

        /* Prevent Chrome autofill from forcing a white field in dark mode. */
        #user-management-root input:-webkit-autofill,
        #user-management-root input:-webkit-autofill:hover,
        #user-management-root input:-webkit-autofill:focus,
        #user-management-root textarea:-webkit-autofill,
        #user-management-root textarea:-webkit-autofill:hover,
        #user-management-root textarea:-webkit-autofill:focus,
        #user-management-root select:-webkit-autofill {
          -webkit-text-fill-color: #0f172a;
          -webkit-box-shadow: 0 0 0 1000px #f8fafc inset;
          box-shadow: 0 0 0 1000px #f8fafc inset;
          transition: background-color 9999s ease-in-out 0s;
        }

        .dark #user-management-root input:-webkit-autofill,
        .dark #user-management-root input:-webkit-autofill:hover,
        .dark #user-management-root input:-webkit-autofill:focus,
        .dark #user-management-root textarea:-webkit-autofill,
        .dark #user-management-root textarea:-webkit-autofill:hover,
        .dark #user-management-root textarea:-webkit-autofill:focus,
        .dark #user-management-root select:-webkit-autofill {
          -webkit-text-fill-color: #f8fafc;
          -webkit-box-shadow: 0 0 0 1000px #172033 inset;
          box-shadow: 0 0 0 1000px #172033 inset;
          caret-color: #60a5fa;
        }

        #user-management-root .um-modal {
          border-color: #e2e8f0;
          background: #ffffff;
          box-shadow: 0 24px 70px rgba(15,23,42,.22);
        }

        .dark #user-management-root .um-modal {
          border-color: #334155;
          background: #111827;
          box-shadow: 0 24px 70px rgba(0,0,0,.55);
        }

        #user-management-root .um-modal input,
        #user-management-root .um-modal select {
          min-height: 42px;
          border-radius: 10px;
        }

        #user-management-root .um-modal input:focus,
        #user-management-root .um-modal select:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 3px rgba(59,130,246,.14);
        }

        #user-management-root .dropdown-menu {
          background: #ffffff !important;
          border: 1px solid #e2e8f0 !important;
          box-shadow: 0 18px 45px rgba(15,23,42,.18) !important;
          border-radius: 12px !important;
          padding: 6px !important;
        }

        .dark #user-management-root .dropdown-menu {
          background: #172033 !important;
          border-color: #334155 !important;
          box-shadow: 0 18px 50px rgba(0,0,0,.48) !important;
        }

        #user-management-root .dropdown-menu button {
          min-height: 38px;
          border-radius: 8px;
        }

        #user-management-root .um-overlay {
          isolation: isolate;
        }

        #user-management-root .um-overlay > .um-modal {
          max-height: calc(100vh - 32px);
        }

        @media (max-width: 768px) {
          #user-management-root {
            padding: 0px;
          }
        }

        @media (max-width: 767px) {
          #user-management-root .um-table-header {
            display: none;
          }

          #user-management-root .um-user-row {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            padding: 16px;
          }

          #user-management-root .um-user-row .truncate {
            white-space: normal;
            overflow: visible;
            overflow-wrap: anywhere;
          }

          #user-management-root .um-user-row > :nth-child(n+2):nth-child(-n+5) {
            display: grid;
            grid-template-columns: 88px minmax(0, 1fr);
            align-items: start;
            gap: 8px;
            font-size: 13px;
          }

          #user-management-root .um-user-row > :nth-child(n+2):nth-child(-n+5)::before {
            font-weight: 600;
          }

          #user-management-root .um-user-row > :nth-child(2)::before { content: 'Role'; }
          #user-management-root .um-user-row > :nth-child(3)::before { content: 'Department'; }
          #user-management-root .um-user-row > :nth-child(4)::before { content: 'Status'; }
          #user-management-root .um-user-row > :nth-child(5)::before { content: 'Last Login'; }

          #user-management-root .um-stat-card p {
            white-space: normal;
            overflow: visible;
          }
        }

        @media (max-width: 640px) {
          #user-management-root {
            padding: 0px;
          }
        }

      `}</style>

      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex-shrink-0">
            <Users size={32} />
          </div>
          <div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
              User & Access Management
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Manage users, roles, and secure system access
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto sm:ml-auto min-w-0">
          {effectiveHasAnyWriteAccess && (
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-600/40 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-medium text-sm transition shadow-sm"
            >
              <Download size={17} />
              <span>Export</span>
            </button>
          )}
          {effectiveCanCreate && (
            <button
              onClick={() => setShowBulkImportModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-600/40 text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-medium text-sm transition shadow-sm"
            >
              <FileUp size={17} />
              <span>Bulk Import</span>
            </button>
          )}
          {effectiveCanCreate && (
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm text-sm"
            >
              <Plus size={18} />
              <span>Add User</span>
            </button>
          )}
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Users"
          value={totalFilteredItems}
          icon={<Users />}
          color="bg-gradient-to-r from-blue-500 to-cyan-500"
        />
        <StatCard
          title="Active Users"
          value={userCounts.active}
          icon={<Users />}
          color="bg-gradient-to-r from-green-500 to-emerald-500"
        />
        <StatCard
          title="Inactive Users"
          value={userCounts.inactive}
          icon={<UserX />}
          color="bg-gradient-to-r from-red-500 to-pink-500"
        />
        <StatCard
          title="Team Count"
          value={teamCount}
          icon={<Users />}
          color="bg-gradient-to-r from-purple-500 to-pink-500"
        />
      </div>

      {/* Search and Filters */}
      <div className="um-filterbar bg-white dark:bg-[#0F172A] p-3 sm:p-4 rounded-2xl shadow-sm flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 border border-slate-200 dark:border-slate-700 transition-colors duration-200">
        <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700/70 text-gray-900 dark:text-white px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl flex-1 min-w-0 xl:max-w-[480px]">
          <Search size={16} className="text-gray-400 flex-shrink-0" />

          <input
            type="search"
            name="user-management-search"
            aria-label="Search users by name, email, or department"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Search users by name, email, or department..."
            className="um-input bg-transparent outline-none text-xs sm:text-sm w-full min-w-0 text-gray-900 dark:text-white placeholder-gray-400"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
          />
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
          <select
            className="
  h-10
  min-w-[110px]
  px-3
  pr-9
  rounded-xl
  border
  border-slate-300
  dark:border-slate-600
  bg-white
  dark:bg-[#1E293B]
  text-sm
  font-medium
  text-slate-800
  dark:text-white
  outline-none
  appearance-auto
  cursor-pointer
  transition-all
  duration-200
  hover:border-blue-400
  dark:hover:border-blue-500
  focus:border-blue-500
  dark:focus:border-blue-400
  focus:ring-2
  focus:ring-blue-500/20
"
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }}
          >
            <option value="">All Roles</option>
            {!roles.some(r => String(r.role_name).trim().toLowerCase() === 'admin') && (
              <option value="Admin">Admin</option>
            )}
            {roles
              .filter(r => r.role_name !== 'super_admin')
              .map((role) => (
                <option key={role.id} value={role.role_name}>
                  {role.role_name}
                </option>
              ))}
          </select>
          <select
            className="
  h-10
  min-w-[110px]
  px-3
  pr-9
  rounded-xl
  border
  border-slate-300
  dark:border-slate-600
  bg-white
  dark:bg-[#1E293B]
  text-sm
  font-medium
  text-slate-800
  dark:text-white
  outline-none
  appearance-auto
  cursor-pointer
  transition-all
  duration-200
  hover:border-blue-400
  dark:hover:border-blue-500
  focus:border-blue-500
  dark:focus:border-blue-400
  focus:ring-2
  focus:ring-blue-500/20
"
            aria-label="Filter by status"
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            className="
  h-10
  min-w-[110px]
  px-3
  pr-9
  rounded-xl
  border
  border-slate-300
  dark:border-slate-600
  bg-white
  dark:bg-[#1E293B]
  text-sm
  font-medium
  text-slate-800
  dark:text-white
  outline-none
  appearance-auto
  cursor-pointer
  transition-all
  duration-200
  hover:border-blue-400
  dark:hover:border-blue-500
  focus:border-blue-500
  dark:focus:border-blue-400
  focus:ring-2
  focus:ring-blue-500/20
"
            aria-label="Users per page"
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
          >
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>

          <button
            onClick={refreshAllData}
            disabled={isRefreshing}
            className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200 font-medium text-xs sm:text-sm flex items-center gap-1.5 flex-shrink-0"
            title={isRefreshing ? "Refreshing data..." : "Refresh data"}
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? "animate-spin" : ""}
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* User Table */}
      <div
        ref={containerRef}
        className="um-table bg-white dark:bg-[#0F172A] rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 relative overflow-visible w-full transition-colors duration-200"
      >
        {/* Header */}
        <div className={`um-table-header grid ${showActionsColumn ? "grid-cols-[minmax(0,2.2fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_80px]" : "grid-cols-[2.8fr_1.8fr_1.8fr_1.4fr_2fr]"} px-3 sm:px-5 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b dark:border-gray-700 bg-gray-50/50 dark:bg-[#1E293B] rounded-t-2xl gap-2 sm:gap-3 items-center w-full`}>
          <p className="truncate">User</p>
          <p className="truncate">Role</p>
          <p className="truncate">Department</p>
          <p className="truncate">Status</p>
          <p className="truncate">Last Login</p>
          {showActionsColumn && (
            <p className="text-right pr-2 truncate">Actions</p>
          )}
        </div>

        {currentUsers.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <Users size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-lg font-medium">{usersLoading ? "Loading users..." : "No users found"}</p>
            <p className="text-sm mt-1">{usersLoading ? "Please wait while this page loads" : "Try adjusting your filters or add a new user"}</p>
          </div>
        ) : (
          currentUsers.map((user, i) => {
            const imageUrl = getUserImageUrl(user);
            const initials = getInitials(user.full_name);
            const avatarColor = getAvatarColor(user.id);
            const roleLower = String(user.role || '').trim().toLowerCase();
            const isSuperAdmin = roleLower === 'super_admin';
            const isAdmin = roleLower === 'admin' || isSuperAdmin;
            const globalIndex = startIndex + i;

            return (
              <motion.div
                key={user.id || i}
                ref={el => rowRefs.current[globalIndex] = el}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className={`
                  um-user-row
                  grid
                  ${showActionsColumn
                    ? "grid-cols-[minmax(0,2.2fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_80px]"
                    : "grid-cols-[2.8fr_1.8fr_1.8fr_1.4fr_2fr]"
                  }
                  items-center
                  px-3 sm:px-5 py-3
                  border-b dark:border-gray-700/80 last:border-b-0 last:rounded-b-2xl
                  gap-2 sm:gap-3
                  transition-colors
                  relative
                  w-full
                  ${openMenu === globalIndex ? "z-10" : "z-0"}
                  ${isAdmin ? "bg-red-50/20 dark:bg-red-900/10" : ""}
                `}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-gray-200 dark:border-gray-600 flex-shrink-0"
                      alt={user.full_name}
                      onError={(e) => {
                        
                        e.target.style.display = 'none';
                        const parent = e.target.parentElement;
                        const avatar = document.createElement('div');
                        avatar.className = `w-9 h-9 sm:w-10 sm:h-10 rounded-full ${getAvatarColor(user.id)} flex items-center justify-center text-white font-semibold text-xs sm:text-sm border-2 border-gray-200 dark:border-gray-600 flex-shrink-0`;
                        avatar.textContent = getInitials(user.full_name);
                        parent.appendChild(avatar);
                      }}
                    />
                  ) : (
                    <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full ${avatarColor} flex items-center justify-center text-white font-semibold text-xs sm:text-sm border-2 border-gray-200 dark:border-gray-600 flex-shrink-0`}>
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-xs sm:text-sm truncate text-gray-900 dark:text-white">
                      {user.full_name}
                    </p>
                    <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>

                <div className="min-w-0">
                  <span className={`inline-block max-w-full align-middle px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold whitespace-normal break-words ${getRoleStyle(user.role)}`}>
                    {user.role}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 font-medium truncate">{user.department}</p>

                <div className="min-w-0">
                  <span className={`inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium capitalize whitespace-nowrap ${getStatusStyle(user.is_active ? "active" : "inactive")}`}>
                    {user.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 truncate">
                  {formatLastLogin(user.last_login_at)}
                </p>
                {showActionsColumn && (
                  <div className="flex justify-end relative min-w-0">
                    <button
                      type="button"
                      aria-label={`Actions for ${user.full_name || user.email}`}
                      aria-expanded={openMenu === globalIndex}
                      aria-controls={openMenu === globalIndex ? `user-actions-${user.id ?? globalIndex}` : undefined}
                      disabled={isSuperAdmin || !effectiveHasAnyWriteAccess}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setOpenMenu(null);
                      }}
                      className={`p-2 cursor-pointer ml-auto mr-2 sm:mr-4 more-icon ${isSuperAdmin || !effectiveHasAnyWriteAccess ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed' : 'text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg'}`}
                      onClick={(e) => {
                        if (!isSuperAdmin && effectiveHasAnyWriteAccess) {
                          handleMenuToggle(globalIndex, e);
                        }
                      }}
                    >
                      <MoreVertical size={18} aria-hidden="true" />
                    </button>

                    <AnimatePresence>
                      {openMenu === globalIndex && !isSuperAdmin && (
                        <motion.div
                          id={`user-actions-${user.id ?? globalIndex}`}
                          role="group"
                          aria-label={`Actions for ${user.full_name || user.email}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setOpenMenu(null);
                              rowRefs.current[globalIndex]?.querySelector('.more-icon')?.focus();
                            }
                          }}
                          initial={{
                            opacity: 0,
                            scale: 0.95,
                            y: dropdownPosition === 'top' ? 10 : -10
                          }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                            y: 0
                          }}
                          exit={{
                            opacity: 0,
                            scale: 0.95,
                            y: dropdownPosition === 'top' ? 10 : -10
                          }}
                          transition={{ duration: 0.15 }}
                          className="
                          dropdown-menu
                          absolute
                          right-2
                          w-44
                          bg-white
                          dark:bg-[#1E293B]
                          border
                          dark:border-gray-700
                          rounded-lg
                          shadow-xl
                          z-50
                          py-1
                          text-left
                          "
                          style={{
                            [dropdownPosition === 'top' ? 'bottom' : 'top']: '100%',
                            marginBottom: dropdownPosition === 'top' ? '8px' : '0',
                            marginTop: dropdownPosition === 'bottom' ? '8px' : '0'
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {effectiveCanEdit && (
                            <button
                              onClick={() => {
                                handleEditClick(user);
                                setOpenMenu(null);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] w-full text-xs transition-colors text-black dark:text-white"
                            >
                              <Edit size={14} /> Edit user
                            </button>
                          )}

                          {effectiveCanCreate && (
                            <button
                              onClick={() => {
                                handleSendCredentials(user);
                                setOpenMenu(null);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
                            >
                              <Mail size={14} /> Send Email
                            </button>
                          )}

                          {effectiveCanEdit && isCurrentSuperAdmin && (
                            <button
                              onClick={() => {
                                setRoleUser(user);
                                setSelectedLevel(user.role || "");
                                setShowRoleModal(true);
                                setOpenMenu(null);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
                            >
                              <UserCheck size={14} /> Change role
                            </button>
                          )}

                          {(effectiveCanEdit || effectiveCanDelete) && (
                            <button
                              onClick={() => {
                                navigate("/role", { state: { roleName: user.role, role: user.role } });
                                setOpenMenu(null);
                              }}
                              className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-100 dark:hover:bg-[#374151] dark:text-white w-full text-xs transition-colors text-black dark:text-white"
                            >
                              <Shield size={14} /> Permissions
                            </button>
                          )}

                          {effectiveCanDelete && <div className="border-t dark:border-gray-700"></div>}

                          {effectiveCanDelete && (
                            <button
                              onClick={() => {
                                handleDeleteUser(user);
                                setOpenMenu(null);
                              }}
                              className="
                              flex items-center gap-2.5
                              w-full
                              px-3 py-2
                              text-red-500
                              whitespace-nowrap
                              hover:bg-red-50
                              dark:hover:bg-red-900/20
                              transition-colors
                              text-xs
                            "
                            >
                              <Trash2 size={14} />
                              Remove user
                            </button>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#0F172A] rounded-xl shadow border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Showing <span className="font-semibold">{startIndex + 1}</span> to{' '}
            <span className="font-semibold">{Math.min(endIndex, totalFilteredItems)}</span> of{' '}
            <span className="font-semibold">{totalFilteredItems}</span> users
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Previous page"
              onClick={goToPreviousPage}
              disabled={currentPage === 1}
              className={`p-2 rounded-lg border dark:border-gray-600 transition ${currentPage === 1
                ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
                }`}
            >
              <ChevronLeft size={18} />
            </button>

            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNumber;
              if (totalPages <= 5) {
                pageNumber = i + 1;
              } else if (currentPage <= 3) {
                pageNumber = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNumber = totalPages - 4 + i;
              } else {
                pageNumber = currentPage - 2 + i;
              }

              return (
                <button
                  key={pageNumber}
                  aria-label={`Go to page ${pageNumber}`}
                  aria-current={currentPage === pageNumber ? "page" : undefined}
                  onClick={() => goToPage(pageNumber)}
                  className={`w-10 h-10 rounded-lg border dark:border-gray-600 transition ${currentPage === pageNumber
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
                    }`}
                >
                  {pageNumber}
                </button>
              );
            })}

            <button
              aria-label="Next page"
              onClick={goToNextPage}
              disabled={currentPage === totalPages}
              className={`p-2 rounded-lg border dark:border-gray-600 transition ${currentPage === totalPages
                ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937]'
                }`}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImportModal && (
        <div className="um-overlay fixed inset-0 flex items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-[2px] z-50 p-4">
          <div className="um-modal bg-white dark:bg-[#0F172A] dark:text-white p-6 rounded-2xl w-[700px] max-w-[95vw] max-h-[90vh] shadow-xl relative border dark:border-gray-700 overflow-y-auto hide-scrollbar">
            <button aria-label="Close dialog"
              className="absolute top-4 right-4 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl"
              onClick={() => {
                setShowBulkImportModal(false);
                clearImport();
              }}
            >
              ✕
            </button>

            <h2 className="text-2xl font-semibold mb-1 text-black dark:text-white flex items-center gap-2">
              <FileUp size={24} className="text-green-500" />
              Bulk Import Users
            </h2>
            <p className="text-gray-500 dark:text-gray-400 mb-4">
              Upload an Excel or CSV file to import multiple users at once.
            </p>

            <div className="space-y-4">
              {/* Step 1: Download Template */}
              <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-200 dark:border-blue-800">
                <h3 className="font-medium text-blue-700 dark:text-blue-300 mb-2 flex items-center gap-2">
                  <FileSpreadsheet size={18} />
                  Step 1: Download Template
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                  Download the template file with the correct column headers.
                </p>
                <button
                  onClick={downloadTemplate}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition"
                >
                  <Download size={16} />
                  Download Template
                </button>
              </div>

              {/* Step 2: Upload File */}
              <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-xl border border-green-200 dark:border-green-800">
                <h3 className="font-medium text-green-700 dark:text-green-300 mb-2 flex items-center gap-2">
                  <Upload size={18} />
                  Step 2: Upload File
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                  Upload your completed Excel or CSV file.
                </p>
                <div className="flex items-center gap-3 flex-wrap">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="sr-only peer"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="peer-focus-visible:ring-2 peer-focus-visible:ring-green-600 peer-focus-visible:ring-offset-2 flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition cursor-pointer"
                  >
                    <Upload size={16} />
                    Choose File
                  </label>
                  {importFile && (
                    <span className="text-sm text-gray-600 dark:text-gray-300">
                      {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
                    </span>
                  )}
                </div>
              </div>

              {/* Preview */}
              {importPreview.length > 0 && (
                <div className="border dark:border-gray-700 rounded-xl overflow-hidden">
                  <div className="bg-gray-50 dark:bg-[#1E293B] px-4 py-2 border-b dark:border-gray-700">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Preview (showing first {Math.min(importPreview.length, 10)} rows)
                    </span>
                  </div>
                  <div className="overflow-x-auto p-2">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-100 dark:bg-[#1E293B]">
                          {importHeaders.map((key) => (
                            <th key={key} className="px-3 py-2 text-left text-gray-600 dark:text-gray-400 font-medium">
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.map((row, idx) => (
                          <tr key={idx} className="border-b dark:border-gray-700">
                            {importHeaders.map((key) => (
                              <td key={key} className="px-3 py-2 text-gray-700 dark:text-gray-300">
                                {row[key] === "" || row[key] == null
                                  ? <span className="text-gray-400 italic" aria-label="Empty cell">(empty)</span>
                                  : String(row[key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Errors */}
              {importErrors.length > 0 && (
                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl border border-red-200 dark:border-red-800 max-h-40 overflow-y-auto">
                  <h4 className="font-medium text-red-700 dark:text-red-300 mb-2 flex items-center gap-2">
                    <AlertCircle size={16} />
                    Errors ({importErrors.length})
                  </h4>
                  <ul className="list-disc list-inside text-sm text-red-600 dark:text-red-400 space-y-1">
                    {importErrors.map((error, idx) => (
                      <li key={idx}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Success Count */}
              {importSuccessCount > 0 && (
                <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-200 dark:border-green-800">
                  <p className="text-green-700 dark:text-green-300 flex items-center gap-2">
                    <CheckCircle size={16} />
                    Successfully imported {importSuccessCount} users
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t dark:border-gray-700">
                <button
                  onClick={() => {
                    setShowBulkImportModal(false);
                    clearImport();
                  }}
                  className="px-5 py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#374151] transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportUsers}
                  disabled={!importFile || importing}
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-md hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {importing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload size={16} />
                      Import Users
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal - Add/Edit User */}
      {showModal && (
        <div className="um-overlay fixed inset-0 flex items-center justify-center bg-slate-950/60 dark:bg-black/70 backdrop-blur-[2px] z-50 p-4">
          <div className="um-modal bg-white dark:bg-[#0F172A] dark:text-white p-5 sm:p-6 rounded-2xl w-[480px] max-w-[95vw] shadow-2xl relative border dark:border-gray-700 overflow-hidden">
            <button aria-label="Close dialog"
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl transition-colors"
              onClick={() => {
                setShowModal(false);
                resetForm();
              }}
            >
              ✕
            </button>

            <h2 className="text-lg sm:text-xl font-bold mb-0.5 text-gray-900 dark:text-white">
              {isEdit ? "Edit User" : "Add User"}
            </h2>

            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              {isEdit ? "Update user details, department, and role permissions." : "Add a new user to the system."}
            </p>

            <div className="space-y-2.5">
              {/* Name */}
              <div>
                <label htmlFor="um-full-name" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="um-full-name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter full name"
                  className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
                  required
                />
              </div>

              {/* Email */}
              <div>
                <label htmlFor="um-email" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="w-full min-h-[42px] bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 px-3 py-1.5 rounded-xl flex flex-wrap gap-1.5 items-center">
                  {tempEmails.map((email, index) => (
                    <span
                      key={index}
                      className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1"
                    >
                      {email}
                      <button
                        aria-label={`Remove email ${email}`}
                        onClick={() => removeEmailField(index)}
                        className="text-blue-500 hover:text-red-500 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    id="um-email"
                    type="email"
                    placeholder={isEdit ? "Enter email address" : "Enter email and press Enter"}
                    value={currentEmail}
                    onChange={(e) => setCurrentEmail(e.target.value)}
                    className="flex-1 min-w-[120px] w-full bg-transparent border-0 outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0 shadow-none text-xs px-1 py-1 text-gray-900 dark:text-white placeholder-gray-400"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (isEdit) return;
                        const trimmedEmail = currentEmail.trim();
                        if (!trimmedEmail) return;
                        if (!validateEmailFormat(trimmedEmail)) {
                          toast.error("Invalid email format");
                          return;
                        }
                        if (tempEmails.includes(trimmedEmail)) {
                          toast.error("Email already added");
                          return;
                        }
                        setTempEmails([...tempEmails, trimmedEmail]);
                        setCurrentEmail("");
                      }
                    }}
                  />                </div>
                <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
                  {isEdit ? "Update the user's email address" : "Press Enter to add multiple email addresses"}
                </p>
              </div>

              {/* Department */}
              <div>
                <label htmlFor="um-department" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
                  Department
                </label>
                <select
                  id="um-department"
                  name="dept"
                  value={formData.dept}
                  onChange={handleChange}
                  className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.department_name}>
                      {dept.department_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Role */}
              <div>
                <label htmlFor="um-role" className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-0.5">
                  Role
                </label>
                <select
                  id="um-role"
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  className="um-control w-full bg-gray-50 dark:bg-[#1E293B] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white px-3 py-2 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 transition-all"
                >
                  <option value="">Select Role</option>
                  {!roles.some(r => String(r.role_name).trim().toLowerCase() === 'admin') && (
                    <option value="Admin">Admin</option>
                  )}
                  {roles
                    .filter(r => r.role_name !== 'super_admin')
                    .map((role) => (
                      <option key={role.id} value={role.role_name}>
                        {role.role_name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 mt-4 pt-3 border-t dark:border-gray-700">
              <button
                onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}
                className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#374151] text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                onClick={isEdit ? handleUpdateUser : handleAddUser}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-md transition-all active:scale-95"
              >
                {isEdit ? "Save Changes" : "Add User"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Role Change Modal */}
      <AnimatePresence>
        {showRoleModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="
              fixed inset-0
              bg-black/50
              backdrop-blur-sm
              flex items-center justify-center
              z-[999999]
            "
            onClick={() => {
              setShowRoleModal(false);
              setRoleUser(null);
              setSelectedLevel("");
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="
                relative
                w-[430px]
                bg-white
                dark:bg-[#0F172A]
                rounded-2xl
                shadow-2xl
                border
                dark:border-gray-700
                p-6
              "
            >
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowRoleModal(false);
                  setRoleUser(null);
                  setSelectedLevel("");
                }}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl"
              >
                ✕
              </button>

              <div className="flex items-center gap-3 mb-2">
                <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center">
                  <UserCheck size={22} className="text-blue-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                    Change Role Level
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Update user seniority level
                  </p>
                </div>
              </div>

              <div className="mt-5 p-3 bg-gray-50 dark:bg-[#1E293B] rounded-xl flex items-center gap-3">
                <img
                  src={getUserImageUrl(roleUser) || `https://i.pravatar.cc/40?img=${(roleUser?.id || 1) % 70}`}
                  alt={roleUser?.full_name}
                  className="w-10 h-10 rounded-full object-cover"
                  onError={(e) => {
                    e.target.src = `https://i.pravatar.cc/40?img=${(roleUser?.id || 1) % 70}`;
                  }}
                />
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {roleUser?.full_name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {roleUser?.email}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <p className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Current Role
                </p>
                <div className="px-4 py-3 bg-gray-100 dark:bg-[#1E293B] rounded-xl text-sm text-gray-700 dark:text-gray-300">
                  {roleUser?.role || "-"}
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="um-role-level" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select Level
                </label>
                <select
                  id="um-role-level"
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Role</option>
                  {!roles.some(r => String(r.role_name).trim().toLowerCase() === 'admin') && (
                    <option value="Admin">Admin</option>
                  )}
                  {roles
                    .filter(r => r.role_name !== 'super_admin')
                    .map((role) => (
                      <option key={role.id} value={role.role_name}>
                        {role.role_name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 border-t dark:border-gray-700">
                <button 
                  onClick={() => {
                    setShowRoleModal(false);
                    setRoleUser(null);
                    setSelectedLevel("");
                  }}
                  className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1F2937] transition"
                >
                  Cancel
                </button>
                <button
                  onClick={handleChangeLevel}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md hover:shadow-lg transition"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL - Matches Department Management Design */}
      <AnimatePresence>
        {showDeleteModal && userToDelete && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
            >
              <button aria-label="Close dialog"
                onClick={() => {
                  if (!deleting) {
                    setShowDeleteModal(false);
                    setUserToDelete(null);
                  }
                }}
                className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-500 dark:text-slate-400" />
              </button>

              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-4">
                  <Trash2 size={28} className="text-red-500 dark:text-red-400" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  Delete User
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  Are you sure you want to delete <span className="font-semibold text-slate-900 dark:text-white">"{userToDelete.full_name}"</span>? This action cannot be undone.
                </p>

                <div className="flex gap-3 justify-center">
                  <button
                    onClick={() => {
                      setShowDeleteModal(false);
                      setUserToDelete(null);
                    }}
                    disabled={deleting}
                    className="px-5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmDeleteUser}
                    disabled={deleting}
                    className="px-5 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium text-sm transition-colors shadow-lg shadow-red-200 dark:shadow-red-900/30 flex items-center gap-2 disabled:opacity-50"
                  >
                    {deleting ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Deleting...</span>
                      </>
                    ) : (
                      "Delete"
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SAVE CONFIRMATION MODAL */}
      <AnimatePresence>
        {showSaveConfirmModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
            >
              <button aria-label="Close dialog"
                onClick={() => setShowSaveConfirmModal(false)}
                className="absolute top-4 right-4 p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-500 dark:text-slate-400" />
              </button>

              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
                  <span className="text-blue-500 dark:text-blue-400 text-3xl font-bold">?</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                  Save Changes?
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  Do you want to update this user?
                </p>

                <div className="flex gap-3 justify-center">
                  <button 
                    onClick={() => setShowSaveConfirmModal(false)}
                    className="px-6 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors font-medium text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmUpdateUser}
                    className="px-6 py-2 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white font-bold text-sm transition-colors shadow-md hover:shadow-lg"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUCCESS MODAL */}
      <AnimatePresence>
        {showSuccessModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[999999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0F172A] w-[400px] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl p-6 relative"
            >
              <div className="text-center">
                <div className="w-16 h-16 mx-auto bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle size={32} className="text-green-500 dark:text-green-400" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  {successConfig.title}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
                  {successConfig.text}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function StatCard({ title, value, icon, color }) {
  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300 }}
      className="um-stat-card min-w-0 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all duration-200"
    >
      <div className="flex justify-between items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 truncate tracking-wide">{title}</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-1 tracking-tight truncate">{value}</h2>
        </div>
        <motion.div
          whileHover={{ rotate: 8 }}
          className={`${color} text-white p-2.5 sm:p-3 rounded-xl shadow-xs flex-shrink-0`}
        >
          {icon}
        </motion.div>
      </div>
    </motion.div>
  );
}
