import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { MENU_STRUCTURE } from '@/lib/menuStructure';
import { FiPlus, FiTrash2, FiUser, FiKey, FiEdit2, FiUpload, FiChevronDown, FiChevronRight, FiArrowRight, FiCheckCircle, FiSearch, FiGrid, FiList, FiFilter, FiBriefcase, FiMapPin, FiCalendar, FiUsers, FiHeart, FiFileText, FiDownload, FiPaperclip } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { formatDate } from '@/utils/dateUtils';
import SearchableSelect from '@/components/SearchableSelect';
import { compressImage } from '@/utils/imageUtils';
import UserIDCard from '@/components/UserIDCard';
import { FiExternalLink, FiCopy, FiRefreshCw as FiReset } from 'react-icons/fi';
import { hasAccess } from '@/utils/permissionUtils';


export default function Employees() {
    const { theme } = useTheme();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
const [formData, setFormData] = useState({
        name: '',
        username: '',
        password: '',
        role: 'staff',
        branchId: '',
        allowedModules: [],
        designation: '',
        department: '',
        joiningDate: '',
        dob: '',
        weddingDate: '',
        basicSalary: 0,
        weekOffDay: 0,
        employeeCode: '',
        nationalId: '',
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        branchName: '',
        familyDetails: [],
        documents: [],
        experienceYears: 0,
        grade: 8,
        approvalManagerId: '',
        autoCode: true,
    });
    const [editingId, setEditingId] = useState(null);
    const [branches, setBranches] = useState([]);
    const [companyProfile, setCompanyProfile] = useState(null);
    const [designations, setDesignations] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [banks, setBanks] = useState([]);
    const [terminals, setTerminals] = useState([]);
    const wizardSteps = ['general', 'access', 'salary', 'bank', 'family', 'documents'];
    const [activeTab, setActiveTab] = useState('general');
    const currentStepIndex = wizardSteps.indexOf(activeTab);
    const [expandedGroups, setExpandedGroups] = useState(['HRMS', 'ACCOUNTING', 'SALES', 'INVENTORY']); // Default expanded
    const [viewMode, setViewMode] = useState('card');
    const [searchQuery, setSearchQuery] = useState('');
    const [filterRole, setFilterRole] = useState('all');
    const [filterBranch, setFilterBranch] = useState('all');
    const [selectedCardUser, setSelectedCardUser] = useState(null);
    const router = useRouter();

    const [imageFile, setImageFile] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        fetchUsers();
        fetchBranches();
        fetchCompanyProfile();
        fetchDesignations();
        fetchDepartments();
        fetchBankMaster();
        fetchTerminals();
    }, []);

    const fetchTerminals = async () => {
        try {
            const { data } = await api.get('/terminals');
            setTerminals(data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchCompanyProfile = async () => {
        try {
            const { data } = await api.get('/company');
            setCompanyProfile(data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchBranches = async () => {
        try {
            const { data } = await api.get('/branches');
            const storedUser = localStorage.getItem('user');
            const u = storedUser ? JSON.parse(storedUser) : null;
            const isAdmin = u?.role === 'admin';

            if (isAdmin) {
                setBranches(data);
                if (u?.branchId) {
                    setFormData(prev => ({ ...prev, branchId: prev.branchId || u.branchId }));
                }
            } else if (u?.branchId) {
                setBranches(data.filter(b => b.id === u.branchId));
                setFormData(prev => ({ ...prev, branchId: u.branchId }));
            } else {
                setBranches(data);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const fetchDesignations = async () => {
        try {
            const { data } = await api.get('/hrms/designations');
            setDesignations(data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchDepartments = async () => {
        try {
            const { data } = await api.get('/hrms/departments');
            setDepartments(data);
        } catch (err) {
            console.error(err);
        }
    };

    const handlePushToDevice = async (userId, name) => {
        try {
            setLoading(true);
            const { data } = await api.post(`/hrms/biometric/sync/single-user/${userId}`);

            const successMachines = data.results.filter(r => r.status === 'Success');
            const failMachines = data.results.filter(r => r.status === 'Failed');

            if (successMachines.length > 0) {
                toast.success(`Successfully pushed ${name} to: ${successMachines.map(m => m.machine).join(', ')}`);
            }

            if (failMachines.length > 0) {
                toast.error(`Failed on: ${failMachines.map(m => `${m.machine} (${m.error})`).join(', ')}`);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to push user to machine');
        } finally {
            setLoading(false);
        }
    };

    const fetchBankMaster = async () => {
        try {
            const { data } = await api.get('/banks');
            setBanks(data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchUsers = async () => {
        try {
            const { data } = await api.get('/users');
            setUsers(data);
        } catch (err) {
            console.error('Fetch users error:', err);
            if (!err.response) {
                toast.error('Network Error: Could not connect to server. Check SSL/Internet.');
            } else {
                toast.error('Failed to fetch users');
            }
        } finally {
            setLoading(false);
        }
    };

    const uploadUserImage = async (userId, file) => {
        if (!file) return;
        const compressed = await compressImage(file);
        formData.append('image', compressed);
        try {
            await api.post(`/users/${userId}/profile-image`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
        } catch (error) {
            console.error('Error uploading image', error);
            toast.error('Failed to upload profile image');
        }
    };

    const resetForm = () => {
        const storedUser = localStorage.getItem('user');
        const u = storedUser ? JSON.parse(storedUser) : null;

        setEditingId(null);
        setFormData({
            name: '',
            username: '',
            password: '',
            role: 'staff',
            branchId: '',
            allowedModules: [],
            designation: '',
            department: '',
            joiningDate: '',
            dob: '',
            weddingDate: '',
            basicSalary: 0,
            weekOffDay: 0,
            employeeCode: '',
            nationalId: '',
            bankName: '',
            accountNumber: '',
            ifscCode: '',
            branchName: '',
            familyDetails: [],
            documents: [],
            experienceYears: 0,
            grade: 8,
            approvalManagerId: '',
            autoCode: true,
        });
        setImageFile(null);
        setPreviewImage(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setActiveTab('general');
    };

    const validateStep = (step) => {
        if (step === 'general') {
            if (!formData.name || !formData.username || (!editingId && !formData.password)) {
                toast.warning('Full Name, Username, and Password are required');
                return false;
            }
        }
        return true;
    };

    const handleNext = (e) => {
        e.preventDefault();
        if (validateStep(activeTab)) {
            const nextIndex = currentStepIndex + 1;
            if (nextIndex < wizardSteps.length) {
                setActiveTab(wizardSteps[nextIndex]);
            }
        }
    };

    const handleBack = () => {
        const prevIndex = currentStepIndex - 1;
        if (prevIndex >= 0) {
            setActiveTab(wizardSteps[prevIndex]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            let savedUser;
            if (editingId) {
                const res = await api.put(`/users/${editingId}`, formData);
                savedUser = res.data.user;
                toast.success('Employee updated successfully');

                if (imageFile) {
                    await uploadUserImage(editingId, imageFile);
                }
            } else {
                const res = await api.post('/users', formData);
                savedUser = res.data.user;
                toast.success('Employee created successfully');

                if (imageFile && savedUser?.id) {
                    await uploadUserImage(savedUser.id, imageFile);
                }
            }
            setShowModal(false);
            resetForm();
            fetchUsers();
        } catch (err) {
            console.error('Employee Save Error:', err);
            if (!err.response) {
                toast.error('Network Error: Request failed before reaching server. Check SSL/Connection.');
            } else {
                toast.error(err.response?.data?.message || 'Failed to save employee');
            }
        }
    };
    const openEditModal = (user) => {
        setEditingId(user.id);
        setFormData({
            ...user,
            designation: user.employeeProfile?.designationId || '',
            department: user.employeeProfile?.departmentId || '',
            joiningDate: user.employeeProfile?.joiningDate ? user.employeeProfile.joiningDate.split('T')[0] : '',
            dob: user.employeeProfile?.dob ? user.employeeProfile.dob.split('T')[0] : '',
            weddingDate: user.employeeProfile?.weddingDate ? user.employeeProfile.weddingDate.split('T')[0] : '',
            basicSalary: user.employeeProfile?.basicSalary || 0,
            weekOffDay: user.employeeProfile?.weekOffDay || 0,
            employeeCode: user.employeeProfile?.employeeCode || '',
            nationalId: user.employeeProfile?.nationalId || '',
            bankName: user.employeeProfile?.bankName || '',
            accountNumber: user.employeeProfile?.accountNumber || '',
            ifscCode: user.employeeProfile?.ifscCode || '',
            branchName: user.employeeProfile?.branchName || '',
            familyDetails: user.employeeProfile?.familyDetails || [],
            documents: user.employeeProfile?.documents || [],
            experienceYears: user.employeeProfile?.experienceYears || 0,
            grade: user.employeeProfile?.grade || 8,
            approvalManagerId: user.employeeProfile?.approvalManagerId || '',
            autoCode: !user.employeeProfile?.employeeCode
        });

        if (user.profileImage) {
            setPreviewImage(`${getServerUrl()}${user.profileImage}`);
        } else {
            setPreviewImage(null);
        }
        setImageFile(null);

        setShowModal(true);
    };

    const deleteUserImage = () => {
        setImageFile(null);
        setPreviewImage(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleToggleStatus = async (user) => {
        const action = user.isActive ? 'Deactivate' : 'Activate';
        const result = await showDeleteConfirm(
            `${action} Employee`,
            `Are you sure you want to ${action.toLowerCase()} this employee?`
        );
        if (!result.isConfirmed) return;

        try {
            await api.patch(`/users/${user.id}/toggle-status`);
            toast.success(`Employee ${action.toLowerCase()}d successfully`);
            fetchUsers();
        } catch (err) {
            toast.error(`Failed to ${action.toLowerCase()} employee`);
        }
    };

    const toggleModule = (moduleKey, type = 'NONE') => {
        setFormData(prev => {
            const currentModules = prev.allowedModules && !Array.isArray(prev.allowedModules) 
                ? prev.allowedModules 
                : { moduleAccess: {}, customPermissions: [] };

            const newModuleAccess = { ...(currentModules.moduleAccess || {}) };
            let newCustomPermissions = [...(currentModules.customPermissions || [])];

            if (moduleKey.includes(':')) {
                // Individual permission toggle
                if (newCustomPermissions.includes(moduleKey)) {
                    newCustomPermissions = newCustomPermissions.filter(p => p !== moduleKey);
                } else {
                    newCustomPermissions.push(moduleKey);
                }
            } else {
                // Module-level access change
                newModuleAccess[moduleKey] = type;
                if (type === 'FULL' || type === 'NONE') {
                    // Remove individual permissions if we switch to FULL or NONE
                    newCustomPermissions = newCustomPermissions.filter(p => !p.startsWith(`${moduleKey}:`));
                }
            }

            return {
                ...prev,
                allowedModules: {
                    moduleAccess: newModuleAccess,
                    customPermissions: newCustomPermissions
                }
            };
        });
    };

    const handleCopyAccess = async (sourceUserId) => {
        if (!sourceUserId) return;
        
        try {
            const { data } = await api.get(`/users/${sourceUserId}/permissions`);
            
            const result = await showDeleteConfirm(
                'Copy Access?',
                'This will overwrite the current employee\'s access permissions with the selected employee\'s permissions. Proceed?',
                'Yes, copy access',
                '#3b82f6'
            );

            if (result.isConfirmed) {
                setFormData(prev => ({
                    ...prev,
                    allowedModules: data
                }));
                toast.success('Access permissions copied successfully');
            }
        } catch (err) {
            toast.error('Failed to fetch employee permissions');
        }
    };

    const resetAccess = () => {
        setFormData(prev => ({
            ...prev,
            allowedModules: { moduleAccess: {}, customPermissions: [] }
        }));
        toast.info('Permissions reset to None');
    };

    const dashboardModule = 'DASHBOARD';
    const currentUser = typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}') : {};
    const isAdmin = currentUser?.role === 'admin';
    const currentUserPermissions = currentUser?.allowedModules || [];

    const canShowModule = (moduleKey) => {
        if (!moduleKey) return false;
        if (isAdmin) return true;
        
        if (moduleKey.includes(':')) {
            const [group, item] = moduleKey.split(':');
            return hasAccess(currentUserPermissions, group, item);
        }
        return hasAccess(currentUserPermissions, moduleKey);
    };

    const toggleGroupExpand = (groupKey) => {
        setExpandedGroups(prev =>
            prev.includes(groupKey)
                ? prev.filter(g => g !== groupKey)
                : [...prev, groupKey]
        );
    };

    const filteredUsers = users.filter(user => {
        const matchesSearch = !searchQuery ||
            user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.employeeProfile?.employeeCode?.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesRole = filterRole === 'all' || user.role === filterRole;
        const matchesBranch = filterBranch === 'all' || (user.branchId || 'global').toString() === filterBranch.toString();

        return matchesSearch && matchesRole && matchesBranch;
    });

    const [expandedCards, setExpandedCards] = useState([]);

    const toggleCardExpand = (id) => {
        setExpandedCards(prev =>
            prev.includes(id) ? prev.filter(cardId => cardId !== id) : [...prev, id]
        );
    };

    return (
        <div className="w-full px-4 sm:px-6 py-6 font-sans space-y-6 animate-in fade-in duration-500 text-slate-800">
            <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <FiUsers className="text-primary" /> Employee Directory
                    </h1>
                    <p className="text-slate-500 font-medium text-sm mt-0.5">Manage employee profiles, designations and departments</p>
                </div>
                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <button
                            onClick={() => setViewMode('card')}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'card' ? 'bg-white shadow-sm text-primary' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <FiGrid size={18} />
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-primary' : 'text-slate-400 hover:text-slate-600'}`}
                        >
                            <FiList size={18} />
                        </button>
                    </div>
                    <button 
                        className="h-11 px-6 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-primary/20 transition-all active:scale-95 flex items-center gap-2 flex-1 sm:flex-initial"
                        onClick={() => { resetForm(); setShowModal(true); }}
                    >
                        <FiPlus /> Add Employee
                    </button>
                </div>
            </header>

            {/* Main Content Area with Scroll */}
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-6">
                {/* Filter Bar */}
            <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-4 sticky top-0 z-20">
                <div className="flex-1 min-w-[300px] relative">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by name, username or employee code..."
                        className="w-full pl-12 pr-4 h-12 bg-white border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-slate-400"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="flex gap-4">
                    <div className="w-48">
                        <SearchableSelect
                            options={[
                                { label: 'All Roles', value: 'all' },
                                { label: 'Admin', value: 'admin' },
                                { label: 'Staff', value: 'staff' }
                            ]}
                            value={filterRole}
                            onChange={(val) => setFilterRole(val)}
                            placeholder="Filter Role"
                            className="!h-12 !rounded-2xl shadow-sm border-slate-200"
                            variant="standard"
                        />
                    </div>

                    <div className="w-48">
                        <SearchableSelect
                            options={[
                                { label: 'All Branches', value: 'all' },
                                { label: 'Global (HO)', value: 'global' },
                                ...branches.map(b => ({ label: b.name, value: b.id }))
                            ]}
                            value={filterBranch}
                            onChange={(val) => setFilterBranch(val)}
                            placeholder="Filter Branch"
                            className="!h-12 !rounded-2xl shadow-sm border-slate-200"
                            variant="standard"
                        />
                    </div>
                </div>
            </div>

                {viewMode === 'card' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
                        {filteredUsers.map(user => {
                            const branchName = branches.find(b => b.id === user.branchId)?.name || 'Global (HO)';
                            const isExpanded = expandedCards.includes(user.id);

                            return (
                                <div key={user.id} className="bg-white rounded-[2rem] shadow-sm border border-slate-200 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col overflow-hidden">
                                    <div className="h-20 w-full relative" style={{ backgroundColor: `${theme.primaryColor}10` }}>
                                        <div className="absolute top-4 right-4 flex gap-2">
                                            <div className={`px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest ${user.isActive ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-slate-200 text-slate-500'}`}>
                                                {user.isActive ? 'Active' : 'Inactive'}
                                            </div>
                                            <div className="px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest bg-white/80 backdrop-blur-sm text-slate-500 shadow-sm border border-slate-100">
                                                {user.role}
                                            </div>
                                            {user.employeeProfile?.grade && (
                                                <div className="px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-widest bg-primary text-white shadow-lg shadow-primary/20">
                                                    Grade {user.employeeProfile.grade}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-col items-center -mt-10 px-6 pb-6">
                                        <div className="relative group/avatar">
                                            <div className="w-24 h-24 rounded-3xl border-4 border-white shadow-xl overflow-hidden bg-slate-100 flex items-center justify-center transition-transform group-hover/avatar:scale-105">
                                                {user.profileImage ? (
                                                    <img src={`${getServerUrl()}${user.profileImage}`} alt={user.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <FiUser size={40} className="text-slate-300" />
                                                )}
                                            </div>
                                            {user.employeeProfile?.biometricId && (
                                                <div className="absolute -bottom-1 -right-1 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg border border-slate-100 text-primary">
                                                    <FiKey size={14} />
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-4 text-center w-full">
                                            <h3 className="text-lg font-black text-slate-800 tracking-tight leading-tight uppercase truncate">{user.name || 'Set Name'}</h3>
                                            <div className="flex items-center justify-center gap-2 mt-1.5">
                                                <span className="text-[10px] font-bold text-slate-400 font-mono">@{user.username}</span>
                                                <div className="w-1 h-1 bg-slate-200 rounded-full"></div>
                                                <span className="text-[10px] font-black tracking-widest text-primary uppercase">{user.employeeProfile?.employeeCode || 'NO-CODE'}</span>
                                            </div>
                                        </div>

                                        <div className="mt-6 w-full space-y-3">
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Designation</p>
                                                    <p className="text-[10px] font-bold text-slate-700 truncate">{user.employeeProfile?.designation?.name || 'Not Set'}</p>
                                                </div>
                                                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Department</p>
                                                    <p className="text-[10px] font-bold text-slate-700 truncate">{user.employeeProfile?.department?.name || 'Not Set'}</p>
                                                </div>
                                            </div>

                                            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Branch Location</p>
                                                    <p className="text-[10px] font-bold text-slate-700">{branchName}</p>
                                                </div>
                                                <FiMapPin className="text-slate-300" size={14} />
                                            </div>

                                            {isExpanded && (
                                                <div className="space-y-3 pt-1 animate-in slide-in-from-top-2 duration-300">
                                                    <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                                                        <div>
                                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Joining Date</p>
                                                            <p className="text-[10px] font-bold text-slate-700">{user.employeeProfile?.joiningDate ? formatDate(user.employeeProfile.joiningDate) : 'Not recorded'}</p>
                                                        </div>
                                                        <FiCalendar className="text-slate-300" size={14} />
                                                    </div>
                                                    <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
                                                        <FiBriefcase className="text-primary" size={14} />
                                                        <div>
                                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Experience</p>
                                                            <p className="text-[10px] font-bold text-slate-700">{user.employeeProfile?.experienceYears || 0} Years</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            <button
                                                onClick={() => toggleCardExpand(user.id)}
                                                className="w-full py-2 flex items-center justify-center gap-2 text-[9px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
                                            >
                                                {isExpanded ? 'View Less' : 'More Details'}
                                                <FiChevronDown className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                            </button>
                                        </div>

                                        <div className="mt-4 pt-4 border-t border-slate-100 w-full flex items-center justify-between">
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => openEditModal(user)}
                                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-800 transition-all active:scale-95"
                                                    title="Edit Profile"
                                                >
                                                    <FiEdit2 size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handlePushToDevice(user.id, user.name)}
                                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-emerald-500 hover:text-white transition-all active:scale-95 disabled:opacity-30"
                                                    disabled={!user.employeeProfile?.employeeCode}
                                                    title="Sync Biometric"
                                                >
                                                    <FiUpload size={16} />
                                                </button>
                                                <button
                                                    onClick={() => setSelectedCardUser(user)}
                                                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-primary hover:text-white transition-all active:scale-95"
                                                    title="ID Card"
                                                >
                                                    <FiExternalLink size={16} />
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => handleToggleStatus(user)}
                                                className={`h-9 px-4 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 ${
                                                    user.isActive 
                                                        ? 'bg-red-50 text-red-500 hover:bg-red-500 hover:text-white border border-red-100' 
                                                        : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white border border-emerald-100'
                                                }`}
                                            >
                                                {user.isActive ? 'Suspend' : 'Resume'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                                    <tr>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Employee</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Code</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Department / Role</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Branch</th>
                                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredUsers.map(user => (
                                        <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-300 overflow-hidden border border-slate-200 shrink-0">
                                                        {user.profileImage ? (
                                                            <img
                                                                src={`${getServerUrl()}${user.profileImage}`}
                                                                alt=""
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <FiUser size={18} />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="text-sm font-black text-slate-800 truncate uppercase">{user.name || 'Set Name'}</div>
                                                        <div className="text-[10px] text-slate-400 font-mono italic">@{user.username}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-[10px] font-black tracking-widest text-slate-400 uppercase bg-slate-50 px-2 py-1 rounded border border-slate-200">{user.employeeProfile?.employeeCode || '—'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className={`inline-flex px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${user.isActive ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-500 border border-red-100'}`}>
                                                    {user.isActive ? 'Active' : 'Offline'}
                                                </div>
                                                {user.employeeProfile?.grade && (
                                                    <div className="mt-1 text-[8px] font-black text-primary uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded border border-primary/10">
                                                        Grade {user.employeeProfile.grade}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="space-y-1">
                                                    <div className="text-[10px] font-black text-slate-800 uppercase tracking-tight italic">{user.employeeProfile?.designation?.name || 'No Title'}</div>
                                                    <div className="text-[9px] font-black text-primary uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded inline-block">{user.role}</div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-bold text-slate-600">{branches.find(b => b.id === user.branchId)?.name || 'Global'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                                    <button onClick={() => openEditModal(user)} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md text-slate-400 hover:text-slate-800 transition-all"><FiEdit2 size={16} /></button>
                                                    <button onClick={() => setSelectedCardUser(user)} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md text-slate-400 hover:text-primary transition-all"><FiExternalLink size={16} /></button>
                                                    <button onClick={() => handleToggleStatus(user)} className={`w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white hover:shadow-md transition-all ${user.isActive ? 'text-slate-400 hover:text-red-500' : 'text-emerald-500'}`}>{user.isActive ? <FiTrash2 size={16} /> : <FiCheckCircle size={16} />}</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
        </div>

        {showModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800 tracking-tight">{editingId ? 'Edit Employee' : 'Add New Employee'}</h2>
                                <p className="text-slate-500 text-[11px] font-medium mt-0.5 uppercase tracking-wider">{editingId ? 'Modify existing profile' : 'Setup new employee profile'}</p>
                            </div>
                            <button onClick={() => { setShowModal(false); resetForm(); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all">
                                <FiPlus className="rotate-45 text-xl" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col h-full">
                            <div className="px-8 py-6 bg-slate-50/30 border-b border-slate-100 flex-none sticky top-0 bg-white z-20">
                                <div className="flex items-center justify-between relative">
                                    {wizardSteps.map((step, index) => (
                                        <div key={step} className="flex flex-col items-center relative z-10 flex-1">
                                            <div
                                                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${index <= currentStepIndex
                                                    ? 'text-white shadow-lg'
                                                    : 'bg-white border-slate-200 text-slate-400'
                                                    }`}
                                                style={index <= currentStepIndex ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                                            >
                                                {index < currentStepIndex ? <FiCheckCircle size={20} /> : <span className="font-black text-sm">{index + 1}</span>}
                                            </div>
                                            <span
                                                className={`mt-2 text-[10px] font-black uppercase tracking-widest transition-colors ${index <= currentStepIndex ? '' : 'text-slate-400'}`}
                                                style={index <= currentStepIndex ? { color: theme.primaryColor } : {}}
                                            >
                                                {step === 'access' ? 'Access' : step === 'salary' ? 'HRMS' : step}
                                            </span>
                                        </div>
                                    ))}
                                    <div className="absolute top-5 left-0 w-full h-0.5 bg-slate-100 -z-0">
                                        <div
                                            className="h-full transition-all duration-500"
                                            style={{
                                                width: `${(currentStepIndex / (wizardSteps.length - 1)) * 100}%`,
                                                backgroundColor: theme.primaryColor
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            </div>

                            <div className={activeTab === 'general' ? 'block' : 'hidden'}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                    <div className="md:col-span-2 flex justify-center mb-4">
                                        <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                            <div className="w-24 h-24 rounded-full border-4 border-slate-100 bg-slate-50 flex items-center justify-center overflow-hidden shadow-sm hover:border-blue-100 transition-colors">
                                                {previewImage ? (
                                                    <img src={previewImage} alt="Profile" className="w-full h-full object-cover" />
                                                ) : (
                                                    <FiUser className="text-3xl text-slate-300" />
                                                )}
                                            </div>
                                            <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                                                <span className="text-white text-[10px] uppercase font-bold tracking-wider">Change</span>
                                            </div>
                                            {previewImage && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); deleteUserImage(); }}
                                                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-1.5 shadow-sm hover:bg-red-600"
                                                    type="button"
                                                >
                                                    <FiTrash2 className="text-xs" />
                                                </button>
                                            )}
                                        </div>
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            className="hidden"
                                            accept="image/*"
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (file) {
                                                    setImageFile(file);
                                                    setPreviewImage(URL.createObjectURL(file));
                                                }
                                            }}
                                        />
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Full Name</label>
                                            <input
                                                required
                                                className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all font-normal py-2.5 text-sm"
                                                placeholder="e.g. John Doe"
                                                value={formData.name}
                                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Username</label>
                                            <div className="relative">
                                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">@</span>
                                                <input
                                                    required
                                                    className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all font-normal py-2.5 text-sm pl-8"
                                                    placeholder="johndoe"
                                                    value={formData.username}
                                                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        {!editingId && (
                                            <div>
                                                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Initial Password</label>
                                                <input
                                                    required
                                                    type="password"
                                                    className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal py-2.5 text-sm"
                                                    placeholder="••••••••"
                                                    value={formData.password}
                                                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                                                />
                                            </div>
                                        )}
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Email Address</label>
                                            <input
                                                type="email"
                                                className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal py-2.5 text-sm"
                                                placeholder="e.g. employee@company.com"
                                                value={formData.email}
                                                onChange={e => setFormData({ ...formData, email: e.target.value })}
                                            />
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Residential Address</label>
                                            <textarea
                                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/10 transition-all font-bold p-4 text-sm min-h-[100px] outline-none"
                                                placeholder="Enter full address"
                                                value={formData.address}
                                                onChange={e => setFormData({ ...formData, address: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Assigned Branch</label>
                                            <SearchableSelect
                                                options={[{ value: '', label: 'Global / Head Office' }, ...branches.map(b => ({ value: b.id, label: b.name }))]}
                                                value={formData.branchId}
                                                onChange={val => setFormData({ ...formData, branchId: val })}
                                                placeholder="Select Branch"
                                                disabled={!isAdmin}
                                                className="!h-12 !rounded-2xl border-slate-200"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Incentive Commission (%)</label>
                                            <input
                                                type="number"
                                                max="100"
                                                step="0.1"
                                                className="w-full bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/10 transition-all font-bold px-4 h-12 text-sm outline-none"
                                                placeholder="0.0"
                                                value={formData.incentivePercentage}
                                                onChange={e => setFormData({ ...formData, incentivePercentage: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">System Access Role</label>
                                            <div className="flex gap-3">
                                                {['staff', 'admin'].map(r => (
                                                    <button
                                                        key={r}
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, role: r })}
                                                        className={`flex-1 h-12 rounded-2xl border-2 transition-all font-black uppercase text-[10px] tracking-widest ${formData.role === r ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20 scale-[1.02]' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}
                                                    >
                                                        {r}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={activeTab === 'access' ? 'block' : 'hidden'}>
                                <div className="space-y-4">
                                    {/* Copy Access Section */}
                                    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-4">
                                        <div className="flex-1 w-full">
                                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                                                <FiCopy className="text-primary" /> Copy Access From Existing Employee
                                            </label>
                                            <SearchableSelect
                                                options={[
                                                    { value: '', label: 'Select Employee to Copy From' },
                                                    ...users.filter(u => u.id !== editingId).map(u => ({
                                                        value: u.id,
                                                        label: `${u.name} (@${u.username})`
                                                    }))
                                                ]}
                                                value=""
                                                onChange={handleCopyAccess}
                                                placeholder="Search Employee..."
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={resetAccess}
                                            className="h-11 px-4 border-2 border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 rounded-xl transition-all flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest"
                                        >
                                            <FiReset /> Reset All
                                        </button>
                                    </div>

                                    <div className="bg-slate-50 p-5 rounded-xl border border-slate-100">
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                            <div className="w-1 h-3 rounded-full" style={{ backgroundColor: theme.primaryColor }}></div>
                                            Module Permissions
                                        </label>
                                        <div className="grid grid-cols-1 gap-4">
                                            {MENU_STRUCTURE.filter(group => canShowModule(group.title)).map(group => {
                                                const isGroupExpanded = expandedGroups.includes(group.title);
                                                
                                                // Determine current state
                                                const moduleSettings = formData.allowedModules && !Array.isArray(formData.allowedModules) 
                                                    ? (formData.allowedModules.moduleAccess?.[group.title] || 'NONE')
                                                    : (formData.allowedModules?.includes(group.title) ? 'FULL' : 'NONE');

                                                return (
                                                    <div key={group.title} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-50/50 border-b border-slate-100 gap-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-sm text-slate-400 group-hover:text-primary transition-colors">
                                                                    {group.icon && <group.icon />}
                                                                </div>
                                                                <div>
                                                                    <span className="font-black text-slate-700 text-xs uppercase tracking-wider">{group.title}</span>
                                                                    <p className="text-[9px] text-slate-400 font-medium">Control access levels for this module</p>
                                                                </div>
                                                            </div>

                                                            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-center">
                                                                {[
                                                                    { label: 'None', val: 'NONE', color: 'bg-white text-slate-400 shadow-sm' },
                                                                    { label: 'Custom', val: 'CUSTOM', color: 'bg-amber-500 text-white shadow-lg shadow-amber-200' },
                                                                    { label: 'Full', val: 'FULL', color: 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' }
                                                                ].map(state => (
                                                                    <button
                                                                        key={state.val}
                                                                        type="button"
                                                                        onClick={() => toggleModule(group.title, state.val)}
                                                                        className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${moduleSettings === state.val ? state.color : 'text-slate-400 hover:text-slate-600'}`}
                                                                    >
                                                                        {state.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                            
                                                            <button 
                                                                type="button"
                                                                onClick={() => toggleGroupExpand(group.title)}
                                                                className="absolute top-4 right-4 sm:relative sm:top-0 sm:right-0 p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-all"
                                                            >
                                                                {isGroupExpanded ? <FiChevronDown /> : <FiChevronRight />}
                                                            </button>
                                                        </div>

                                                        {isGroupExpanded && (
                                                            <div className="p-4 space-y-4 animate-in slide-in-from-top-2 duration-300">
                                                                {moduleSettings === 'FULL' && (
                                                                    <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center gap-3">
                                                                        <FiCheckCircle className="text-emerald-500" />
                                                                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-tight">Full access enabled. All sub-permissions are automatically granted.</span>
                                                                    </div>
                                                                )}
                                                                {moduleSettings === 'NONE' && (
                                                                    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-3 opacity-60">
                                                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
                                                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Access is restricted. Set to 'Custom' or 'Full' to enable features.</span>
                                                                    </div>
                                                                )}
                                                                
                                                                {(moduleSettings === 'CUSTOM' || moduleSettings === 'FULL') && group.subGroups && group.subGroups.map(subGroup => (
                                                                    <div key={subGroup.name} className={`space-y-2 border-l-2 pl-4 transition-all ${moduleSettings === 'FULL' ? 'opacity-40 border-slate-100' : 'border-primary/20'}`}>
                                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{subGroup.name}</span>
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                            {subGroup.items.filter(item => canShowModule(`${group.title}:${item.name}`)).map(item => {
                                                                                const permissionKey = `${group.title}:${item.name}`;
                                                                                const isFull = moduleSettings === 'FULL';
                                                                                
                                                                                // Robust selection check
                                                                                const isTrulySelected = isFull || (formData.allowedModules && !Array.isArray(formData.allowedModules) && formData.allowedModules.customPermissions?.includes(permissionKey));

                                                                                return (
                                                                                    <label key={permissionKey} className={`flex items-center gap-3 cursor-pointer p-2 rounded-xl transition-all ${isTrulySelected ? 'bg-primary/5' : 'hover:bg-slate-50'} ${isFull ? 'cursor-not-allowed' : ''}`}>
                                                                                        <div className="relative inline-flex items-center">
                                                                                            <input
                                                                                                type="checkbox"
                                                                                                checked={isTrulySelected}
                                                                                                onChange={() => !isFull && toggleModule(permissionKey)}
                                                                                                disabled={isFull}
                                                                                                className="sr-only peer"
                                                                                            />
                                                                                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all after:shadow-sm" style={isTrulySelected ? { backgroundColor: theme.primaryColor } : {}}></div>
                                                                                        </div>
                                                                                        <span className={`text-[11px] uppercase tracking-tight font-bold ${isTrulySelected ? 'text-slate-800' : 'text-slate-500'}`}>{item.name}</span>
                                                                                    </label>
                                                                                );
                                                                            })}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className={activeTab === 'salary' ? 'block' : 'hidden'}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex justify-between">
                                            Employee Code
                                            <div className="flex items-center gap-1 cursor-pointer select-none" onClick={() => setFormData({ ...formData, autoCode: !formData.autoCode, employeeCode: !formData.autoCode ? '' : formData.employeeCode })}>
                                                <div className={`w-3 h-3 rounded-full border-2 ${formData.autoCode ? 'bg-primary border-primary' : 'bg-white border-slate-300'}`}></div>
                                                <span className="text-[9px]">AUTO</span>
                                            </div>
                                        </label>
                                        <input
                                            disabled={formData.autoCode}
                                            className={`input w-full transition-all font-normal text-sm py-2.5 ${formData.autoCode ? 'bg-slate-100 text-slate-400 italic' : 'bg-slate-50 border-slate-100'}`}
                                            placeholder={formData.autoCode ? "Auto-generated" : "Custom Code"}
                                            value={formData.employeeCode}
                                            onChange={e => setFormData({ ...formData, employeeCode: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Designation</label>
                                        <SearchableSelect
                                            options={designations.map(d => ({ value: d.id, label: d.name }))}
                                            value={formData.designation}
                                            onChange={val => setFormData({ ...formData, designation: val })}
                                            placeholder="Select Designation"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Department</label>
                                        <SearchableSelect
                                            options={departments.map(d => ({ value: d.id, label: d.name }))}
                                            value={formData.department}
                                            onChange={val => setFormData({ ...formData, department: val })}
                                            placeholder="Select Department"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Joining Date</label>
                                        <input
                                            type="date"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.joiningDate}
                                            onChange={e => setFormData({ ...formData, joiningDate: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Date of Birth</label>
                                        <input
                                            type="date"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.dob}
                                            onChange={e => setFormData({ ...formData, dob: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Wedding Date</label>
                                        <input
                                            type="date"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.weddingDate}
                                            onChange={e => setFormData({ ...formData, weddingDate: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Basic Salary ({companyProfile?.currencySymbol || '₹'})</label>
                                        <input
                                            type="number"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.basicSalary}
                                            onChange={e => setFormData({ ...formData, basicSalary: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Weekly Off Day</label>
                                        <select
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.weekOffDay}
                                            onChange={e => setFormData({ ...formData, weekOffDay: parseInt(e.target.value) })}
                                        >
                                            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, i) => (
                                                <option key={i} value={i}>{day}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Experience (Years)</label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            placeholder="Total Exp in Years"
                                            value={formData.experienceYears}
                                            onChange={e => setFormData({ ...formData, experienceYears: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Employee Grade</label>
                                        <select
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.grade}
                                            onChange={e => setFormData({ ...formData, grade: parseInt(e.target.value) })}
                                        >
                                            {[1, 2, 3, 4, 5, 6, 7, 8].map(g => (
                                                <option key={g} value={g}>Grade {g}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">National ID</label>
                                        <input
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            placeholder="ID Number"
                                            value={formData.nationalId}
                                            onChange={e => setFormData({ ...formData, nationalId: e.target.value })}
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                                            <FiUser className="text-primary" /> Approval Manager
                                        </label>
                                        <SearchableSelect
                                            options={[
                                                { value: '', label: 'No Manager (Direct)' },
                                                ...users
                                                    .filter(u => u.id !== editingId) // Prevent self-assignment
                                                    .map(u => ({
                                                        value: u.id,
                                                        label: `${u.name} (${u.employeeProfile?.employeeCode || 'No Code'})`
                                                    }))
                                            ]}
                                            value={formData.approvalManagerId}
                                            onChange={val => setFormData({ ...formData, approvalManagerId: val })}
                                            placeholder="Select Approval Manager"
                                            className="!h-11 shadow-sm"
                                        />
                                        <p className="mt-1.5 text-[9px] text-slate-400 italic">
                                            This person will handle leave and attendance requests for this employee.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className={activeTab === 'bank' ? 'block' : 'hidden'}>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Bank Name</label>
                                        <input
                                            type="text"
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            value={formData.bankName}
                                            onChange={e => setFormData({ ...formData, bankName: e.target.value })}
                                            placeholder="e.g. HDFC Bank"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Account Number</label>
                                        <input
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            placeholder="1234567890"
                                            value={formData.accountNumber}
                                            onChange={e => setFormData({ ...formData, accountNumber: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">IFSC Code</label>
                                        <input
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            placeholder="HDFCC0001"
                                            value={formData.ifscCode}
                                            onChange={e => setFormData({ ...formData, ifscCode: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Branch Name</label>
                                        <input
                                            className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                                            placeholder="Branch Name"
                                            value={formData.branchName}
                                            onChange={e => setFormData({ ...formData, branchName: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className={activeTab === 'family' ? 'block' : 'hidden'}>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center mb-4">
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                                            <FiHeart className="text-red-500" /> Family Members
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, familyDetails: [...(formData.familyDetails || []), { name: '', relation: '', phone: '', dob: '' }] })}
                                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                                        >
                                            + Add Member
                                        </button>
                                    </div>

                                    {(formData.familyDetails || []).length === 0 ? (
                                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center">
                                            <FiUsers className="mx-auto text-slate-300 mb-2" size={32} />
                                            <p className="text-xs text-slate-400 font-medium tracking-tight">No family members added yet</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 thin-scrollbar">
                                            {(formData.familyDetails || []).map((member, idx) => (
                                                <div key={idx} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm relative group animate-in slide-in-from-top-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, familyDetails: formData.familyDetails.filter((_, i) => i !== idx) })}
                                                        className="absolute top-2 right-2 text-slate-300 hover:text-red-500 transition-colors"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Full Name</label>
                                                            <input
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={member.name}
                                                                onChange={e => {
                                                                    const newDetails = [...formData.familyDetails];
                                                                    newDetails[idx].name = e.target.value;
                                                                    setFormData({ ...formData, familyDetails: newDetails });
                                                                }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Relation</label>
                                                            <select
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={member.relation}
                                                                onChange={e => {
                                                                    const newDetails = [...formData.familyDetails];
                                                                    newDetails[idx].relation = e.target.value;
                                                                    setFormData({ ...formData, familyDetails: newDetails });
                                                                }}
                                                            >
                                                                <option value="">Select Relation</option>
                                                                <option value="Father">Father</option>
                                                                <option value="Mother">Mother</option>
                                                                <option value="Spouse">Spouse</option>
                                                                <option value="Son">Son</option>
                                                                <option value="Daughter">Daughter</option>
                                                                <option value="Brother">Brother</option>
                                                                <option value="Sister">Sister</option>
                                                            </select>
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Phone Number</label>
                                                            <input
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={member.phone}
                                                                onChange={e => {
                                                                    const newDetails = [...formData.familyDetails];
                                                                    newDetails[idx].phone = e.target.value;
                                                                    setFormData({ ...formData, familyDetails: newDetails });
                                                                }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Date of Birth</label>
                                                            <input
                                                                type="date"
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={member.dob}
                                                                onChange={e => {
                                                                    const newDetails = [...formData.familyDetails];
                                                                    newDetails[idx].dob = e.target.value;
                                                                    setFormData({ ...formData, familyDetails: newDetails });
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className={activeTab === 'documents' ? 'block' : 'hidden'}>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center mb-4">
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                                            <FiFileText className="text-blue-500" /> Documents & Attachments
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={() => setFormData({ ...formData, documents: [...(formData.documents || []), { type: '', number: '', expiry: '', fileUrl: '', fileName: '' }] })}
                                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
                                        >
                                            + Add Document
                                        </button>
                                    </div>

                                    {(formData.documents || []).length === 0 ? (
                                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center">
                                            <FiPaperclip className="mx-auto text-slate-300 mb-2" size={32} />
                                            <p className="text-xs text-slate-400 font-medium tracking-tight">No documents attached yet</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 thin-scrollbar">
                                            {(formData.documents || []).map((doc, idx) => (
                                                <div key={idx} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm relative group animate-in slide-in-from-top-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, documents: formData.documents.filter((_, i) => i !== idx) })}
                                                        className="absolute top-2 right-2 text-slate-300 hover:text-red-500 transition-colors"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Document Type</label>
                                                            <input
                                                                placeholder="e.g. Passport, PAN, Aadhaar..."
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={doc.type}
                                                                onChange={e => {
                                                                    const newDocs = [...formData.documents];
                                                                    newDocs[idx].type = e.target.value;
                                                                    setFormData({ ...formData, documents: newDocs });
                                                                }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Doc Number</label>
                                                            <input
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={doc.number}
                                                                onChange={e => {
                                                                    const newDocs = [...formData.documents];
                                                                    newDocs[idx].number = e.target.value;
                                                                    setFormData({ ...formData, documents: newDocs });
                                                                }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Expiry Date</label>
                                                            <input
                                                                type="date"
                                                                className="input w-full bg-slate-50 border-0 text-sm py-2"
                                                                value={doc.expiry}
                                                                onChange={e => {
                                                                    const newDocs = [...formData.documents];
                                                                    newDocs[idx].expiry = e.target.value;
                                                                    setFormData({ ...formData, documents: newDocs });
                                                                }}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Attachment</label>
                                                            <div className="flex gap-2">
                                                                {doc.fileUrl ? (
                                                                    <div className="flex flex-1 items-center justify-between bg-slate-100 px-3 py-1.5 rounded-lg text-xs">
                                                                        <span className="truncate font-medium">{doc.fileName || 'Document attached'}</span>
                                                                        <div className="flex gap-1">
                                                                            <a href={`${getServerUrl()}${doc.fileUrl}`} target="_blank" className="text-primary hover:text-primary-dark p-1 rounded-md hover:bg-white transition-all shadow-sm">
                                                                                <FiDownload size={14} />
                                                                            </a>
                                                                            <button type="button" onClick={() => {
                                                                                const newDocs = [...formData.documents];
                                                                                newDocs[idx].fileUrl = '';
                                                                                newDocs[idx].fileName = '';
                                                                                setFormData({ ...formData, documents: newDocs });
                                                                            }} className="text-red-400 hover:text-red-500 p-1 rounded-md hover:bg-white transition-all shadow-sm">
                                                                                <FiTrash2 size={14} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="flex-1">
                                                                        <label className="flex items-center justify-center gap-2 w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-lg text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all">
                                                                            <FiUpload size={12} /> Upload File
                                                                            <input
                                                                                type="file"
                                                                                className="hidden"
                                                                                onChange={async (e) => {
                                                                                    const file = e.target.files[0];
                                                                                    if (!file) return;
                                                                                    try {
                                                                                        const compressed = await compressImage(file);
                                                                                        const fData = new FormData();
                                                                                        fData.append('document', compressed);
                                                                                        const res = await api.post('/users/upload-document', fData, {
                                                                                            headers: { 'Content-Type': 'multipart/form-data' }
                                                                                        });
                                                                                        const newDocs = [...formData.documents];
                                                                                        newDocs[idx].fileUrl = res.data.fileUrl;
                                                                                        newDocs[idx].fileName = res.data.fileName;
                                                                                        setFormData({ ...formData, documents: newDocs });
                                                                                        toast.success('Document uploaded');
                                                                                    } catch (err) {
                                                                                        console.error('Doc upload error:', err);
                                                                                        if (!err.response) {
                                                                                            toast.error('Network Error: Doc upload failed before reaching server.');
                                                                                        } else {
                                                                                            toast.error('Upload failed');
                                                                                        }
                                                                                    }
                                                                                }}
                                                                            />
                                                                        </label>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="p-6 border-t border-slate-100 flex justify-end gap-3 bg-slate-50/30 flex-shrink-0">
                                <button
                                    type="button"
                                    onClick={() => { setShowModal(false); resetForm(); }}
                                    className="px-6 py-2.5 rounded-xl font-bold text-xs text-slate-400 hover:bg-slate-50 transition-all uppercase tracking-widest"
                                >
                                    Cancel
                                </button>

                                {currentStepIndex > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleBack}
                                        className="px-6 py-2.5 rounded-xl font-bold text-xs text-slate-400 hover:bg-slate-50 transition-all uppercase tracking-widest"
                                    >
                                        Back
                                    </button>
                                )}

                                <button
                                    type={currentStepIndex === wizardSteps.length - 1 ? "submit" : "button"}
                                    onClick={currentStepIndex === wizardSteps.length - 1 ? undefined : handleNext}
                                    className="px-8 py-2.5 rounded-xl font-bold text-xs text-white shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all uppercase tracking-widest flex items-center gap-2"
                                    style={{ backgroundColor: theme.primaryColor }}
                                >
                                    {currentStepIndex === wizardSteps.length - 1 ? (editingId ? "Update Profile" : "Create Employee") : "Next Step"}
                                    <FiArrowRight size={16} />
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* ID Card Preview Modal */}
            {selectedCardUser && (
                <UserIDCard
                    user={selectedCardUser}
                    branches={branches}
                    theme={theme}
                    onClose={() => setSelectedCardUser(null)}
                />
            )}
        </div>
);
}
