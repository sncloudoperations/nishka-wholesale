import { useState, useEffect, useRef } from 'react';
import { useFullScreen } from '@/hooks/useFullScreen';
import { useTheme } from '@/context/ThemeContext';
import api from '@/lib/api';
import { 
  FiPlus, FiEdit2, FiMapPin, FiPhone, FiMail, FiCalendar, FiDollarSign, FiClock, FiHash, FiCreditCard,
  FiShoppingBag, FiTruck, FiArrowDownLeft, FiArrowUpRight, FiRefreshCw, FiFileText, 
  FiTrendingDown, FiTrendingUp, FiClipboard, FiList, FiCheck, FiInfo, FiSave, FiChevronDown, FiChevronUp, FiArrowRight, FiArrowLeft, FiGlobe, FiMaximize2, FiMinimize2, FiSearch,
  FiUsers, FiGrid, FiTable, FiMoreVertical, FiEye, FiActivity
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import BranchIntegrations from '@/components/BranchIntegrations';

const VOUCHER_CONFIG = {
  SALES: { icon: FiShoppingBag, color: 'text-blue-500', bg: 'bg-blue-50' },
  PURCHASE: { icon: FiTruck, color: 'text-orange-500', bg: 'bg-orange-50' },
  RECEIPT: { icon: FiArrowDownLeft, color: 'text-green-500', bg: 'bg-green-50' },
  PAYMENT: { icon: FiArrowUpRight, color: 'text-red-500', bg: 'bg-red-50' },
  CONTRA: { icon: FiRefreshCw, color: 'text-purple-500', bg: 'bg-purple-50' },
  JOURNAL: { icon: FiFileText, color: 'text-slate-500', bg: 'bg-slate-50' },
  DEBIT_NOTE: { icon: FiTrendingDown, color: 'text-amber-500', bg: 'bg-amber-50' },
  CREDIT_NOTE: { icon: FiTrendingUp, color: 'text-cyan-500', bg: 'bg-cyan-50' },
  APPROVAL_ISSUE: { icon: FiClipboard, color: 'text-indigo-500', bg: 'bg-indigo-50' },
  APPROVAL_RECEIPT: { icon: FiList, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  OLDGOLD_SALE: { icon: FiDollarSign, color: 'text-teal-500', bg: 'bg-teal-50' },
};

const VOUCHER_TYPES = Object.keys(VOUCHER_CONFIG);

function VoucherSequences({ branchId }) {
  const { theme } = useTheme();
  const [sequences, setSequences] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedTypes, setExpandedTypes] = useState([]);
  const [isSectionVisible, setIsSectionVisible] = useState(true);

  useEffect(() => {
    fetchSequences();
  }, [branchId]);

  const fetchSequences = async () => {
    try {
      const { data } = await api.get(`/voucher-sequences/${branchId}`);
      const seqMap = {};
      data.forEach(seq => {
        seqMap[seq.type] = seq;
      });
      setSequences(seqMap);
    } catch (err) {
      console.error('Failed to fetch sequences', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (type) => {
    setExpandedTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]);
  };

  const handleExpandAll = () => setExpandedTypes(VOUCHER_TYPES);
  const handleCollapseAll = () => setExpandedTypes([]);

  const handleUpdate = async (type, data) => {
    try {
      await api.put(`/voucher-sequences/${branchId}`, { type, ...data });
      toast.success(`${type.replace('_', ' ')} updated successfully`);
      fetchSequences();
    } catch (err) {
      toast.error('Failed to update sequence');
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center py-20 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 mb-4" style={{ borderBottomColor: theme.primaryColor }}></div>
      <p className="text-slate-500 font-medium">Loading configuration...</p>
    </div>
  );

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex items-center justify-between gap-3 mb-2 px-2 hover:bg-slate-50 transition-all rounded-xl p-2 cursor-pointer group" onClick={() => setIsSectionVisible(!isSectionVisible)}>
        <div className="flex items-center gap-3">
          <div className={`h-8 w-1 rounded-full transition-all duration-300 ${isSectionVisible ? '' : 'bg-slate-300'}`} style={isSectionVisible ? { backgroundColor: theme.primaryColor } : {}}></div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-tighter">Voucher Numbering</h3>
              {isSectionVisible ? <FiChevronUp style={{ color: theme.primaryColor }} /> : <FiChevronDown className="text-slate-400" />}
            </div>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
              {isSectionVisible ? 'Click to hide all document types' : 'Click to show available types'}
            </p>
          </div>
        </div>
        {isSectionVisible && (
          <div className="flex gap-2" onClick={e => e.stopPropagation()}>
            <button 
              type="button" 
              onClick={handleExpandAll}
              className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-white text-slate-400 transition-all border border-slate-100 shadow-sm"
              onMouseEnter={e => { e.target.style.backgroundColor = `${theme.primaryColor}1a`; e.target.style.color = theme.primaryColor; }}
              onMouseLeave={e => { e.target.style.backgroundColor = 'white'; e.target.style.color = '#94a3b8'; }}
            >
              Expand All
            </button>
            <button 
              type="button" 
              onClick={handleCollapseAll}
              className="text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-white text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all border border-slate-100 shadow-sm"
            >
              Collapse All
            </button>
          </div>
        )}
      </div>

      {isSectionVisible && (
        <>
          <div className="space-y-2 animate-in fade-in zoom-in-95 duration-300">
            {VOUCHER_TYPES.map((type, idx) => (
              <SequenceRow
                key={type}
                type={type}
                index={idx}
                config={VOUCHER_CONFIG[type] || { icon: FiFileText, color: 'text-slate-400', bg: 'bg-slate-50' }}
                data={sequences[type] || {}}
                isExpanded={expandedTypes.includes(type)}
                onToggle={() => handleToggle(type)}
                onSave={(data) => handleUpdate(type, data)}
              />
            ))}
          </div>
          
          <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl border border-blue-100">
            <FiInfo className="text-blue-500" />
            <p className="text-[10px] text-blue-700 font-medium leading-relaxed">
              <strong>Tip:</strong> Prefixes are automatically capitalized. You can toggle the inclusion of the Financial Year and set the starting sequence number for each branch.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function SequenceRow({ type, data, onSave, config, index, isExpanded, onToggle }) {
  const { theme } = useTheme();
  const [localData, setLocalData] = useState({
    prefix: '',
    separator: '/',
    currentSequence: 0,
    padding: 4,
    includeFiscalYear: true,
    suffix: '',
    ...data
  });

  const [isChanged, setIsChanged] = useState(false);

  useEffect(() => {
    if (data.id) setLocalData({ ...localData, ...data });
  }, [data]);

  const handleChange = (field, value) => {
    setLocalData(prev => ({ ...prev, [field]: value }));
    setIsChanged(true);
  };

  const Icon = config.icon;

  return (
    <div className={`bg-white rounded-xl border border-slate-200 overflow-hidden transition-all duration-300 ${isExpanded ? 'shadow-lg' : 'hover:border-slate-300'}`} style={isExpanded ? { ringColor: `${theme.primaryColor}33`, ringWidth: '2px' } : {}}>
      <div 
        onClick={onToggle}
        className="px-4 py-2.5 flex items-center justify-between cursor-pointer group"
      >
        <div className="flex items-center gap-4">
          <div className={`p-2 rounded-xl ${config.bg} ${config.color} shadow-sm group-hover:scale-110 transition-transform`}>
            <Icon className="text-sm" />
          </div>
          <div>
            <span className="text-xs font-black text-slate-700 uppercase tracking-tighter block">{type.replace('_', ' ')}</span>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Document Sequence</span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:block">
            <div className="bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg text-slate-500 font-mono text-[10px] font-bold tracking-tight flex items-center gap-1">
              <span style={{ color: `${theme.primaryColor}99` }}>{localData.prefix || '---'}</span>
              <span className="text-slate-300">{localData.separator}</span>
              {localData.includeFiscalYear && <><span className="text-slate-400">24-25</span><span className="text-slate-300">{localData.separator}</span></>}
              <span className="text-slate-800">{'1'.padStart(localData.padding, '0')}</span>
            </div>
          </div>
          <div className="text-slate-400 transition-colors" style={isExpanded ? { color: theme.primaryColor } : {}}>
            {isExpanded ? <FiChevronUp /> : <FiChevronDown />}
          </div>
        </div>
      </div>

      <div className={`px-4 overflow-hidden transition-all duration-500 ease-in-out ${isExpanded ? 'max-h-[300px] border-t border-slate-100 pb-4 pt-6' : 'max-h-0'}`}>
        <div className="flex flex-wrap items-end gap-3 md:gap-4">
          {/* Prefix */}
          <div className="flex flex-col gap-1 flex-1 min-w-[100px]">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest pl-1">Prefix</label>
            <input
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black outline-none transition-all font-mono uppercase"
              onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `2px ${theme.primaryColor}33`; e.target.style.backgroundColor = '#fff'; }}
              onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.ring = 'none'; e.target.style.backgroundColor = '#f8fafc'; }}
              value={localData.prefix}
              placeholder={type.substring(0, 3)}
              onChange={(e) => handleChange('prefix', e.target.value.toUpperCase())}
            />
          </div>
          {/* Separator */}
          <div className="flex flex-col gap-1 w-12">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Sep</label>
            <input
              className="w-full px-1 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-center outline-none transition-all font-mono"
              onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `2px ${theme.primaryColor}33`; e.target.style.backgroundColor = '#fff'; }}
              onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.ring = 'none'; e.target.style.backgroundColor = '#f8fafc'; }}
              value={localData.separator}
              onChange={(e) => handleChange('separator', e.target.value)}
              maxLength={1}
            />
          </div>
          {/* Start No */}
          <div className="flex flex-col gap-1 w-20">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Start At</label>
            <input
              type="number"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-center outline-none transition-all font-mono"
              onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `2px ${theme.primaryColor}33`; e.target.style.backgroundColor = '#fff'; }}
              onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.ring = 'none'; e.target.style.backgroundColor = '#f8fafc'; }}
              value={localData.currentSequence}
              onChange={(e) => handleChange('currentSequence', e.target.value)}
            />
          </div>
          {/* Padding */}
          <div className="flex flex-col gap-1 w-16">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Padding</label>
            <input
              type="number"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-center outline-none transition-all font-mono"
              onFocus={(e) => { e.target.style.borderColor = theme.primaryColor; e.target.style.ring = `2px ${theme.primaryColor}33`; e.target.style.backgroundColor = '#fff'; }}
              onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.ring = 'none'; e.target.style.backgroundColor = '#f8fafc'; }}
              value={localData.padding}
              onChange={(e) => handleChange('padding', e.target.value)}
              min={1} max={10}
            />
          </div>
          {/* Incl Year */}
          <div className="flex flex-col gap-1 items-center pb-0.5">
            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Fiscal Yr</label>
            <button
              type="button"
              onClick={() => handleChange('includeFiscalYear', !localData.includeFiscalYear)}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all ${localData.includeFiscalYear ? 'text-white shadow-lg' : 'bg-slate-100 border-slate-200 text-slate-400'}`}
              style={localData.includeFiscalYear ? { backgroundColor: theme.primaryColor, borderColor: theme.primaryColor } : {}}
            >
              <FiCheck className={localData.includeFiscalYear ? 'opacity-100' : 'opacity-0'} />
            </button>
          </div>

          <div className="flex-1 min-w-[150px] flex items-end">
            <button
              type="button"
              disabled={!isChanged}
              onClick={() => {
                onSave(localData);
                setIsChanged(false);
              }}
              className={`w-full py-2 px-4 rounded-lg text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${isChanged ? 'bg-slate-900 text-white shadow-xl hover:scale-[1.02] active:scale-95' : 'bg-slate-100 text-slate-400 opacity-50'}`}
            >
              <FiSave className={isChanged ? 'animate-pulse' : ''} />
              {isChanged ? 'Save Changes' : 'All Set'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BranchStaffPopup({ isOpen, onClose, branch, staff, loading, searchTerm, onSearchChange }) {
  const { theme } = useTheme();
  
  if (!isOpen) return null;

  const filteredStaff = staff.filter(user => 
    user.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.role?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.employeeProfile?.designation?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.employeeProfile?.department?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.employeeProfile?.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor }}>
              <FiUsers size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight uppercase leading-none">{branch.name}</h2>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Branch Staff & Administration</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl transition-colors">
            <FiPlus className="rotate-45 text-2xl text-slate-400" />
          </button>
        </div>

        <div className="p-4 bg-slate-50/50 border-b border-slate-100">
          <div className="relative group">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input 
              type="text"
              placeholder="Search by name, role, designation or department..."
              className="w-full bg-white border border-slate-200 rounded-2xl py-3 pl-11 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all shadow-sm outline-none"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 mb-4" style={{ borderBottomColor: theme.primaryColor }}></div>
              <p className="text-slate-500 font-medium">Fetching team details...</p>
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <FiUsers className="text-slate-300" size={32} />
              </div>
              <p className="text-slate-400 text-sm">No staff members found matching your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredStaff.map((user) => (
                <div key={user.id} className="group p-4 bg-white border border-slate-100 rounded-2xl hover:border-primary/20 hover:shadow-md transition-all flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      {user.profileImage ? (
                        <img src={process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL}${user.profileImage}` : user.profileImage} 
                             className="w-12 h-12 rounded-xl object-cover border-2 border-slate-50" alt={user.name} />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 font-bold text-lg">
                          {user.name?.charAt(0) || 'U'}
                        </div>
                      )}
                      <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${user.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{user.name}</h4>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500 font-bold uppercase tracking-tight">
                        <span className={user.role === 'admin' ? 'text-purple-600' : 'text-blue-600'}>{user.role}</span>
                        {user.employeeProfile?.designation?.name && (
                          <>
                            <span className="text-slate-300 text-xs">•</span>
                            <span>{user.employeeProfile.designation.name}</span>
                          </>
                        )}
                        {user.employeeProfile?.department?.name && (
                          <>
                            <span className="text-slate-300 text-xs">•</span>
                            <span>{user.employeeProfile.department.name}</span>
                          </>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium mt-0.5">@{user.username}</div>
                      <div className="flex items-center gap-3 mt-1.5">
                        {user.employeeProfile?.email && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-500">
                            <FiMail size={10} className="text-slate-400" />
                            {user.employeeProfile.email}
                          </div>
                        )}
                        {user.employeeProfile?.phone && (
                          <div className="flex items-center gap-1 text-[10px] text-slate-500">
                            <FiPhone size={10} className="text-slate-400" />
                            {user.employeeProfile.phone}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-block ${user.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                      {user.isActive ? 'Active' : 'Offline'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          <span>Total Team Size: {staff.length}</span>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>{staff.filter(u => u.isActive).length} Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Branches() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [branches, setBranches] = useState([]);
  const [banks, setBanks] = useState([]);
  const [states, setStates] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [calculationProfiles, setCalculationProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [currentStep, setCurrentStep] = useState(0); // 0: Basic, 1: Config, 2: Sequences
  const [formData, setFormData] = useState({
    cashLimit: '', refundLimit: '', state: '', country: 'India', currencySymbol: '₹', defaultBankId: '', gstin: '', currentFinancialYearId: '', calculationProfileId: '', billDate: new Date().toISOString().split('T')[0],
    ownGoldCashPercent: '', otherGoldCashPercent: '', finessDeductPercent: '',
    insuranceLimit: '', barcodePrinter: '', invoiceTemplate: 'sales_invoice', insuranceLogo: null, insuranceLogoUrl: '',
    planetTaxEnabled: false,
    oldAutoCalculation: false
  });
  const [editingId, setEditingId] = useState(null);
  const [expandedBranches, setExpandedBranches] = useState({});
  const [user, setUser] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // New Enhanced Features States
  const [viewType, setViewType] = useState('card'); // 'card' or 'table'
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [selectedBranchForStaff, setSelectedBranchForStaff] = useState(null);
  const [branchStaff, setBranchStaff] = useState([]);
  const [staffSearchTerm, setStaffSearchTerm] = useState('');
  const [staffLoading, setStaffLoading] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    fetchBranches();
    fetchDependencies();
  }, []);

  const fetchDependencies = async () => {
    try {
      const [banksRes, statesRes, fyRes, calcProfilesRes] = await Promise.all([
        api.get('/banks'),
        api.get('/states'),
        api.get('/financial-years'),
        api.get('/calculation-profiles')
      ]);
      setBanks(banksRes.data);
      setStates(statesRes.data);
      setFinancialYears(fyRes.data);
      setCalculationProfiles(calcProfilesRes.data);
    } catch (err) {
      console.error('Failed to fetch dependencies', err);
    }
  };

  const toggleBranchCollapse = (id) => {
    setExpandedBranches(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExpandAllBranches = () => {
    const allExpanded = {};
    branches.forEach(b => allExpanded[b.id] = true);
    setExpandedBranches(allExpanded);
  };

  const handleCollapseAllBranches = () => {
    setExpandedBranches({});
  };

  const fetchBranches = async () => {
    try {
      const { data } = await api.get('/branches');
      setBranches(data);
    } catch (err) {
      toast.error('Failed to fetch branches');
    } finally {
      setLoading(false);
    }
  };

  const fetchBranchStaff = async (branchId) => {
    setStaffLoading(true);
    try {
      const { data } = await api.get(`/users?branchId=${branchId}`);
      setBranchStaff(data);
    } catch (err) {
      console.error('Failed to fetch branch staff', err);
      toast.error('Failed to load employee list');
    } finally {
      setStaffLoading(false);
    }
  };

  const openStaffModal = (branch) => {
    setSelectedBranchForStaff(branch);
    setStaffSearchTerm('');
    setBranchStaff([]);
    setIsStaffModalOpen(true);
    fetchBranchStaff(branch.id);
  };

  const handleSubmit = async (e, shouldClose = null) => {
    if (e) e.preventDefault();
    
    // Default closing behavior: only on the last step if not explicitly told otherwise
    const actualShouldClose = shouldClose !== null ? shouldClose : currentStep === 2;
    
    setIsSaving(true);
    try {
      const payload = new FormData();
      Object.keys(formData).forEach(key => {
        if (key === 'insuranceLogo' && formData.insuranceLogo) {
          payload.append('insuranceLogo', formData.insuranceLogo);
        } else if (key !== 'insuranceLogoUrl' && key !== 'insuranceLogo' && formData[key] !== null && formData[key] !== undefined) {
          payload.append(key, formData[key]);
        }
      });

      let savedBranch;
      if (editingId) {
        await api.put(`/branches/${editingId}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Branch updated');
        savedBranch = { ...formData, id: editingId };
      } else {
        const { data } = await api.post('/branches', payload, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        savedBranch = data;
        setEditingId(data.id);
        toast.success('Branch details saved');
      }

      if (actualShouldClose) {
        setShowModal(false);
        setEditingId(null);
        resetForm();
      }
      fetchBranches();
      return savedBranch;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to save branch');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '', address: '', phone: '', email: '', isActive: true, type: 'BRANCH', storeNumber: '',
      cashLimit: '', refundLimit: '', state: '', country: 'India', currencySymbol: '₹', defaultBankId: '', gstin: '', currentFinancialYearId: '', calculationProfileId: '', billDate: new Date().toISOString().split('T')[0],
      ownGoldCashPercent: '', otherGoldCashPercent: '', finessDeductPercent: '',
      insuranceLimit: '', barcodePrinter: '', invoiceTemplate: 'sales_invoice', insuranceLogo: null, insuranceLogoUrl: '',
      planetTaxEnabled: false,
      oldAutoCalculation: false,
      settlementApproval: true
    });
    setActiveTab('basic');
    setCurrentStep(0);
  };

  const toggleExpand = (id) => {
    setExpandedBranches(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const openEditModal = (branch) => {
    setEditingId(branch.id);
    setFormData({
      name: branch.name,
      address: branch.address || '',
      phone: branch.phone || '',
      email: branch.email || '',
      isActive: branch.isActive,
      type: branch.type || 'BRANCH',
      storeNumber: branch.storeNumber || '',
      cashLimit: branch.cashLimit || '',
      refundLimit: branch.refundLimit || '',
      state: branch.state || '',
      country: branch.country || 'India',
      currencySymbol: branch.currencySymbol || '₹',
      defaultBankId: branch.defaultBankId || '',
      gstin: branch.gstin || '',
      currentFinancialYearId: branch.currentFinancialYearId || '',
      calculationProfileId: branch.calculationProfileId || '',
      billDate: branch.billDate ? new Date(branch.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      ownGoldCashPercent: branch.ownGoldCashPercent || '',
      otherGoldCashPercent: branch.otherGoldCashPercent || '',
      finessDeductPercent: branch.finessDeductPercent || '',
      insuranceLimit: branch.insuranceLimit || '',
      barcodePrinter: branch.barcodePrinter || '',
      invoiceTemplate: branch.invoiceTemplate || 'sales_invoice',
      insuranceLogoUrl: branch.insuranceLogoUrl || '',
      insuranceLogo: null,
      planetTaxEnabled: branch.planetTaxEnabled || false,
      oldAutoCalculation: branch.oldAutoCalculation || false,
      settlementApproval: branch.settlementApproval !== false // Default to true
    });
    setActiveTab('basic');
    setCurrentStep(0);
    setShowModal(true);
  };

  const STEPS = [
    { id: 'basic', label: 'Basic Details', icon: FiMapPin },
    { id: 'config', label: 'Configuration', icon: FiCreditCard },
    { id: 'sequences', label: 'Voucher Numbering', icon: FiHash },
    { id: 'integrations', label: 'Integrations', icon: FiGlobe },
  ];



  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Branches</h1>
          <p className="text-slate-500 text-sm mt-1">Manage multiple business locations</p>
        </div>
        <div className="flex-1 max-w-md mx-8">
          <div className="relative group">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input 
              type="text"
              placeholder="Search by name, address, phone or GSTIN..."
              className="w-full bg-slate-100 border-none rounded-2xl py-3 pl-11 pr-4 text-sm focus:bg-white focus:ring-2 focus:ring-primary/20 transition-all shadow-inner"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button 
              onClick={() => setViewType('card')}
              className={`p-2 rounded-lg transition-all ${viewType === 'card' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              title="Card View"
            >
              <FiGrid size={16} />
            </button>
            <button 
              onClick={() => setViewType('table')}
              className={`p-2 rounded-lg transition-all ${viewType === 'table' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              title="Table View"
            >
              <FiTable size={16} />
            </button>
          </div>
          <div className="w-px h-8 bg-slate-200 mx-1"></div>
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button 
              onClick={handleExpandAllBranches}
              className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-primary hover:bg-white rounded-lg transition-all"
            >
              Expand All
            </button>
            <button 
              onClick={handleCollapseAllBranches}
              className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-red-500 hover:bg-white rounded-lg transition-all"
            >
              Collapse All
            </button>
          </div>
          {user?.role === 'admin' && (
            <button 
              className="btn shadow-lg" 
              style={{ backgroundColor: theme.primaryColor, color: '#fff' }}
              onClick={() => { resetForm(); setShowModal(true); }}
            >
              <FiPlus className="text-lg" /> Add Branch
            </button>
          )}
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

      <div className="flex-1 overflow-auto pr-2 custom-scrollbar -mr-2">
        <div className={viewType === 'card' ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-8" : ""}>
          {viewType === 'card' ? (
            branches.filter(b => 
              b.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
              b.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
              b.phone?.includes(searchTerm) ||
              b.gstin?.toLowerCase().includes(searchTerm.toLowerCase())
            ).map(branch => {
              const isExpanded = expandedBranches[branch.id];
              return (
                <div key={branch.id} className="card p-6 border-0 shadow-lg hover:shadow-xl transition-all relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full transition-colors group-hover:scale-110" 
                     style={branch.isActive ? { backgroundColor: `${theme.primaryColor}1a` } : { backgroundColor: '#f8fafc' }}></div>

                <div className="relative">
                  <div className="flex justify-between items-start mb-4">
                    <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${branch.isActive ? '' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}
                         style={branch.isActive ? { backgroundColor: `${theme.primaryColor}1a`, color: theme.primaryColor, borderColor: `${theme.primaryColor}33`, borderStyle: 'solid', borderWidth: '1px' } : {}}>
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </div>
                    {user?.role === 'admin' && (
                      <div className="flex gap-2">
                        <button onClick={() => openEditModal(branch)} className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light/10 rounded-lg transition-colors">
                          <FiEdit2 size={16} />
                        </button>
                        <button 
                          onClick={() => toggleBranchCollapse(branch.id)} 
                          className={`p-2 rounded-lg transition-all ${isExpanded ? 'bg-primary text-white shadow-lg shadow-primary/20 rotate-180' : 'text-slate-400 hover:bg-slate-100'}`}
                        >
                          <FiChevronDown size={18} />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3 className="text-lg font-bold text-slate-800 mb-1">{branch.name}</h3>
                  <div className="flex gap-2 mb-4">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block ${
                      branch.type === 'HEAD_OFFICE' ? 'bg-purple-50 text-purple-700 border-purple-100' : 
                      branch.type === 'WHOLESALE' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                      branch.type === 'PRODUCTION' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                      'bg-blue-50 text-blue-700 border-blue-100'
                    }`}>
                      {branch.type === 'HEAD_OFFICE' ? 'HEAD OFFICE' : 
                       branch.type === 'WHOLESALE' ? 'WHOLESALE' : 
                       branch.type === 'PRODUCTION' ? 'PRODUCTION' : 
                       'REGULAR BRANCH'}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded border inline-block bg-amber-50 text-amber-700 border-amber-100">
                      {branch.currencySymbol || '₹'}
                    </span>
                    {branch.storeNumber && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border inline-block bg-emerald-50 text-emerald-700 border-emerald-100">
                        {branch.storeNumber}
                      </span>
                    )}
                    <button 
                      onClick={() => openStaffModal(branch)}
                      className="text-[10px] font-bold px-2 py-0.5 rounded border inline-block bg-blue-50 text-blue-700 border-blue-100 hover:bg-blue-100 transition-colors flex items-center gap-1"
                    >
                      <FiUsers size={12} /> {branch._count?.users || 0} Employees
                    </button>
                  </div>

                  <div className="space-y-3 text-sm text-slate-600">
                    <div className="flex items-center gap-3">
                      <FiPhone className="text-slate-400" />
                      <span>{branch.phone || 'No phone'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <FiMail className="text-slate-400" />
                      <span>{branch.email || 'No email'}</span>
                    </div>

                    {/* Collapsible Section */}
                    <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[500px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                      <div className="space-y-3 pt-4 border-t border-slate-50">
                        <div className="flex items-start gap-3">
                          <FiMapPin className="text-slate-400 mt-1 shrink-0" />
                          <span>{branch.address || 'No address'}</span>
                        </div>
                        {branch.country && (
                          <div className="flex items-center gap-3">
                            <FiMapPin className="text-slate-400 invisible shrink-0" />
                            <span className="text-slate-400 text-[10px] font-black mr-1">CN</span>
                            <span>{branch.country}</span>
                          </div>
                        )}
                        {branch.state && (
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400 text-xs uppercase font-bold w-4 ml-1 shrink-0">ST</span>
                            <span>{branch.state}</span>
                          </div>
                        )}

                        {/* Financial Info Grid */}
                        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                          {branch.billDate && (
                            <div className="flex items-center gap-2 text-slate-500">
                              <FiCalendar className="text-primary/60" size={12} />
                              <span className="font-bold">Bill Date:</span> {new Date(branch.billDate).toLocaleDateString()}
                            </div>
                          )}
                          {branch.gstin && (
                            <div className="flex items-center gap-2 text-slate-500">
                              <FiHash className="text-primary/60" size={12} />
                              <span className="font-bold">GSTIN:</span> {branch.gstin || '---'}
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiClock className="text-primary/60" size={12} />
                            <span className="font-bold">FY:</span> {financialYears.find(fy => fy.id === branch.currentFinancialYearId)?.name || '---'}
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiCreditCard className="text-primary/60" size={12} />
                            <span className="font-bold truncate" title={banks.find(b => b.id === branch.defaultBankId)?.name}>
                              Bank: {banks.find(b => b.id === branch.defaultBankId)?.name || '---'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiDollarSign className="text-primary/60" size={12} />
                            <span className="font-bold">Cash Lmt:</span> ₹{parseFloat(branch.cashLimit || 0).toLocaleString()}
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiDollarSign className="text-primary/60" size={12} />
                            <span className="font-bold">Ref. Lmt:</span> ₹{parseFloat(branch.refundLimit || 0).toLocaleString()}
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiTrendingUp className="text-primary/60" size={12} />
                            <span className="font-bold truncate" title="Own Gold Cash %">
                              Own Cash: {parseFloat(branch.ownGoldCashPercent || 0).toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiTrendingDown className="text-primary/60" size={12} />
                            <span className="font-bold truncate" title="Other Gold Cash %">
                              Oth Cash: {parseFloat(branch.otherGoldCashPercent || 0).toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500 col-span-2 md:col-span-1">
                            <FiRefreshCw className="text-primary/60" size={12} />
                            <span className="font-bold truncate" title="Finess Deduct %">
                              Finess Deduct: {parseFloat(branch.finessDeductPercent || 0).toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <FiDollarSign className="text-primary/60" size={12} />
                            <span className="font-bold truncate" title="Insurance Limit">
                              Ins Lmt: ₹{parseFloat(branch.insuranceLimit || 0).toLocaleString()}
                            </span>
                          </div>
                          {branch.barcodePrinter && (
                            <div className="flex items-center gap-2 text-slate-500 col-span-2 md:col-span-1">
                              <FiList className="text-primary/60" size={12} />
                              <span className="font-bold truncate" title="Barcode Printer">
                                Printer: {branch.barcodePrinter}
                              </span>
                            </div>
                          )}
                        </div>
                        
                        {branch.insuranceLogoUrl && (
                          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-3">
                             <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Insurance Logo:</span>
                             <img 
                              src={process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL}${branch.insuranceLogoUrl}` : branch.insuranceLogoUrl} 
                              alt="Insurance Logo" 
                              className="h-10 object-contain rounded bg-white shadow-sm border border-slate-100 p-1" 
                             />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <button
                      onClick={() => toggleExpand(branch.id)}
                      className="text-[10px] font-black uppercase tracking-widest transition-colors flex items-center gap-1"
                      style={{ color: theme.primaryColor }}
                    >
                      {isExpanded ? 'View Less' : 'View More Details'}
                      <svg className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    <div className="text-right">
                      <span className="block text-[8px] text-slate-400 font-mono">ID: BR-{branch.id.toString().padStart(3, '0')}</span>
                      <span className="block text-[8px] text-slate-400">Created {new Date(branch.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>
              );
            })
          ) : (
            <div className="bg-white rounded-3xl shadow-lg border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
               <table className="w-full text-left border-collapse">
                 <thead>
                   <tr className="bg-slate-50 border-b border-slate-100 font-black uppercase tracking-widest text-[10px] text-slate-400">
                     <th className="px-6 py-4">Branch Name</th>
                     <th className="px-6 py-4">Type</th>
                     <th className="px-6 py-4">Phone & Email</th>
                     <th className="px-6 py-4">Location</th>
                     <th className="px-6 py-4 text-center">Employees</th>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                   {branches.filter(b => 
                     b.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     b.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     b.phone?.includes(searchTerm) ||
                     b.gstin?.toLowerCase().includes(searchTerm.toLowerCase())
                   ).map(branch => (
                     <tr key={branch.id} className="hover:bg-slate-50/50 transition-colors group">
                       <td className="px-6 py-4">
                         <div className="font-bold text-slate-800 text-sm group-hover:text-primary transition-colors">{branch.name}</div>
                         <div className="text-[10px] text-slate-400 font-mono uppercase">ID: BR-{branch.id.toString().padStart(3, '0')}</div>
                       </td>
                       <td className="px-6 py-4">
                         <span className={`text-[9px] font-black px-2 py-0.5 rounded border ${
                            branch.type === 'HEAD_OFFICE' ? 'bg-purple-50 text-purple-700 border-purple-100' : 
                            branch.type === 'WHOLESALE' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                            branch.type === 'PRODUCTION' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                            'bg-blue-50 text-blue-700 border-blue-100'
                          }`}>
                            {branch.type}
                         </span>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-xs text-slate-600 flex items-center gap-1.5"><FiPhone size={10} className="text-slate-400" /> {branch.phone || '---'}</div>
                         <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-1"><FiMail size={10} className="text-slate-400" /> {branch.email || '---'}</div>
                       </td>
                       <td className="px-6 py-4">
                         <div className="text-xs text-slate-600 truncate max-w-[150px]" title={branch.address}>{branch.address || '---'}</div>
                         <div className="text-[10px] text-slate-400 mt-1">{branch.state}, {branch.country}</div>
                       </td>
                       <td className="px-6 py-4 text-center">
                         <button 
                           onClick={() => openStaffModal(branch)}
                           className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 text-slate-600 hover:bg-primary/10 hover:text-primary transition-all border border-slate-100 font-bold text-xs"
                         >
                           <FiUsers size={14} /> {branch._count?.users || 0}
                         </button>
                       </td>
                       <td className="px-6 py-4">
                         <div className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded inline-block ${branch.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-400'}`}>
                           {branch.isActive ? 'Active' : 'Inactive'}
                         </div>
                       </td>
                       <td className="px-6 py-4 text-right">
                         <div className="flex justify-end gap-1">
                           <button onClick={() => openEditModal(branch)} className="p-2 text-slate-400 hover:text-primary transition-colors" title="Edit branch">
                             <FiEdit2 size={16} />
                           </button>
                         </div>
                       </td>
                     </tr>
                   ))}
                 </tbody>
               </table>
            </div>
          )}
        </div>
        {branches.filter(b => 
          b.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          b.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          b.phone?.includes(searchTerm) ||
          b.gstin?.toLowerCase().includes(searchTerm.toLowerCase())
        ).length === 0 && !loading && (
          <div className="col-span-full py-20 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
            <p className="text-slate-400">No matching branches found.</p>
          </div>
        )}
      </div>

      <BranchStaffPopup 
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        branch={selectedBranchForStaff || {}}
        staff={branchStaff}
        loading={staffLoading}
        searchTerm={staffSearchTerm}
        onSearchChange={setStaffSearchTerm}
      />

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-8 pt-8 flex justify-between items-center group">
              <div>
                <h2 className="text-xl font-black text-slate-800 tracking-tighter uppercase">{editingId ? 'Modify Branch' : 'New Setup'}</h2>
                <div className="flex items-center gap-1 mt-1">
                  <span className="w-4 h-1 rounded-full" style={{ backgroundColor: theme.primaryColor }}></span>
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Master Data Control</span>
                </div>
              </div>
              <button 
                onClick={() => { setShowModal(false); setEditingId(null); resetForm(); }} 
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-all active:scale-95"
              >
                <FiPlus className="rotate-45 text-2xl" />
              </button>
            </div>

            <div className="px-8 pt-6 pb-4 border-b border-slate-50 bg-slate-50/30">
              <div className="flex items-center justify-between relative px-2">
                {/* Connector Line */}
                <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -translate-y-1/2 z-0"></div>
                <div 
                  className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 z-0 transition-all duration-500"
                  style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%`, backgroundColor: theme.primaryColor }}
                ></div>

                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const isActive = idx === currentStep;
                  const isCompleted = idx < currentStep;

                  return (
                    <div key={step.id} className="relative z-10 flex flex-col items-center">
                      <div 
                        className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-500 border-4 ${isActive ? 'text-white border-white shadow-xl scale-110' : isCompleted ? 'text-white border-white shadow-lg' : 'bg-white text-slate-300 border-slate-100'}`}
                        style={isActive || isCompleted ? { backgroundColor: theme.primaryColor } : {}}
                      >
                        {isCompleted ? <FiCheck className="text-sm font-black" /> : <Icon className="text-sm" />}
                      </div>
                      <span className={`mt-2 text-[8px] font-black uppercase tracking-widest ${isActive ? '' : 'text-slate-400'}`} style={isActive ? { color: theme.primaryColor } : {}}>
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-8 py-6 custom-scrollbar scroll-smooth">
              <form 
                id="branch-setup-form" 
                onSubmit={(e) => e.preventDefault()} 
                className="space-y-6"
              >
              {currentStep === 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 shadow-sm block">Branch Name</label>
                    <input
                      required
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="e.g. Downtown Branch"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Store Number</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-mono uppercase"
                      placeholder="e.g. CHN01"
                      value={formData.storeNumber}
                      onChange={e => setFormData({ ...formData, storeNumber: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Branch Type</label>
                    <div className="flex flex-nowrap gap-2 overflow-x-auto pb-2 custom-scrollbar-horizontal whitespace-nowrap">
                      {['BRANCH', 'HEAD_OFFICE', 'WHOLESALE', 'PRODUCTION'].map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setFormData({ ...formData, type: t })}
                          className={`flex-1 py-3 px-2 rounded-xl border-2 transition-all font-bold text-xs ${formData.type === t ? '' : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'}`}
                          style={formData.type === t ? { borderColor: theme.primaryColor, color: theme.primaryColor, backgroundColor: `${theme.primaryColor}0d` } : {}}
                        >
                          {t === 'HEAD_OFFICE' ? 'Head Office' : 
                           t === 'WHOLESALE' ? 'Wholesale' : 
                           t === 'PRODUCTION' ? 'Production' : 
                           'Regular Branch'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Full Address</label>
                    <textarea
                      className="input w-full min-h-[80px] bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="Full address of the branch"
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                  
                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">GSTIN</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-mono uppercase"
                      placeholder="33AAAAA0000A1Z5"
                      value={formData.gstin}
                      onChange={e => setFormData({ ...formData, gstin: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Phone Number</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="+91..."
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Email Address</label>
                    <input
                      type="email"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="branch@example.com"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {currentStep === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Financial Year</label>
                    <select
                      className="input w-full bg-slate-50 border-slate-200"
                      value={formData.currentFinancialYearId}
                      onChange={e => setFormData({ ...formData, currentFinancialYearId: e.target.value })}
                    >
                      <option value="">Select Year</option>
                      {financialYears.map(fy => <option key={fy.id} value={fy.id}>{fy.name}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">State</label>
                    <select
                      className="input w-full bg-slate-50 border-slate-200"
                      value={formData.state}
                      onChange={e => setFormData({ ...formData, state: e.target.value })}
                    >
                      <option value="">Select State</option>
                      {states.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Country</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="e.g. India"
                      value={formData.country}
                      onChange={e => setFormData({ ...formData, country: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Currency Symbol</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold"
                      placeholder="e.g. ₹"
                      value={formData.currencySymbol}
                      onChange={e => setFormData({ ...formData, currencySymbol: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Default Bank</label>
                    <select
                      className="input w-full bg-slate-50 border-slate-200"
                      value={formData.defaultBankId}
                      onChange={e => setFormData({ ...formData, defaultBankId: e.target.value })}
                    >
                      <option value="">Select Bank</option>
                      {banks.map(b => <option key={b.id} value={b.id}>{b.name} ({b.accountNumber.slice(-4)})</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Bill Date</label>
                    <input
                      type="date"
                      className="input w-full bg-primary/5 border-primary/20 font-bold"
                      value={formData.billDate}
                      onChange={e => setFormData({ ...formData, billDate: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Calculation Profile</label>
                    <select
                      className="input w-full bg-slate-50 border-slate-200"
                      value={formData.calculationProfileId}
                      onChange={e => setFormData({ ...formData, calculationProfileId: e.target.value })}
                    >
                      <option value="">Select Profile</option>
                      {calculationProfiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Cash Limit (₹)</label>
                    <input
                      type="number"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="0.00"
                      value={formData.cashLimit}
                      onChange={e => setFormData({ ...formData, cashLimit: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Refund Limit (₹)</label>
                    <input
                      type="number"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white"
                      placeholder="0.00"
                      value={formData.refundLimit}
                      onChange={e => setFormData({ ...formData, refundLimit: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Own Gold Cash %</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold text-blue-700 placeholder-blue-300"
                      placeholder="e.g. 2.00"
                      value={formData.ownGoldCashPercent}
                      onChange={e => setFormData({ ...formData, ownGoldCashPercent: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Other Gold Cash %</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold text-blue-700 placeholder-blue-300"
                      placeholder="e.g. 5.00"
                      value={formData.otherGoldCashPercent}
                      onChange={e => setFormData({ ...formData, otherGoldCashPercent: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Finess Deduct %</label>
                    <input
                      type="number"
                      step="0.01"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold text-blue-700 placeholder-blue-300"
                      placeholder="e.g. 3.00"
                      value={formData.finessDeductPercent}
                      onChange={e => setFormData({ ...formData, finessDeductPercent: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Insurance Limit (₹)</label>
                    <input
                      type="number"
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold"
                      placeholder="e.g. 50000.00"
                      value={formData.insuranceLimit}
                      onChange={e => setFormData({ ...formData, insuranceLimit: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Invoice Print Template</label>
                    <select
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold"
                      value={formData.invoiceTemplate}
                      onChange={e => setFormData({ ...formData, invoiceTemplate: e.target.value })}
                    >
                      <option value="sales_invoice">Sales Invoice (Premium)</option>
                      <option value="retail_invoice">Retail Invoice</option>
                      <option value="tax_invoice">Tax Invoice (Standard)</option>
                      <option value="dynamic_invoice">Dynamic (Planet Tax)</option>
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Barcode Printer</label>
                    <input
                      className="input w-full bg-slate-50 border-slate-200 focus:bg-white font-bold"
                      placeholder="e.g. Generic / Text Only"
                      value={formData.barcodePrinter}
                      onChange={e => setFormData({ ...formData, barcodePrinter: e.target.value })}
                    />
                  </div>
                  
                  <div className="col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Insurance Company Logo</label>
                    <div className="flex items-center gap-4">
                      {formData.insuranceLogoUrl && !formData.insuranceLogo && (
                        <img 
                          src={process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL}${formData.insuranceLogoUrl}` : formData.insuranceLogoUrl} 
                          alt="Current Logo" 
                          className="w-16 h-16 object-contain border border-slate-200 rounded-lg p-1 bg-white" 
                        />
                      )}
                      {formData.insuranceLogo && (
                        <div className="w-16 h-16 border border-primary/30 rounded-lg p-1 bg-primary/5 flex items-center justify-center">
                          <FiCheck className="text-primary text-xl" />
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:uppercase file:tracking-widest transition-all file:cursor-pointer"
                        style={{ '--file-bg': theme.primaryColor }}
                        onChange={e => setFormData({ ...formData, insuranceLogo: e.target.files[0] })}
                      />
                    </div>
                  </div>

                  {/* Replaced by Integrations Step */}
                  <div className="col-span-2 pt-4 border-t border-slate-100">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed">
                      Custom integrations and third-party services can be configured in the <strong>Integrations</strong> step once the branch basic details are saved.
                    </p>
                  </div>

                    <div className="col-span-2 md:col-span-1 flex items-center pt-5">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full transition-all relative ${formData.oldAutoCalculation ? 'shadow-lg' : 'bg-slate-200'}`} style={formData.oldAutoCalculation ? { backgroundColor: theme.primaryColor } : {}}>
                          <div 
                            className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 ${formData.oldAutoCalculation ? 'translate-x-6' : ''}`}
                          ></div>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={formData.oldAutoCalculation}
                            onChange={e => setFormData({ ...formData, oldAutoCalculation: e.target.checked })}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Old Auto Calculation</span>
                      </label>
                    </div>

                    <div className="col-span-2 md:col-span-1 flex items-center pt-5">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full transition-all relative ${formData.settlementApproval ? 'shadow-lg' : 'bg-slate-200'}`} style={formData.settlementApproval ? { backgroundColor: theme.primaryColor } : {}}>
                          <div 
                            className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 ${formData.settlementApproval ? 'translate-x-6' : ''}`}
                          ></div>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={formData.settlementApproval}
                            onChange={e => setFormData({ ...formData, settlementApproval: e.target.checked })}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Settlement Approval</span>
                      </label>
                    </div>

                    <div className="col-span-2 md:col-span-1 flex items-center pt-5">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full transition-all relative ${formData.isActive ? 'shadow-lg' : 'bg-slate-200'}`} style={formData.isActive ? { backgroundColor: theme.primaryColor } : {}}>
                          <div 
                            className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-300 ${formData.isActive ? 'translate-x-6' : ''}`}
                          ></div>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={formData.isActive}
                            onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-700 uppercase tracking-tighter">Active Status</span>
                      </label>
                    </div>
                </div>
              )}

              {currentStep === 2 && editingId && (
                <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                  <VoucherSequences branchId={editingId} />
                </div>
              )}
              {currentStep === 3 && editingId && (
                <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                  <BranchIntegrations branchId={editingId} />
                </div>
              )}
              {(currentStep === 2 || currentStep === 3) && !editingId && (
                <div className="py-20 text-center space-y-4">
                  <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto border border-amber-100">
                    <FiInfo className="text-amber-500 text-2xl" />
                  </div>
                  <h3 className="font-bold text-slate-800">Save required</h3>
                  <p className="text-xs text-slate-500">Please save basic details before configuring {currentStep === 2 ? 'voucher sequences' : 'integrations'}.</p>
                </div>
              )}
            </form>
          </div>

            <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button 
                type="button" 
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${currentStep === 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-500 hover:bg-slate-200 hover:text-slate-800 bg-white border border-slate-200 shadow-sm'}`}
                onClick={() => currentStep > 0 && setCurrentStep(currentStep - 1)}
                disabled={currentStep === 0}
              >
                <FiArrowLeft /> Back
              </button>
              
              <div className="flex gap-3">
                <button 
                  type="button"
                  onClick={() => { setShowModal(false); setEditingId(null); resetForm(); }}
                  className="px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all"
                >
                  Cancel
                </button>
                {currentStep < 3 ? (
                  <button 
                    type="button" 
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl transition-all ${isSaving ? 'opacity-70 cursor-wait' : 'text-white'} hover:scale-[1.02] active:scale-95`}
                    style={{ backgroundColor: theme.primaryColor, boxShadow: `0 10px 15px -3px ${theme.primaryColor}33` }}
                    onClick={async () => {
                      if (currentStep === 1 && !editingId) {
                        const saved = await handleSubmit(null, false);
                        if (saved) setCurrentStep(2);
                      } else {
                        setCurrentStep(currentStep + 1);
                      }
                    }}
                  >
                    {isSaving ? <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Saving...</> : (!editingId && currentStep === 1) ? 'Save & Configure Sequences' : 'Next Step'} <FiArrowRight />
                  </button>
                ) : (
                  <button 
                    type="button" 
                    onClick={() => handleSubmit(null, true)}
                    disabled={isSaving}
                    className={`flex items-center gap-2 px-10 py-2.5 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl hover:scale-[1.02] active:scale-95 transition-all ${isSaving ? 'opacity-70 cursor-wait' : ''}`}
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    {isSaving ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Saving...</> : <><FiCheck /> Complete Setup</>}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
