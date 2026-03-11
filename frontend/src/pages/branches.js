import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { FiPlus, FiEdit2, FiMapPin, FiPhone, FiMail, FiCalendar, FiDollarSign, FiClock, FiHash, FiCreditCard } from 'react-icons/fi';
import { toast } from 'react-toastify';

const VOUCHER_TYPES = [
  'SALES', 'PURCHASE', 'RECEIPT', 'PAYMENT', 'CONTRA', 'JOURNAL', 'DEBIT_NOTE', 'CREDIT_NOTE'
];

function VoucherSequences({ branchId }) {
  const [sequences, setSequences] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSequences();
  }, [branchId]);

  const fetchSequences = async () => {
    try {
      const { data } = await api.get(`/voucher-sequences/${branchId}`);
      // Convert array to object for easier access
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

  const handleUpdate = async (type, data) => {
    try {
      await api.put(`/voucher-sequences/${branchId}`, { type, ...data });
      toast.success(`${type} sequence updated`);
      fetchSequences();
    } catch (err) {
      toast.error('Failed to update sequence');
    }
  };

  if (loading) return <div className="text-center py-4">Loading sequences...</div>;

  return (
    <div className="card shadow-md border border-slate-200 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="table-container">
        <table className="table-modern w-full">
          <thead>
            <tr>
              <th style={{ width: '15%' }}>Type</th>
              <th style={{ width: '12%' }}>Prefix</th>
              <th style={{ width: '8%' }} className="text-center">Sep</th>
              <th style={{ width: '12%' }}>Start No.</th>
              <th style={{ width: '8%' }} className="text-center">Pad</th>
              <th style={{ width: '10%' }} className="text-center">Incl. Year</th>
              <th style={{ width: '20%' }}>Preview</th>
              <th style={{ width: '15%' }} className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {VOUCHER_TYPES.map(type => (
              <SequenceRow
                key={type}
                type={type}
                data={sequences[type] || {}}
                onSave={(data) => handleUpdate(type, data)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SequenceRow({ type, data, onSave }) {
  const [localData, setLocalData] = useState({
    prefix: '',
    separator: '/',
    currentSequence: 0,
    padding: 4,
    includeFiscalYear: true,
    suffix: '',
    ...data
  });

  useEffect(() => {
    if (data.id) setLocalData({ ...localData, ...data });
  }, [data]);

  const handleChange = (field, value) => {
    setLocalData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <tr className="group hover:bg-slate-50 transition-colors">
      <td className="font-semibold text-slate-800 text-xs py-3">
        {type.replace('_', ' ')}
      </td>
      <td className="py-2">
        <input
          className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-mono uppercase text-center bg-slate-50 focus:bg-white transition-colors"
          value={localData.prefix}
          placeholder={type.substring(0, 3)}
          onChange={(e) => handleChange('prefix', e.target.value.toUpperCase())}
        />
      </td>
      <td className="py-2">
        <input
          className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-center font-mono bg-slate-50 focus:bg-white transition-colors"
          value={localData.separator}
          onChange={(e) => handleChange('separator', e.target.value)}
          maxLength={1}
        />
      </td>
      <td className="py-2">
        <input
          type="number"
          className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary font-mono text-center bg-slate-50 focus:bg-white transition-colors"
          value={localData.currentSequence}
          onChange={(e) => handleChange('currentSequence', e.target.value)}
        />
      </td>
      <td className="py-2">
        <input
          type="number"
          className="w-full px-2 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-center font-mono bg-slate-50 focus:bg-white transition-colors"
          value={localData.padding}
          onChange={(e) => handleChange('padding', e.target.value)}
          min={1} max={10}
        />
      </td>
      <td className="text-center py-2">
        <label className="inline-flex items-center justify-center cursor-pointer">
          <input
            type="checkbox"
            className="w-4 h-4 text-primary rounded focus:ring-primary border-slate-300 cursor-pointer"
            checked={localData.includeFiscalYear}
            onChange={(e) => handleChange('includeFiscalYear', e.target.checked)}
          />
        </label>
      </td>
      <td className="py-2">
        <div className="bg-slate-100 px-2 py-1.5 rounded border border-slate-200 text-slate-600 font-mono text-xs text-center font-medium whitespace-nowrap overflow-hidden text-ellipsis">
          {localData.prefix}{localData.separator}{localData.includeFiscalYear ? '24-25' + localData.separator : ''}{'1'.padStart(localData.padding, '0')}{localData.suffix ? localData.separator + localData.suffix : ''}
        </div>
      </td>
      <td className="text-right py-2 pl-2 pr-4">
        <button
          type="button"
          onClick={() => onSave(localData)}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded transition-all shadow-sm active:scale-95 whitespace-nowrap opacity-0 group-hover:opacity-100 focus:opacity-100"
          title="Save Sequence"
        >
          Save
        </button>
      </td>
    </tr>
  );
}

export default function Branches() {
  const [branches, setBranches] = useState([]);
  const [banks, setBanks] = useState([]);
  const [states, setStates] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [calculationProfiles, setCalculationProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [formData, setFormData] = useState({
    cashLimit: '', refundLimit: '', state: '', country: 'India', currencySymbol: '₹', defaultBankId: '', gstin: '', currentFinancialYearId: '', calculationProfileId: '', billDate: new Date().toISOString().split('T')[0]
  });
  const [editingId, setEditingId] = useState(null);
  const [expandedBranches, setExpandedBranches] = useState({});
  const [user, setUser] = useState(null);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/branches/${editingId}`, formData);
        toast.success('Branch updated');
      } else {
        await api.post('/branches', formData);
        toast.success('Branch created');
      }
      setShowModal(false);
      setEditingId(null);
      resetForm();
      fetchBranches();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to save branch');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '', address: '', phone: '', email: '', isActive: true, type: 'BRANCH', storeNumber: '',
      cashLimit: '', refundLimit: '', state: '', country: 'India', currencySymbol: '₹', defaultBankId: '', gstin: '', currentFinancialYearId: '', calculationProfileId: '', billDate: new Date().toISOString().split('T')[0]
    });
    setActiveTab('basic');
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
      billDate: branch.billDate ? new Date(branch.billDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]
    });
    setActiveTab('basic');
    setShowModal(true);
  };



  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Branches</h1>
          <p className="text-slate-500 text-sm mt-1">Manage multiple business locations</p>
        </div>
        {user?.role === 'admin' && (
          <button className="btn btn-primary" onClick={() => { resetForm(); setShowModal(true); }}>
            <FiPlus className="text-lg" /> Add Branch
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {branches.map(branch => {
          const isExpanded = expandedBranches[branch.id];
          return (
            <div key={branch.id} className="card p-6 border-0 shadow-lg hover:shadow-xl transition-all relative overflow-hidden group">
              <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full transition-colors ${branch.isActive ? 'bg-primary-light/10' : 'bg-slate-50'} group-hover:scale-110`}></div>

              <div className="relative">
                <div className="flex justify-between items-start mb-4">
                  <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${branch.isActive ? 'bg-primary-light/10 text-primary border border-primary/20' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                    {branch.isActive ? 'Active' : 'Inactive'}
                  </div>
                  {user?.role === 'admin' && (
                    <div className="flex gap-2">
                      <button onClick={() => openEditModal(branch)} className="p-2 text-slate-400 hover:text-primary hover:bg-primary-light/10 rounded-lg transition-colors">
                        <FiEdit2 size={16} />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="text-lg font-bold text-slate-800 mb-1">{branch.name}</h3>
                <div className="flex gap-2 mb-4">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border inline-block ${branch.type === 'HEAD_OFFICE' ? 'bg-purple-50 text-purple-700 border-purple-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                    {branch.type === 'HEAD_OFFICE' ? 'HEAD OFFICE' : 'BRANCH'}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border inline-block bg-amber-50 text-amber-700 border-amber-100">
                    {branch.currencySymbol || '₹'}
                  </span>
                  {branch.storeNumber && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded border inline-block bg-emerald-50 text-emerald-700 border-emerald-100">
                      {branch.storeNumber}
                    </span>
                  )}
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
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <button
                    onClick={() => toggleExpand(branch.id)}
                    className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-primary-dark transition-colors flex items-center gap-1"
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
        })}
        {branches.length === 0 && !loading && (
          <div className="col-span-full py-20 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
            <p className="text-slate-400">No branches added yet. Click 'Add Branch' to get started.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10 rounded-t-2xl">
              <h2 className="text-xl font-bold text-slate-800">{editingId ? 'Edit Branch' : 'Add New Branch'}</h2>
              <button onClick={() => { setShowModal(false); setEditingId(null); }} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
            </div>

            <div className="px-6 pt-4 border-b border-slate-100">
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('basic')}
                  className={`pb-3 text-sm font-semibold transition-all border-b-2 ${activeTab === 'basic' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                  Basic Details
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('config')}
                  className={`pb-3 text-sm font-semibold transition-all border-b-2 ${activeTab === 'config' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                  Configuration
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sequences')}
                  className={`pb-3 text-sm font-semibold transition-all border-b-2 ${activeTab === 'sequences' ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                >
                  Voucher Sequences
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {activeTab === 'basic' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                  {/* Basic Details Fields */}
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Branch Name</label>
                    <input
                      required
                      className="input w-full"
                      placeholder="e.g. Downtown Branch"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Store Number (Required for SKU)</label>
                    <input
                      className="input w-full"
                      placeholder="e.g. CHN01"
                      value={formData.storeNumber}
                      onChange={e => setFormData({ ...formData, storeNumber: e.target.value })}
                    />
                    <p className="text-[10px] text-slate-400 mt-1">This code will be used as prefix for generated SKUs</p>
                  </div>

                  <div className="col-span-2 space-y-3">
                    <label className="block text-sm font-medium text-slate-700">Branch Type</label>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="branchType"
                          value="BRANCH"
                          checked={formData.type === 'BRANCH'}
                          onChange={() => setFormData({ ...formData, type: 'BRANCH' })}
                          className="w-4 h-4 text-primary border-slate-300 focus:ring-primary"
                        />
                        <span className="text-sm text-slate-700">Regular Branch</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="branchType"
                          value="HEAD_OFFICE"
                          checked={formData.type === 'HEAD_OFFICE'}
                          onChange={() => setFormData({ ...formData, type: 'HEAD_OFFICE' })}
                          className="w-4 h-4 text-primary border-slate-300 focus:ring-primary"
                        />
                        <span className="text-sm text-slate-700">Head Office</span>
                      </label>
                    </div>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Address</label>
                    <textarea
                      className="input w-full min-h-[80px]"
                      placeholder="Full address of the branch"
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">GSTIN</label>
                    <input
                      className="input w-full"
                      placeholder="e.g. 33AAAAA0000A1Z5"
                      value={formData.gstin}
                      onChange={e => setFormData({ ...formData, gstin: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      className="input w-full"
                      placeholder="+91..."
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      className="input w-full"
                      placeholder="branch@example.com"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'config' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                  {/* Configuration Fields */}
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Current Financial Year</label>
                    <select
                      className="input w-full"
                      value={formData.currentFinancialYearId}
                      onChange={e => setFormData({ ...formData, currentFinancialYearId: e.target.value })}
                    >
                      <option value="">Select Financial Year</option>
                      {financialYears.map(fy => (
                        <option key={fy.id} value={fy.id}>{fy.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">State</label>
                    <select
                      className="input w-full"
                      value={formData.state}
                      onChange={e => setFormData({ ...formData, state: e.target.value })}
                    >
                      <option value="">Select State</option>
                      {states.map(state => (
                        <option key={state.id} value={state.name}>{state.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Calculation Profile</label>
                    <select
                      className="input w-full"
                      value={formData.calculationProfileId}
                      onChange={e => setFormData({ ...formData, calculationProfileId: e.target.value })}
                    >
                      <option value="">Select Formula Group</option>
                      {calculationProfiles.map(profile => (
                        <option key={profile.id} value={profile.id}>{profile.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Country</label>
                    <input
                      className="input w-full"
                      placeholder="e.g. India"
                      value={formData.country}
                      onChange={e => setFormData({ ...formData, country: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Currency Symbol</label>
                    <input
                      className="input w-full"
                      placeholder="e.g. ₹ or $"
                      value={formData.currencySymbol}
                      onChange={e => setFormData({ ...formData, currencySymbol: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Default Bank</label>
                    <select
                      className="input w-full"
                      value={formData.defaultBankId}
                      onChange={e => setFormData({ ...formData, defaultBankId: e.target.value })}
                    >
                      <option value="">Select Default Bank</option>
                      {banks.map(bank => (
                        <option key={bank.id} value={bank.id}>{bank.name} - {bank.accountNumber}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Cash Limit (₹)</label>
                    <input
                      type="number"
                      className="input w-full"
                      placeholder="0.00"
                      value={formData.cashLimit}
                      onChange={e => setFormData({ ...formData, cashLimit: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Cash Refund Limit (₹)</label>
                    <input
                      type="number"
                      className="input w-full"
                      placeholder="0.00"
                      value={formData.refundLimit}
                      onChange={e => setFormData({ ...formData, refundLimit: e.target.value })}
                    />
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Current Bill Date</label>
                    <input
                      type="date"
                      className="input w-full"
                      value={formData.billDate}
                      onChange={e => setFormData({ ...formData, billDate: e.target.value })}
                    />
                    <p className="text-[10px] text-slate-400 mt-1 italic">Default transaction date for this branch.</p>
                  </div>

                  <div className="col-span-2 flex items-center gap-2 py-2 mt-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        id="isActive"
                        checked={formData.isActive}
                        onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary"></div>
                      <span className="ml-3 text-sm font-medium text-slate-700">Active Status</span>
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'sequences' && editingId && (
                <VoucherSequences branchId={editingId} />
              )}
              {activeTab === 'sequences' && !editingId && (
                <div className="text-center py-10 text-slate-500">
                  <p>Please save the branch first to configure voucher sequences.</p>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" className="btn btn-secondary" onClick={() => { setShowModal(false); setEditingId(null); resetForm(); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingId ? 'Update Branch' : 'Create Branch'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
