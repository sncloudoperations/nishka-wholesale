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
  const [empSearchQuery, setEmpSearchQuery] = useState('');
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
      case 1: 
        if (!formData.name?.trim()) {
          toast.error("Supplier/Company Name is mandatory");
          return false;
        }
        return true;
      case 2: 
        if (!formData.address?.trim()) {
          toast.error("Registered Office Address is required");
          return false;
        }
        if (!formData.state) {
          toast.error("Please select a State");
          return false;
        }
        return true;
      case 5: 
        if (!formData.assignedTo) {
          toast.error("Please assign an Approval Manager");
          return false;
        }
        return true;
      default: return true;
    }
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const prevStep = () => setCurrentStep(prev => prev - 1);

  const getStatusBadge = (status) => {
    const statusLower = status?.toLowerCase();
    const styles = {
      'verified': 'bg-emerald-50 text-emerald-600 border-emerald-100 ring-emerald-500/10',
      'approved': 'bg-emerald-50 text-emerald-600 border-emerald-100 ring-emerald-500/10',
      'rejected': 'bg-rose-50 text-rose-600 border-rose-100 ring-rose-500/10',
      'pending': 'bg-amber-50 text-amber-600 border-amber-100 ring-amber-500/10'
    };
    
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-black border ring-1 tracking-tight ${styles[statusLower] || styles.pending}`}>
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
                    <div className="flex justify-end gap-1 items-center">
                      {supplier.approvalStatus === 'Pending' && (
                        <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-100 mr-2">
                          <button onClick={() => handleApprove(supplier.id, 'Approved')} className="p-1.5 text-emerald-600 hover:bg-white hover:shadow-sm rounded-lg transition-all" title="Approve"><FiCheckCircle size={16}/></button>
                          <button onClick={() => handleApprove(supplier.id, 'Rejected')} className="p-1.5 text-rose-600 hover:bg-white hover:shadow-sm rounded-lg transition-all" title="Reject"><FiX size={16}/></button>
                        </div>
                      )}
                      <button onClick={() => openEdit(supplier)} className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-primary hover:bg-primary/5 rounded-xl transition-all" title="Edit"><FiEdit2 size={16}/></button>
                      <button onClick={() => handleDelete(supplier.id)} className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all" title="Delete"><FiTrash2 size={16}/></button>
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-hidden">
          <div className="bg-white rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] w-full max-w-2xl max-h-[95vh] overflow-hidden flex flex-col border border-white/20 animate-in fade-in zoom-in duration-300">
            
            {/* Header */}
            <div className="p-8 pb-6 border-b border-slate-100 flex justify-between items-start bg-slate-50/30 backdrop-blur-md sticky top-0 z-10">
              <div className="flex flex-col">
                <h2 className="text-2xl font-black text-slate-800 leading-tight tracking-tight">
                  {isEdit ? 'Update Onboarding' : 'Supplier Onboarding'}
                </h2>
                <div className="flex items-center gap-3 mt-3">
                  {[1, 2, 3, 4, 5].map(step => (
                    <div key={step} className="flex items-center">
                      <div 
                        className={`h-2 w-10 rounded-full transition-all duration-700 ${step <= currentStep ? 'bg-primary shadow-[0_0_12px_rgba(var(--primary-rgb),0.4)]' : 'bg-slate-200'}`}
                      />
                      {step < 5 && <div className="w-1 h-1 rounded-full bg-slate-200 mx-1" />}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-3">
                   <span className="bg-primary/10 text-primary text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider">Step {currentStep} of 5</span>
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{currentStep === 5 ? 'Final Review' : 'In Progress'}</span>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)} 
                className="w-11 h-11 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:rotate-90 hover:bg-rose-50 transition-all duration-300 shadow-sm group"
              >
                <FiX size={22} className="group-hover:scale-110 transition-transform"/>
              </button>
            </div>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto p-10">
              <form onSubmit={handleSubmit} className="space-y-8">
                
                {/* Step 1: Basic Details */}
                {currentStep === 1 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 pb-10">
                    <div className="bg-primary/5 p-8 rounded-[2rem] border border-primary/10 mb-2 relative overflow-hidden group">
                       <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                         <FiUserCheck size={64} className="text-primary" />
                       </div>
                       <h3 className="text-xl font-black text-primary flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20"><FiUserCheck /></span>
                        Basic Information
                       </h3>
                       <p className="text-sm font-medium text-slate-500 mt-2">Identify the core identity and contact persona of the vendor organization.</p>
                    </div>

                    <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                            Supplier / Company Name <span className="text-rose-500 font-black">*</span>
                          </label>
                          <input 
                            required 
                            className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner" 
                            value={formData.name} 
                            onChange={e => setFormData({ ...formData, name: e.target.value })} 
                            placeholder="e.g. Acme Gold Refining Ltd." 
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Primary Contact Person</label>
                          <input className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner" value={formData.contactPerson} onChange={e => setFormData({ ...formData, contactPerson: e.target.value })} placeholder="Full Name" />
                        </div>
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Phone Number</label>
                          <input className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 font-mono placeholder:text-slate-300 shadow-inner" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 ..." />
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Email Address</label>
                          <input type="email" className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} placeholder="vendor@collaboration.com" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Address Details */}
                {currentStep === 2 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 pb-10">
                    <div className="bg-primary/5 p-8 rounded-[2rem] border border-primary/10 mb-2 relative overflow-hidden group">
                       <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                         <FiMapPin size={64} className="text-primary" />
                       </div>
                       <h3 className="text-xl font-black text-primary flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20"><FiMapPin /></span>
                        Logistics & HQ Address
                       </h3>
                       <p className="text-sm font-medium text-slate-500 mt-2">Specify where the supplier is headquartered to ensure logistical tracking.</p>
                    </div>

                    <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                            Registered Office Address <span className="text-rose-500 font-black">*</span>
                          </label>
                          <textarea className="w-full p-6 h-32 rounded-3xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 placeholder:text-slate-300 resize-none shadow-inner" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} placeholder="Building, Street, Area..."></textarea>
                        </div>
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">City</label>
                          <input className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner" value={formData.city} onChange={e => setFormData({ ...formData, city: e.target.value })} placeholder="City" />
                        </div>
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                            State <span className="text-rose-500 font-black">*</span>
                          </label>
                          <div className="relative">
                            <select className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 appearance-none shadow-inner" value={formData.state} onChange={e => setFormData({ ...formData, state: e.target.value })}>
                              <option value="">Choose State</option>
                              {states.map(state => <option key={state.id} value={state.name}>{state.name}</option>)}
                            </select>
                            <FiMapPin className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          </div>
                        </div>
                        <div className="md:col-span-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">Pincode</label>
                          <input className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 font-mono placeholder:text-slate-300 shadow-inner" value={formData.pincode} onChange={e => setFormData({ ...formData, pincode: e.target.value })} placeholder="600001" maxLength={6} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 3: Business & Tax */}
                {currentStep === 3 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 pb-10">
                    <div className="bg-primary/5 p-8 rounded-[2rem] border border-primary/10 mb-2 relative overflow-hidden group">
                       <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                         <FiFileText size={64} className="text-primary" />
                       </div>
                       <h3 className="text-xl font-black text-primary flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20"><FiFileText /></span>
                        Tax & Compliance
                       </h3>
                       <p className="text-sm font-medium text-slate-500 mt-2">Verify business legitimacy via real-time GSTN and PAN authentication.</p>
                    </div>
                    
                    <div className="p-8 rounded-[2.5rem] bg-slate-900 border border-slate-800 shadow-2xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 blur-[64px]" />
                      <label className="text-[11px] font-black text-primary uppercase tracking-[0.2em] mb-4 block">GSTIN Smart Lookup</label>
                      <div className="flex gap-4">
                        <input 
                          className="flex-1 h-16 px-6 rounded-2xl bg-white/5 border border-white/10 focus:border-primary/50 focus:bg-white/10 focus:ring-4 focus:ring-primary/10 transition-all font-mono uppercase font-black text-white text-xl tracking-widest placeholder:text-slate-600" 
                          placeholder="15-Digit GSTIN" 
                          value={formData.gstin} 
                          onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} 
                          maxLength={15} 
                        />
                        <button 
                          type="button" 
                          onClick={verifyGSTIN} 
                          disabled={verifyingGST || formData.gstin.length !== 15} 
                          className="px-10 bg-primary text-white rounded-2xl font-black hover:shadow-[0_0_32px_rgba(var(--primary-rgb),0.4)] hover:-translate-y-0.5 transition-all flex items-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                        >
                          {verifyingGST ? <FiLoader className="animate-spin"/> : gstVerified ? <FiCheckCircle size={20}/> : 'Verify Now'}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 mt-4">
                        <div className="flex -space-x-2">
                           {[1,2,3].map(i => <div key={i} className="w-5 h-5 rounded-full border-2 border-slate-900 bg-slate-800" />)}
                        </div>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Authenticated via GSTN Real-time API Gateway
                        </p>
                      </div>
                    </div>

                    <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">PAN Number</label>
                          <input className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-black uppercase text-slate-700 font-mono placeholder:text-slate-300 shadow-inner" value={formData.panNumber} onChange={e => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" maxLength={10} />
                        </div>
                        <div>
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">TDS Applicability</label>
                          <div className="relative">
                            <select className="w-full h-14 px-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white focus:ring-4 focus:ring-primary/5 transition-all font-bold text-slate-700 appearance-none shadow-inner" value={formData.tdsId} onChange={e => setFormData({ ...formData, tdsId: e.target.value })}>
                              <option value="">Exempt / No TDS</option>
                              {tdsRules.map(rule => <option key={rule.id} value={rule.id}>{rule.sectionCode} - {rule.rateWithPan}%</option>)}
                            </select>
                            <FiCheckCircle className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 4: KYC Uploads */}
                {currentStep === 4 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 pb-10">
                    <div className="bg-primary/5 p-8 rounded-[2rem] border border-primary/10 mb-2 relative overflow-hidden group">
                       <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                         <FiUpload size={64} className="text-primary" />
                       </div>
                       <h3 className="text-xl font-black text-primary flex items-center gap-3">
                        <span className="w-10 h-10 rounded-2xl bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/20"><FiUpload /></span>
                        KYC Digital Vault
                       </h3>
                       <p className="text-sm font-medium text-slate-500 mt-2">Securely upload scanned business and tax compliance documentation.</p>
                    </div>
                    
                    <div className="grid grid-cols-1 gap-4">
                      {['gstCertificate', 'panCard', 'idProof'].map(field => (
                        <div key={field} className="relative group p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2.5rem] hover:border-primary/50 hover:bg-white hover:shadow-xl transition-all flex items-center justify-between">
                           <div className="flex items-center gap-6">
                              <div className={`w-16 h-16 rounded-[1.5rem] shadow-sm flex items-center justify-center transition-all ${files[field] ? 'bg-emerald-50 text-emerald-500' : 'bg-white text-slate-300 group-hover:text-primary group-hover:scale-110'}`}>
                                {files[field] ? <FiCheckCircle size={32}/> : <FiFileText size={32}/>}
                              </div>
                              <div>
                                <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em]">{field.replace(/([A-Z])/g, ' $1')}</h4>
                                <p className={`text-base font-black mt-1 ${files[field] ? 'text-emerald-700' : 'text-slate-500'}`}>
                                  {files[field] ? files[field].name : 'Click to upload document'}
                                </p>
                                <p className="text-[11px] font-bold text-slate-400 mt-1">Accepted: PDF, JPEG, PNG (Max 5MB)</p>
                              </div>
                           </div>
                           <label className="cursor-pointer bg-white px-8 h-12 rounded-xl text-[11px] font-black uppercase tracking-widest text-primary hover:bg-primary hover:text-white transition-all shadow-md border-2 border-primary/5 hover:border-transparent flex items-center justify-center">
                              Select File
                             <input type="file" className="hidden" accept=".pdf,.jpeg,.jpg,.png" onChange={e => handleFileChange(e, field)} />
                           </label>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Step 5: Approval Assignment */}
                {currentStep === 5 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-500 pb-10">
                    <div className="bg-emerald-50/50 p-8 rounded-[2rem] border border-emerald-100 mb-2 text-center relative overflow-hidden group">
                       <FiUserCheck size={96} className="absolute -bottom-4 -right-4 text-emerald-500 opacity-5 group-hover:opacity-10 transition-opacity" />
                       <h3 className="text-xl font-black text-emerald-800">Assign for Approval</h3>
                       <p className="text-sm font-medium text-emerald-600 mt-2">Select an internal manager to verify and activate this vendor profile.</p>
                    </div>
                    
                    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                      <div className="relative mb-2">
                        <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input 
                          type="text"
                          placeholder="Search Approver by Name or Role..."
                          className="w-full h-14 pl-14 pr-6 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-primary/20 focus:bg-white transition-all text-sm font-black shadow-inner tracking-tight placeholder:text-slate-300"
                          value={empSearchQuery}
                          onChange={(e) => setEmpSearchQuery(e.target.value)}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[360px] overflow-y-auto pr-2 custom-scrollbar p-1">
                        {employees.filter(emp => 
                          emp.name.toLowerCase().includes(empSearchQuery.toLowerCase()) || 
                          emp.role.toLowerCase().includes(empSearchQuery.toLowerCase())
                        ).map(emp => (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => setFormData({ ...formData, assignedTo: emp.id })}
                            className={`p-5 rounded-[2rem] text-left border-3 transition-all flex items-center gap-4 relative group ${formData.assignedTo === emp.id ? 'border-primary bg-primary/5 shadow-2xl shadow-primary/20 scale-[1.02]' : 'border-slate-50 bg-slate-50 hover:border-primary/20 hover:bg-white hover:shadow-xl hover:scale-[1.01]'}`}
                          >
                             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl transition-all ${formData.assignedTo === emp.id ? 'bg-primary text-white rotate-6' : 'bg-white shadow-md text-slate-400 group-hover:text-primary group-hover:-rotate-3'}`}>
                                {emp.name.charAt(0)}
                             </div>
                             <div className="flex flex-col min-w-0">
                                <span className={`text-base font-black truncate tracking-tight ${formData.assignedTo === emp.id ? 'text-primary' : 'text-slate-700'}`}>{emp.name}</span>
                                <div className="flex flex-wrap gap-1.5 mt-1">
                                   <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-lg tracking-widest ${formData.assignedTo === emp.id ? 'bg-primary text-white shadow-sm' : 'bg-slate-200 text-slate-500'}`}>{emp.role}</span>
                                   {emp.branch?.name && <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 px-2 py-1 rounded-lg">@{emp.branch.name}</span>}
                                </div>
                             </div>
                             {formData.assignedTo === emp.id && (
                               <div className="absolute top-4 right-4 w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/30 animate-in zoom-in duration-300">
                                 <FiCheck size={14} />
                               </div>
                             )}
                          </button>
                        ))}
                      </div>
                      {employees.length > 0 && employees.filter(emp => 
                        emp.name.toLowerCase().includes(empSearchQuery.toLowerCase()) || 
                        emp.role.toLowerCase().includes(empSearchQuery.toLowerCase())
                      ).length === 0 && (
                        <div className="text-center py-16 bg-slate-50 rounded-[2.5rem] border border-dashed border-slate-200">
                          <FiSearch size={48} className="mx-auto text-slate-200 mb-4" />
                          <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-xs">No matching approver discovered</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </form>
            </div>

            {/* Footer */}
            <div className="p-8 bg-slate-50/50 border-t border-slate-100 flex justify-between gap-4 sticky bottom-0 backdrop-blur-md">
              {currentStep > 1 && (
                <button 
                  onClick={prevStep} 
                  className="px-8 h-14 rounded-2xl bg-white border border-slate-200 text-slate-600 font-bold flex items-center gap-2 hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95 shadow-sm"
                >
                  <FiArrowLeft/> Previous
                </button>
              )}
              <div className="flex-1"></div>
              {currentStep < 5 ? (
                <button 
                  onClick={nextStep} 
                  className="px-10 h-14 rounded-2xl bg-primary text-white font-black flex items-center gap-2 hover:shadow-2xl hover:shadow-primary/30 transition-all hover:-translate-y-0.5 active:scale-95"
                >
                  Continue Journey <FiArrowRight/>
                </button>
              ) : (
                <button 
                  onClick={handleSubmit} 
                  className="px-12 h-14 rounded-2xl bg-emerald-500 text-white font-black flex items-center gap-2 hover:shadow-2xl hover:shadow-emerald-500/30 transition-all hover:-translate-y-0.5 active:scale-95"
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
