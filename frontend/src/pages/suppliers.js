import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { showDeleteConfirm } from '@/utils/sweetAlert';
import { 
  FiMaximize2, FiMinimize2, FiPlus, FiTrash2, FiEdit2, FiCheck, FiLoader, 
  FiSearch, FiArrowRight, FiArrowLeft, FiUpload, FiFileText, FiUserCheck, FiX, FiCheckCircle,
  FiMapPin
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useTheme } from '@/context/ThemeContext';
import useFullScreen from '@/hooks/useFullScreen';

export default function Suppliers() {
  const { theme } = useTheme();
  const moduleRef = useRef(null);
  const { isModuleFullscreen, toggleFullScreen } = useFullScreen();
  const [suppliers, setSuppliers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [currentStep, setCurrentStep] = useState(1);
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    contactPerson: '',
    tdsId: '',
    panNumber: '',
    assignedTo: '',
    approvalStatus: 'Pending',
    kycStatus: 'Pending'
  });

  const [files, setFiles] = useState({
    gstCertificate: null,
    panCard: null,
    idProof: null
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [verifyingGST, setVerifyingGST] = useState(false);
  const [gstVerified, setGstVerified] = useState(false);
  const [states, setStates] = useState([]);
  const [tdsRules, setTdsRules] = useState([]);

  useEffect(() => {
    fetchSuppliers();
    fetchStates();
    fetchTDSRules();
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const { data } = await api.get('/users');
      setEmployees(data.filter(u => u.isActive));
    } catch (err) {
      console.error('Failed to fetch employees', err);
    }
  };

  const fetchTDSRules = async () => {
    try {
      const { data } = await api.get('/tds');
      setTdsRules(data.filter(r => r.isActive));
    } catch (err) {
      console.error('Failed to fetch TDS rules', err);
    }
  };

  const fetchStates = async () => {
    try {
      const { data } = await api.get('/states');
      setStates(data);
    } catch (err) {
      console.error('Failed to fetch states', err);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const { data } = await api.get('/suppliers');
      setSuppliers(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to fetch suppliers');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e, field) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size must be less than 5MB');
        return;
      }
      setFiles(prev => ({ ...prev, [field]: file }));
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    
    try {
      const data = new FormData();
      // Append all text fields
      Object.keys(formData).forEach(key => {
        if (formData[key] !== null && formData[key] !== undefined) {
          data.append(key, formData[key]);
        }
      });

      // Append files
      if (files.gstCertificate) data.append('gstCertificate', files.gstCertificate);
      if (files.panCard) data.append('panCard', files.panCard);
      if (files.idProof) data.append('idProof', files.idProof);

      if (isEdit) {
        await api.put(`/suppliers/${currentId}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Supplier updated');
      } else {
        await api.post('/suppliers', data, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Supplier onboarding submitted for approval');
      }
      
      setShowModal(false);
      resetForm();
      fetchSuppliers();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Operation failed');
    }
  };

  const handleApprove = async (id, status, note = '') => {
    try {
      await api.patch(`/suppliers/${id}/approve`, { status, note, kycStatus: status === 'Approved' ? 'Verified' : 'Rejected' });
      toast.success(`Supplier ${status.toLowerCase()}`);
      fetchSuppliers();
    } catch (err) {
      toast.error('Approval action failed');
    }
  };

  const handleDelete = async (id) => {
    const result = await showDeleteConfirm('Delete Supplier', 'Are you sure you want to delete this supplier?');
    if (!result.isConfirmed) return;

    try {
      await api.delete(`/suppliers/${id}`);
      toast.success('Supplier deleted');
      fetchSuppliers();
    } catch (err) {
      toast.error('Failed to delete supplier');
    }
  };

  const openEdit = (supplier) => {
    setFormData({
      name: supplier.name,
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      city: supplier.city || '',
      state: supplier.state || '',
      pincode: supplier.pincode || '',
      gstin: supplier.gstNumber || '',
      contactPerson: supplier.contactPerson || '',
      tdsId: supplier.tdsId || '',
      panNumber: supplier.panNumber || '',
      assignedTo: supplier.assignedTo || '',
      approvalStatus: supplier.approvalStatus || 'Pending',
      kycStatus: supplier.kycStatus || 'Pending'
    });
    setCurrentId(supplier.id);
    setIsEdit(true);
    setCurrentStep(1);
    setGstVerified(!!supplier.gstNumber);
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gstin: '',
      contactPerson: '',
      tdsId: '',
      panNumber: '',
      assignedTo: '',
      approvalStatus: 'Pending',
      kycStatus: 'Pending'
    });
    setFiles({
      gstCertificate: null,
      panCard: null,
      idProof: null
    });
    setIsEdit(false);
    setCurrentId(null);
    setCurrentStep(1);
    setGstVerified(false);
  };

  const verifyGSTIN = async () => {
    const gstin = formData.gstin.trim().toUpperCase();
    if (!gstin || gstin.length !== 15) {
      toast.error('Please enter a valid 15-digit GSTIN');
      return;
    }

    setVerifyingGST(true);
    try {
      const { data } = await api.get(`/gst/verify/${gstin}`);
      if (data.valid) {
        setFormData(prev => ({
          ...prev,
          gstin: data.gstin,
          name: data.legalName || data.tradeName || prev.name,
          address: data.address || prev.address,
          city: data.city || prev.city,
          state: data.state || prev.state,
          pincode: data.pincode || prev.pincode
        }));
        setGstVerified(true);
        toast.success(`GSTIN verified: ${data.legalName || data.tradeName}`);
      } else {
        toast.error(data.error || 'Invalid GSTIN');
        setGstVerified(false);
      }
    } catch (err) {
      toast.error('Failed to verify GSTIN');
      setGstVerified(false);
    } finally {
      setVerifyingGST(false);
    }
  };

  const validateStep = (step) => {
    switch(step) {
      case 1: return formData.name.trim() !== '';
      case 2: return formData.address.trim() !== '' && formData.state !== '';
      case 3: return true; // Optional validation
      case 4: return true; // Files are optional in edit, required in create? (User didn't specify)
      case 5: return formData.assignedTo !== '';
      default: return true;
    }
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
    } else {
      toast.warning('Please fill all required fields');
    }
  };

  const prevStep = () => setCurrentStep(prev => prev - 1);

  const getStatusBadge = (status, type = 'kyc') => {
    const colors = {
      'Verified': 'bg-emerald-100 text-emerald-700 border-emerald-200',
      'Approved': 'bg-emerald-100 text-emerald-700 border-emerald-200',
      'Rejected': 'bg-rose-100 text-rose-700 border-rose-200',
      'Pending': 'bg-amber-100 text-amber-700 border-amber-200'
    };
    return (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${colors[status] || colors.Pending}`}>
        {status?.toUpperCase()}
      </span>
    );
  };

  const filteredSuppliers = suppliers.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.contactPerson && s.contactPerson.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (s.gstNumber && s.gstNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (s.phone && s.phone.includes(searchQuery))
  );

  return (
    <div ref={moduleRef} className={`flex flex-col bg-slate-50 overflow-hidden ${isModuleFullscreen ? 'h-screen p-6 overflow-auto' : 'h-[calc(100vh-245px)] p-4 sm:p-6 rounded-lg shadow-sm border border-gray-200'}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            Suppliers <span className="text-sm font-medium text-slate-400 bg-slate-100 px-3 py-1 rounded-full">{suppliers.length} Total</span>
          </h1>
          <p className="text-slate-500 text-sm">Managed supply chain and vendor compliance onboarding</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          <div className="relative group flex-1 sm:w-80">
            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
            <input
              type="text"
              placeholder="Search vendor, contact or GST..."
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-2xl outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all text-sm shadow-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => toggleFullScreen(moduleRef.current)}
              className="p-3 text-slate-500 hover:text-primary hover:bg-white border border-slate-200 rounded-2xl transition-all shadow-sm"
            >
              {isModuleFullscreen ? <FiMinimize2 className="text-xl" /> : <FiMaximize2 className="text-xl" />}
            </button>
            <button 
              className="btn btn-primary px-6 py-3 rounded-2xl shadow-xl shadow-primary/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95 font-bold" 
              onClick={() => { resetForm(); setShowModal(true); }}
            >
              <FiPlus className="text-lg" /> Onboard Supplier
            </button>
          </div>
        </div>
      </div>

      <div className="card shadow-xl border-0 overflow-hidden rounded-[2.5rem] flex-1 flex flex-col bg-white">
        <div className="table-container flex-1 overflow-auto p-2">
          <table className="table-modern w-full">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="rounded-tl-2xl">Supplier & Contact</th>
                <th>PAN / GST</th>
                <th>Location</th>
                <th>KYC Status</th>
                <th>Approval</th>
                <th>Assigned To</th>
                <th className="text-right rounded-tr-2xl">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredSuppliers.map(supplier => (
                <tr key={supplier.id} className="hover:bg-slate-50/80 transition-all group">
                  <td>
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800">{supplier.name}</span>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <FiUserCheck size={12}/> {supplier.contactPerson || 'No contact'}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">GST: {supplier.gstNumber || '-'}</span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">PAN: {supplier.panNumber || '-'}</span>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col max-w-[200px]">
                      <span className="text-sm text-slate-600 truncate">{supplier.address}</span>
                      <span className="text-xs text-slate-400 font-medium">{supplier.city ? `${supplier.city}, ` : ''}{supplier.state}</span>
                    </div>
                  </td>
                  <td>{getStatusBadge(supplier.kycStatus)}</td>
                  <td>{getStatusBadge(supplier.approvalStatus, 'approval')}</td>
                  <td>
                    <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                      {supplier.assignedUser?.name || 'Unassigned'}
                    </span>
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      {supplier.approvalStatus === 'Pending' && (
                        <>
                          <button onClick={() => handleApprove(supplier.id, 'Approved')} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors" title="Approve"><FiCheckCircle size={18}/></button>
                          <button onClick={() => handleApprove(supplier.id, 'Rejected')} className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors" title="Reject"><FiX size={18}/></button>
                        </>
                      )}
                      <button onClick={() => openEdit(supplier)} className="p-2 text-slate-400 hover:text-primary rounded-xl hover:bg-slate-100 transition-colors"><FiEdit2 size={18}/></button>
                      <button onClick={() => handleDelete(supplier.id)} className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors"><FiTrash2 size={18}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredSuppliers.length === 0 && !loading && (
            <div className="text-center py-20">
              <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                <FiSearch size={32} className="text-slate-300" />
              </div>
              <h3 className="text-slate-800 font-bold">No suppliers found</h3>
              <p className="text-slate-400 text-sm">Try adjusting your search criteria</p>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-white/20 animate-in fade-in zoom-in duration-300">
            
            {/* Header */}
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div className="flex flex-col">
                <h2 className="text-2xl font-black text-slate-800 leading-tight">
                  {isEdit ? 'Update Onboarding' : 'Supplier Onboarding'}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  {[1, 2, 3, 4, 5].map(step => (
                    <div 
                      key={step} 
                      className={`h-1.5 w-8 rounded-full transition-all duration-500 ${step <= currentStep ? 'bg-primary' : 'bg-slate-200'}`}
                    />
                  ))}
                  <span className="text-[10px] font-black text-slate-400 ml-2 uppercase tracking-tighter">Step {currentStep} of 5</span>
                </div>
              </div>
              <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:rotate-90 transition-all duration-300 shadow-sm">
                <FiX size={20}/>
              </button>
            </div>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto p-10">
              <form onSubmit={handleSubmit} className="space-y-8">
                
                {/* Step 1: Basic Details */}
                {currentStep === 1 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500">
                    <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-8">
                       <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                        <FiUserCheck /> Step 1: Basic Information
                       </h3>
                       <p className="text-sm text-slate-500 mt-1">Provide the core identity of the vendor organization.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Supplier / Company Name <span className="text-rose-500">*</span></label>
                        <input 
                          required 
                          className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700" 
                          value={formData.name} 
                          onChange={e => setFormData({ ...formData, name: e.target.value })} 
                          placeholder="Legal Business Name" 
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Primary Contact Person</label>
                        <input className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700" value={formData.contactPerson} onChange={e => setFormData({ ...formData, contactPerson: e.target.value })} placeholder="Full Name" />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Phone Number</label>
                        <input className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700 font-mono" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 ..." />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Email Address</label>
                        <input type="email" className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} placeholder="vendor@example.com" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Address Details */}
                {currentStep === 2 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500">
                    <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-8">
                       <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                        <FiMapPin /> Step 2: Logistics & HQ Address
                       </h3>
                       <p className="text-sm text-slate-500 mt-1">Specify where the supplier is headquartered.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Registered Office Address <span className="text-rose-500">*</span></label>
                        <textarea className="w-full px-6 py-4 rounded-3xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700 resize-none" rows="3" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} placeholder="Building, Street, Area..."></textarea>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">City</label>
                        <input className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700" value={formData.city} onChange={e => setFormData({ ...formData, city: e.target.value })} placeholder="City" />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">State <span className="text-rose-500">*</span></label>
                        <select className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700 appearance-none" value={formData.state} onChange={e => setFormData({ ...formData, state: e.target.value })}>
                          <option value="">Choose State</option>
                          {states.map(state => <option key={state.id} value={state.name}>{state.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">Pincode</label>
                        <input className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700 font-mono" value={formData.pincode} onChange={e => setFormData({ ...formData, pincode: e.target.value })} placeholder="600 ..." maxLength={6} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Business & Tax */}
                {currentStep === 3 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500">
                    <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-8">
                       <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                        <FiFileText /> Step 3: Tax & Compliance
                       </h3>
                       <p className="text-sm text-slate-500 mt-1">Verify business legitimacy via GST and PAN.</p>
                    </div>
                    
                    <div className="p-8 rounded-[2rem] border-2 border-dashed border-primary/20 bg-primary/5 transition-all">
                      <label className="text-xs font-bold text-primary uppercase mb-3 block">GSTIN Smart Lookup</label>
                      <div className="flex gap-3">
                        <input 
                          className="flex-1 px-6 py-4 rounded-2xl bg-white border-primary/20 focus:ring-4 focus:ring-primary/10 transition-all font-mono uppercase font-bold text-primary" 
                          placeholder="15-Digit GSTIN" 
                          value={formData.gstin} 
                          onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} 
                          maxLength={15} 
                        />
                        <button type="button" onClick={verifyGSTIN} disabled={verifyingGST || formData.gstin.length !== 15} className="px-8 bg-primary text-white rounded-2xl font-bold hover:shadow-lg hover:shadow-primary/30 transition-all flex items-center gap-2 disabled:opacity-50">
                          {verifyingGST ? <FiLoader className="animate-spin"/> : gstVerified ? <FiCheckCircle/> : 'Verify'}
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-3 flex items-center gap-1"><FiLoader size={10}/> Fetching data from GSTN real-time APIs...</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">PAN Number</label>
                        <input className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-mono uppercase font-bold text-slate-700" value={formData.panNumber} onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" maxLength={10} />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block">TDS Applicability</label>
                        <select className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700 appearance-none" value={formData.tdsId} onChange={e => setFormData({ ...formData, tdsId: e.target.value })}>
                          <option value="">Exempt / No TDS</option>
                          {tdsRules.map(rule => <option key={rule.id} value={rule.id}>{rule.sectionCode} - {rule.rateWithPan}%</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 4: KYC Uploads */}
                {currentStep === 4 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500">
                    <div className="bg-primary/5 p-6 rounded-3xl border border-primary/10 mb-8">
                       <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                        <FiUpload /> Step 4: KYC Vault
                       </h3>
                       <p className="text-sm text-slate-500 mt-1">Securely upload scanned legal documentation.</p>
                    </div>
                    
                    <div className="grid grid-cols-1 gap-4">
                      {['gstCertificate', 'panCard', 'idProof'].map(field => (
                        <div key={field} className="relative group p-6 border-2 border-dashed border-slate-200 rounded-[2rem] hover:border-primary/50 transition-all flex items-center justify-between bg-slate-50/50">
                           <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-slate-400">
                                <FiFileText size={24}/>
                              </div>
                              <div>
                                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{field.replace(/([A-Z])/g, ' $1')}</h4>
                                <p className="text-sm font-bold text-slate-700">{files[field] ? files[field].name : 'No file selected'}</p>
                              </div>
                           </div>
                           <label className="cursor-pointer bg-white px-4 py-2 rounded-xl text-xs font-bold text-primary hover:bg-primary hover:text-white transition-all shadow-sm border border-primary/10">
                              Choose File
                             <input type="file" className="hidden" accept=".pdf,.jpeg,.jpg,.png" onChange={e => handleFileChange(e, field)} />
                           </label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step 5: Approval Assignment */}
                {currentStep === 5 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500">
                    <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100 mb-8 text-center">
                       <FiUserCheck size={48} className="mx-auto text-emerald-500 mb-4" />
                       <h3 className="text-lg font-bold text-emerald-800">Final Step: Ownership & Approval</h3>
                       <p className="text-sm text-emerald-600 mt-2">Assign an internal manager to verify and approve this vendor onboarding.</p>
                    </div>
                    
                    <div className="space-y-4">
                       <label className="text-xs font-bold text-slate-400 uppercase ml-1 mb-2 block text-center">Responsible Approval Manager <span className="text-rose-500">*</span></label>
                       <div className="grid grid-cols-2 gap-3">
                          {employees.map(emp => (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => setFormData({ ...formData, assignedTo: emp.id })}
                              className={`p-4 rounded-2xl text-left border-2 transition-all flex items-center gap-3 ${formData.assignedTo === emp.id ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50 hover:border-primary/30'}`}
                            >
                               <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center font-bold text-primary">
                                  {emp.name.charAt(0)}
                               </div>
                               <div className="flex flex-col">
                                  <span className={`text-sm font-bold ${formData.assignedTo === emp.id ? 'text-primary' : 'text-slate-700'}`}>{emp.name}</span>
                                  <span className="text-[10px] text-slate-400 uppercase">{emp.role}</span>
                               </div>
                            </button>
                          ))}
                       </div>
                    </div>
                  </div>
                )}
              </form>
            </div>

            {/* Footer */}
            <div className="p-8 bg-slate-50/50 border-top border-slate-100 flex justify-between gap-4">
              {currentStep > 1 && (
                <button 
                  onClick={prevStep} 
                  className="px-8 py-4 rounded-2xl bg-white border border-slate-200 text-slate-600 font-bold flex items-center gap-2 hover:bg-slate-100 transition-all active:scale-95"
                >
                  <FiArrowLeft/> Previous
                </button>
              )}
              <div className="flex-1"></div>
              {currentStep < 5 ? (
                <button 
                  onClick={nextStep} 
                  className="px-10 py-4 rounded-2xl bg-primary text-white font-black flex items-center gap-2 hover:shadow-xl hover:shadow-primary/30 transition-all active:scale-95"
                >
                  Continue <FiArrowRight/>
                </button>
              ) : (
                <button 
                  onClick={handleSubmit} 
                  className="px-12 py-4 rounded-2xl bg-emerald-500 text-white font-black flex items-center gap-2 hover:shadow-xl hover:shadow-emerald-500/30 transition-all active:scale-95"
                >
                   Finalize Onboarding <FiCheck/>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Aesthetics */}
      <style jsx global>{`
        .table-modern th {
          @apply text-[10px] font-black uppercase tracking-widest text-slate-400 py-6 px-6;
        }
        .table-modern td {
          @apply py-6 px-6 border-b border-slate-50;
        }
        .input-step {
          @apply w-full px-6 py-4 rounded-2xl bg-slate-50 border-0 focus:ring-4 focus:ring-primary/10 transition-all font-medium text-slate-700;
        }
      `}</style>
    </div>
  );
}
