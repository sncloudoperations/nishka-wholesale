import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import api, { getServerUrl } from '@/lib/api';
import { MENU_STRUCTURE } from '@/lib/menuStructure';
import { useFullScreen } from '@/hooks/useFullScreen';
import { FiMaximize2, FiMinimize2, FiPlus, FiTrash2, FiUser, FiKey, FiEdit2, FiUpload, FiChevronDown, FiChevronRight, FiCheckCircle, FiSearch, FiGrid, FiList, FiFilter, FiBriefcase, FiMapPin, FiCalendar, FiUsers } from 'react-icons/fi';
import { useTheme } from '@/context/ThemeContext';
import { toast } from 'react-toastify';
import { formatDate } from '@/utils/dateUtils';
import SearchableSelect from '@/components/SearchableSelect';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import UserIDCard from '@/components/UserIDCard';
import { FiExternalLink, FiCopy, FiRefreshCw as FiReset } from 'react-icons/fi';
import { hasAccess } from '@/utils/permissionUtils';


export default function Users() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    username: '', name: '', password: '', role: 'staff', branchId: '', allowedModules: [], incentivePercentage: 0,
    designation: '', department: '', joiningDate: '', basicSalary: 0, labourRule: '', nationalId: '',
    employeeCode: '', bankName: '', accountNumber: '', ifscCode: '', branchName: '',
    terminalIds: [], dob: '', weddingDate: '',
    weekOffDay: 0,
    biometricId: '',
    autoCode: true
  });
  const [editingId, setEditingId] = useState(null);
  const [branches, setBranches] = useState([]);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [designations, setDesignations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [banks, setBanks] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const wizardSteps = ['general', 'access', 'salary', 'bank'];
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
        // Set default branch for new user if not already set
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
      console.error(err);
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const uploadUserImage = async (userId, file) => {
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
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
      username: '', name: '', password: '', role: 'staff', branchId: u?.branchId || '', allowedModules: [], incentivePercentage: 0,
      designation: '', department: '', joiningDate: '', basicSalary: 0, labourRule: '', nationalId: '',
      employeeCode: '', bankName: '', accountNumber: '', ifscCode: '', branchName: '',
      terminalIds: [], dob: '', weddingDate: '',
      weekOffDay: 0,
      biometricId: '',
      autoCode: true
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
        toast.success('User updated successfully');

        // Upload Image if selected
        if (imageFile) {
          await uploadUserImage(editingId, imageFile);
        }
      } else {
        const res = await api.post('/users', formData);
        savedUser = res.data.user;
        toast.success('User created successfully');

        // Upload Image if selected - use new user ID
        if (imageFile && savedUser?.id) {
          await uploadUserImage(savedUser.id, imageFile);
        }
      }
      setShowModal(false);
      resetForm();
      fetchUsers();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to save user');
    }
  };


  const openEditModal = (user) => {
    setEditingId(user.id);
    setFormData({
      username: user.username || '',
      name: user.name || '',
      password: '', // Password not editable here
      role: user.role,
      branchId: user.branchId || '',
      allowedModules: user.allowedModules || [],
      incentivePercentage: user.incentivePercentage || 0,
      designation: user.employeeProfile?.designationId || '',
      department: user.employeeProfile?.departmentId || '',
      joiningDate: user.employeeProfile?.joiningDate ? user.employeeProfile.joiningDate.split('T')[0] : '',
      basicSalary: user.employeeProfile?.basicSalary || 0,
      labourRule: user.employeeProfile?.labourRule || '',
      nationalId: user.employeeProfile?.nationalId || '',
      employeeCode: user.employeeProfile?.employeeCode || '',
      bankName: user.employeeProfile?.bankName || '',
      accountNumber: user.employeeProfile?.accountNumber || '',
      ifscCode: user.employeeProfile?.ifscCode || '',
      branchName: user.employeeProfile?.branchName || '',
      terminalIds: user.terminals?.map(t => t.id) || [],
      dob: user.employeeProfile?.dob ? user.employeeProfile.dob.split('T')[0] : '',
      weddingDate: user.employeeProfile?.weddingDate ? user.employeeProfile.weddingDate.split('T')[0] : '',
      weekOffDay: user.weekOffDay ?? 0,
      biometricId: user.employeeProfile?.biometricId || '',
      autoCode: !user.employeeProfile?.employeeCode
    });

    // Set preview image if exists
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
      `${action} User`,
      `Are you sure you want to ${action.toLowerCase()} this user?`
    );
    if (!result.isConfirmed) return;

    try {
      await api.patch(`/users/${user.id}/toggle-status`);
      toast.success(`User ${action.toLowerCase()}d successfully`);
      fetchUsers();
    } catch (err) {
      toast.error(`Failed to ${action.toLowerCase()} user`);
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
        'This will overwrite the current user\'s access permissions with the selected employee\'s permissions. Proceed?',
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
      toast.error('Failed to fetch user permissions');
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
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight italic">User Management</h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">Manage system access, roles and staff profiles</p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode('card')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'card' ? 'bg-white shadow-sm text-primary font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              style={viewMode === 'card' ? { color: theme.primaryColor } : {}}
            >
              <FiGrid size={18} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-primary font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              style={viewMode === 'list' ? { color: theme.primaryColor } : {}}
            >
              <FiList size={18} />
            </button>
          </div>
          <button className="btn text-white shadow-lg transition-transform active:scale-95 flex items-center gap-2 flex-1 md:flex-initial" style={{ backgroundColor: theme.primaryColor }} onClick={() => { resetForm(); setShowModal(true); }}>
            <FiPlus className="text-lg" /> Add User
          </button>
          <div className="w-px h-8 bg-slate-200 mx-2"></div>
          <button
            onClick={() => toggleFullScreen(moduleRef.current)}
            className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 rounded-xl transition-all shadow-sm group"
            title={isModuleFullscreen ? "Exit Module View" : "Module Focus View"}
          >
            {isModuleFullscreen ? <FiMinimize2 size={20} /> : <FiMaximize2 size={20} />}
          </button>
        </div>
      </div>

      {/* Main Content Area with Scroll */}
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-6">
        {/* Filter Bar */}
        <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center gap-4 sticky top-0 z-20">
          <div className="flex-1 min-w-[300px] relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, username or employee code..."
              className="w-full pl-10 pr-4 h-11 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm"
              style={{ '--tw-ring-color': `${theme.primaryColor}20`, '--tw-border-opacity': '1' }}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="w-48 relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiBriefcase size={16} />
            </div>
            <select
              className="w-full pl-10 pr-10 h-11 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none appearance-none shadow-sm cursor-pointer hover:border-slate-300 transition-all"
              value={filterRole}
              onChange={e => setFilterRole(e.target.value)}
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiChevronDown size={16} />
            </div>
          </div>

          <div className="w-48 relative">
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiMapPin size={16} />
            </div>
            <select
              className="w-full pl-10 pr-10 h-11 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none appearance-none shadow-sm cursor-pointer hover:border-slate-300 transition-all"
              value={filterBranch}
              onChange={e => setFilterBranch(e.target.value)}
            >
              <option value="all">All Branches</option>
              <option value="global">Global (Head Office)</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              <FiChevronDown size={16} />
            </div>
          </div>
        </div>

        {viewMode === 'card' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredUsers.map(user => {
              const branchName = branches.find(b => b.id === user.branchId)?.name || 'Global / Head Office';
              const designation = user.employeeProfile?.designation?.name;
              const department = user.employeeProfile?.department?.name;
              const biometricId = user.employeeProfile?.biometricId;
              const isExpanded = expandedCards.includes(user.id);

              return (
                <div key={user.id} className="bg-white rounded-[1.5rem] shadow-md border border-slate-100 hover:shadow-xl transition-all duration-300 group relative flex flex-col h-fit overflow-hidden">
                  {/* Top Branding Stripe */}
                  <div className="h-16 w-full relative -z-0" style={{ backgroundColor: theme.primaryColor }}>
                    <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-white via-transparent to-transparent"></div>
                  </div>

                  {/* Status Badges */}
                  <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5 z-10">
                    <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest shadow-sm ${user.isActive ? 'bg-white/20 text-white backdrop-blur-md' : 'bg-slate-200 text-slate-500'}`}>
                      {user.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Profile Section */}
                  <div className="relative z-10 flex flex-col items-center -mt-10 mb-4 px-4">
                    <div className="relative">
                      <div className="w-32 h-32 rounded-3xl border-[6px] border-white shadow-xl group-hover:scale-105 transition-all duration-500 overflow-hidden bg-slate-100 flex items-center justify-center ring-1 ring-slate-100 group-hover:rotate-3">
                        {user.profileImage ? (
                          <img
                            src={`${getServerUrl()}${user.profileImage}`}
                            alt={user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <FiUser size={48} className="text-slate-300" />
                        )}
                      </div>
                      {biometricId && (
                        <div className="absolute bottom-0 right-0 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg border border-slate-100" title={`Biometric ID: ${biometricId}`}>
                          <FiKey size={14} style={{ color: theme.primaryColor }} />
                        </div>
                      )}
                    </div>

                    <div className="mt-3 text-center">
                      <h3 className="font-black text-slate-800 text-base tracking-tight leading-tight uppercase">{user.name || 'No Name'}</h3>
                      <div className="flex items-center justify-center gap-2 mt-1">
                        <span className="text-[10px] font-bold text-slate-400 font-mono">@{user.username}</span>
                        {user.employeeProfile?.employeeCode && (
                          <>
                            <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                            <span className="text-[10px] font-black tracking-widest text-primary uppercase" style={{ color: theme.primaryColor }}>{user.employeeProfile.employeeCode}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Info Grid */}
                  <div className="px-5 pb-5 space-y-3">
                    <div className="flex items-center gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                      <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm">
                        <FiMapPin size={14} style={{ color: theme.primaryColor }} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Primary Branch</p>
                        <p className="text-[11px] font-bold text-slate-700 truncate">{branchName}</p>
                      </div>
                    </div>

                    {/* Expandable Section */}
                    {isExpanded && (
                      <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex items-center gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm">
                            <FiBriefcase size={14} style={{ color: theme.primaryColor }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Designation</p>
                            <p className="text-[11px] font-bold text-slate-700 truncate">{designation || 'Not Set'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm">
                            <FiUsers size={14} style={{ color: theme.primaryColor }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Department</p>
                            <p className="text-[11px] font-bold text-slate-700 truncate">{department || 'Not Set'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400 shadow-sm">
                            <FiCalendar size={14} style={{ color: theme.primaryColor }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Joined Date</p>
                            <p className="text-[11px] font-bold text-slate-700 truncate">
                              {user.employeeProfile?.joiningDate ? formatDate(user.employeeProfile.joiningDate) : 'Not Added'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expand Toggle */}
                    <button
                      onClick={() => toggleCardExpand(user.id)}
                      className="w-full py-1.5 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                    >
                      {isExpanded ? 'Show Less' : 'More Details'}
                      <FiChevronDown className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>

                    {/* Card Actions Footer */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handlePushToDevice(user.id, user.name)}
                          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${user.employeeProfile?.employeeCode
                            ? "bg-slate-50 text-slate-400 hover:bg-emerald-500 hover:text-white shadow-sm"
                            : "bg-slate-50 text-slate-200 cursor-not-allowed"
                            }`}
                          title="Sync Biometric"
                          disabled={!user.employeeProfile?.employeeCode}
                        >
                          <FiUpload size={16} />
                        </button>
                        <button
                          onClick={() => openEditModal(user)}
                          className="w-9 h-9 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center hover:bg-white hover:shadow-md transition-all border border-transparent hover:border-slate-100"
                        >
                          <FiEdit2 size={16} />
                        </button>
                        <button
                          onClick={() => setSelectedCardUser(user)}
                          className="p-2 aspect-square rounded-xl bg-slate-50 text-slate-400 hover:text-white flex items-center justify-center transition-all border border-transparent hover:border-slate-100"
                          style={{ '--hover-bg': theme.primaryColor }}
                          onMouseEnter={e => e.currentTarget.style.backgroundColor = theme.primaryColor}
                          onMouseLeave={e => e.currentTarget.style.backgroundColor = ''}
                          title="Professional ID Card"
                        >
                          <FiExternalLink size={16} />
                        </button>
                      </div>
                      <button
                        onClick={() => handleToggleStatus(user)}
                        className={`px-3 py-1.5 rounded-xl text-[9px] font-black tracking-widest uppercase transition-all ${user.isActive
                          ? 'bg-red-50 text-red-500 hover:bg-red-500 hover:text-white'
                          : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white'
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
        <div className="card border-0 shadow-lg overflow-hidden rounded-[2rem]">
          <div className="table-container">
            <table className="table-modern">
              <thead>
                <tr>
                  <th>User</th>
                  <th>EMP CODE</th>
                  <th>Branch</th>
                  <th>Role</th>
                  <th>Designation</th>
                  <th>Department</th>
                  <th>Terminals</th>
                  <th>Joined Date</th>
                  <th>DOB</th>
                  <th>Wedding Date</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(user => (
                  <tr key={user.id}>
                    <td className="font-medium text-slate-700">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 overflow-hidden border border-slate-200">
                          {user.profileImage ? (
                            <img
                              src={user.profileImage ? `${getServerUrl()}${user.profileImage}` : '/default-avatar.png'}
                              alt={user.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FiUser />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">{user.name || 'No Name'}</div>
                          <div className="text-[10px] text-slate-400 font-mono tracking-tighter">@{user.username}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                        {user.employeeProfile?.employeeCode || '-'}
                      </span>
                    </td>
                    <td>
                      <span className="text-sm text-slate-600">
                        {branches.find(b => b.id === user.branchId)?.name || 'Global'}
                      </span>
                    </td>
                    <td>
                      <span className={`px-2 py-1 rounded text-xs font-medium uppercase ${user.role === 'admin' ? 'bg-purple-50 text-purple-600' : 'bg-slate-100 text-slate-600'}`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="text-slate-600">
                      {user.employeeProfile?.designation?.name ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                          {user.employeeProfile.designation.name}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="text-slate-600">
                      {user.employeeProfile?.department?.name ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100">
                          {user.employeeProfile.department.name}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {user.terminals && user.terminals.map(t => (
                          <span key={t.id} className="px-2 py-0.5 bg-green-50 text-green-600 text-[10px] rounded border border-green-100 font-bold">{t.name}</span>
                        ))}
                        {(!user.terminals || user.terminals.length === 0) && <span className="text-slate-400 text-xs">-</span>}
                      </div>
                    </td>
                    <td className="text-slate-500">
                      {formatDate(user.employeeProfile?.joiningDate)}
                    </td>
                    <td className="text-slate-500">
                      {formatDate(user.employeeProfile?.dob)}
                    </td>
                    <td className="text-slate-500">
                      {formatDate(user.employeeProfile?.weddingDate)}
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handlePushToDevice(user.id, user.name)}
                          className={`p-2 rounded-lg transition-colors ${user.employeeProfile?.employeeCode
                            ? "text-emerald-500 hover:bg-emerald-50"
                            : "text-slate-300 cursor-not-allowed"
                            }`}
                          title={user.employeeProfile?.employeeCode ? "Push to Biometric Machine" : "Employee Code Required"}
                          disabled={!user.employeeProfile?.employeeCode}
                        >
                          <FiUpload />
                        </button>
                        <button
                          onClick={() => openEditModal(user)}
                          className="p-2 text-slate-400 hover:bg-slate-50 rounded-lg transition-colors"
                          style={{ '--hover-color': theme.primaryColor }}
                          onMouseEnter={e => e.currentTarget.style.color = theme.primaryColor}
                          onMouseLeave={e => e.currentTarget.style.color = ''}
                          title="Edit User"
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(user)}
                          className={`p-2 rounded-lg transition-colors ${user.isActive ? 'text-slate-400 hover:text-red-500 hover:bg-red-50' : 'text-emerald-500 hover:bg-emerald-50'}`}
                          title={user.isActive ? "Deactivate User" : "Activate User"}
                        >
                          {user.isActive ? <FiTrash2 /> : <FiCheckCircle />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && !loading && (
                  <tr><td colSpan="11" className="text-center py-12 text-slate-400">No users found matching your filters</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>

    {/* Add User Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 text-left">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/30 flex-shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight">{editingId ? 'Edit User' : 'Add New User'}</h2>
                <p className="text-slate-500 text-[11px] font-medium mt-0.5 uppercase tracking-wider">{editingId ? 'Modify existing account' : 'Setup system access for staff'}</p>
              </div>
              <button onClick={() => { setShowModal(false); resetForm(); }} className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-slate-100 text-slate-400 hover:text-red-500 hover:border-red-100 transition-all">
                <FiPlus className="rotate-45 text-xl" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col h-full">
              {/* Wizard Progress Indicator */}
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
                  {/* Connection Lines */}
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

              {/* General Tab */}
              <div className={activeTab === 'general' ? 'block' : 'hidden'}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">

                  {/* Profile Image Section */}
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
                          className="input w-full bg-slate-50 border-slate-100 focus:bg-white focus:ring-2 transition-all font-normal py-2.5 text-sm"
                          style={{ '--tw-ring-color': `${theme.primaryColor}20` }}
                          placeholder="••••••••"
                          value={formData.password}
                          onChange={e => setFormData({ ...formData, password: e.target.value })}
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Assigned Branch</label>
                      <SearchableSelect
                        options={[{ value: '', label: 'Global / No Branch' }, ...branches.map(b => ({ value: b.id, label: b.name }))]}
                        value={formData.branchId}
                        onChange={val => setFormData({ ...formData, branchId: val })}
                        placeholder="Select Branch"
                        disabled={JSON.parse(localStorage.getItem('user'))?.role !== 'admin'}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Incentive (%)</label>
                      <input
                        type="number"
                        max="100"
                        step="0.1"
                        className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal py-2.5 text-sm"
                        placeholder="e.g. 5"
                        value={formData.incentivePercentage}
                        onChange={e => setFormData({ ...formData, incentivePercentage: e.target.value })}
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">System Role</label>
                      <div className="flex gap-2">
                        {['staff', 'admin'].map(r => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setFormData({ ...formData, role: r })}
                            className={`flex-1 py-2 px-3 rounded-lg border transition-all font-bold uppercase text-[9px] tracking-widest ${formData.role === r ? 'border-transparent' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                            style={formData.role === r ? { backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor, borderColor: theme.primaryColor } : {}}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Access Tab */}
              <div className={activeTab === 'access' ? 'block' : 'hidden'}>
                                <div className="space-y-4 text-left">
                                  {/* Copy Access Section */}
                                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-4">
                                      <div className="flex-1 w-full text-left">
                                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-2">
                                              <FiCopy className="text-primary" /> Copy Access From Existing User
                                          </label>
                                          <SearchableSelect
                                              options={[
                                                  { value: '', label: 'Select User to Copy From' },
                                                  ...users.filter(u => u.id !== editingId).map(u => ({
                                                      value: u.id,
                                                      label: `${u.name} (@${u.username})`
                                                  }))
                                              ]}
                                              value=""
                                              onChange={handleCopyAccess}
                                              placeholder="Search User..."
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
                                                  : (Array.isArray(formData.allowedModules) && formData.allowedModules.includes(group.title) ? 'FULL' : 'NONE');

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
                                                              className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-all"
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

                  {/* Terminal Selection */}
                  <div className="mt-4 bg-white p-3 rounded-lg border border-slate-200">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <div className="w-1 h-3 bg-green-500 rounded-full"></div>
                      Authorized Terminals
                    </label>
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-2">
                      {terminals.filter(t =>
                        t.isActive &&
                        (!formData.branchId || t.branchId === parseInt(formData.branchId))
                      ).map(t => (
                        <label key={t.id} className={`flex items-center gap-3 p-2 rounded-lg border transition-all cursor-pointer ${formData.terminalIds?.includes(t.id) ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-100'}`}>
                          <input
                            type="checkbox"
                            className="accent-green-500"
                            checked={formData.terminalIds?.includes(t.id)}
                            onChange={(e) => {
                              const current = formData.terminalIds || [];
                              if (e.target.checked) {
                                setFormData({ ...formData, terminalIds: [...current, t.id] });
                              } else {
                                setFormData({ ...formData, terminalIds: current.filter(id => id !== t.id) });
                              }
                            }}
                          />
                          <div>
                            <div className={`text-xs font-bold ${formData.terminalIds?.includes(t.id) ? 'text-green-700' : 'text-slate-600'}`}>{t.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{t.terminalCode}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

              {/* Salary & Labour Tab */}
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
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                      {companyProfile?.country === 'India' ? 'Labour Rule (ESI/PF)' :
                        companyProfile?.country === 'UAE' ? 'Labour Rule (WPS/MOL)' : 'Labour Rule'}
                    </label>
                    <input
                      className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                      placeholder="e.g. Category A"
                      value={formData.labourRule}
                      onChange={e => setFormData({ ...formData, labourRule: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                      {companyProfile?.country === 'India' ? 'Aadhar / PAN' :
                        companyProfile?.country === 'UAE' ? 'Emirates ID / Labor Card' : 'National ID'}
                    </label>
                    <input
                      className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                      placeholder="ID Number"
                      value={formData.nationalId}
                      onChange={e => setFormData({ ...formData, nationalId: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Weekly Off Day</label>
                    <SearchableSelect
                      options={[
                        { value: 0, label: 'Sunday' },
                        { value: 1, label: 'Monday' },
                        { value: 2, label: 'Tuesday' },
                        { value: 3, label: 'Wednesday' },
                        { value: 4, label: 'Thursday' },
                        { value: 5, label: 'Friday' },
                        { value: 6, label: 'Saturday' }
                      ]}
                      value={formData.weekOffDay}
                      onChange={val => setFormData({ ...formData, weekOffDay: val })}
                      placeholder="Select Week Off"
                    />
                  </div>
                </div>
              </div>

              {/* Bank Details Tab */}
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
                      className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5 font-mono"
                      placeholder="1234567890"
                      value={formData.accountNumber}
                      onChange={e => setFormData({ ...formData, accountNumber: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">IFSC / Routing Code</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5 uppercase font-mono"
                      placeholder="HDFC0001234"
                      value={formData.ifscCode}
                      onChange={e => setFormData({ ...formData, ifscCode: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Bank Branch</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-100 focus:bg-white transition-all font-normal text-sm py-2.5"
                      placeholder="Branch Name"
                      value={formData.branchName}
                      onChange={e => setFormData({ ...formData, branchName: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Wizard Footer */}
              <div className="p-6 border-t border-slate-100 bg-slate-50/30 flex items-center gap-3 mt-auto flex-shrink-0">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider text-slate-400 hover:bg-white hover:text-slate-600 transition-all border border-transparent hover:border-slate-200"
                >
                  Cancel
                </button>

                <div className="flex-1"></div>

                {currentStepIndex > 0 && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="px-6 py-3 border-2 rounded-xl font-black transition-all uppercase tracking-widest text-[11px] flex items-center gap-2"
                    style={{ borderColor: theme.primaryColor, color: theme.primaryColor }}
                  >
                    Back
                  </button>
                )}

                {currentStepIndex < wizardSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="px-8 py-3 text-white rounded-xl font-black transition-all shadow-lg hover:-translate-y-0.5 active:scale-95 uppercase tracking-widest text-[11px] flex items-center gap-2"
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}30` }}
                  >
                    Next Step
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="px-8 py-3 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center gap-2 text-xs uppercase tracking-wider"
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}50` }}
                  >
                    <FiCheckCircle size={16} /> {editingId ? 'Update User' : 'Create Account'}
                  </button>
                )}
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
