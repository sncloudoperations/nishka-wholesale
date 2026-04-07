import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiUploadCloud, FiFileText, FiCheckCircle, FiAlertCircle, FiDownload, FiChevronRight, FiDatabase, FiLoader } from 'react-icons/fi';
import api from '../lib/api';
import { toast } from 'react-toastify';

const ExcelImportModal = ({ isOpen, onClose, module, onSuccess }) => {
    const [step, setStep] = useState(1); // 1: Upload, 2: Preview, 3: Success
    const [file, setFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [validationData, setValidationData] = useState(null);
    const [isExecuting, setIsExecuting] = useState(false);
    const fileInputRef = useRef(null);

    if (!isOpen) return null;

    const handleDownloadTemplate = async () => {
        try {
            const response = await api.get(`/import/template/${module}`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `template_${module}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            toast.error("Failed to download template.");
        }
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files.length > 0) {
            const selectedFile = e.target.files[0];
            if (!selectedFile.name.endsWith('.xlsx') && !selectedFile.name.endsWith('.xls')) {
                toast.error("Please upload a valid Excel file (.xlsx or .xls)");
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleValidate = async () => {
        if (!file) {
            toast.error("Please select a file to upload.");
            return;
        }

        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await api.post(`/import/validate/${module}`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setValidationData(res.data);
            setStep(2);
        } catch (error) {
            toast.error(error.response?.data?.error || "Validation failed.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleExecute = async () => {
        if (validationData?.hasErrors || !validationData?.validRows?.length) {
            toast.error("Cannot import data with errors. Please fix them first.");
            return;
        }

        setIsExecuting(true);
        try {
            const res = await api.post(`/import/execute/${module}`, { rows: validationData.validRows });
            toast.success(`Successfully imported ${res.data.importedCount} records.`);
            setStep(3);
            if (onSuccess) onSuccess();
        } catch (error) {
             toast.error(error.response?.data?.error || "Import failed.");
        } finally {
            setIsExecuting(false);
        }
    };

    const resetModal = () => {
        setStep(1);
        setFile(null);
        setValidationData(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleClose = () => {
        resetModal();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            {/* Backdrop */}
            <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={handleClose}
            />

            {/* Modal Content */}
            <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="relative bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <FiDatabase className="text-primary" />
                            Import from Excel
                        </h2>
                        <p className="text-xs font-medium text-slate-500 mt-0.5">Bulk upload data efficiently and securely</p>
                    </div>
                    <button onClick={handleClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all">
                        <FiX size={20} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                                {/* Tip Section & Download */}
                                <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 flex items-start gap-4">
                                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg shrink-0">
                                        <FiInfo size={20} />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="text-sm font-bold text-blue-900 mb-1">Download the Template First</h4>
                                        <p className="text-xs text-blue-700/80 leading-relaxed mb-3">
                                            To ensure a flawless import, please use our provided Excel template. Do not change the column headers. Check the "Instructions" sheet for validation rules.
                                        </p>
                                        <button onClick={handleDownloadTemplate} className="flex items-center gap-2 text-xs font-bold text-blue-700 bg-white hover:bg-blue-50 px-4 py-2 rounded-lg border border-blue-200 transition-all shadow-sm">
                                            <FiDownload /> Download Template
                                        </button>
                                    </div>
                                </div>

                                {/* Dropzone */}
                                <div 
                                    className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${file ? 'border-primary/50 bg-primary/5' : 'border-slate-200 hover:border-primary/30 hover:bg-slate-50'}`}
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleFileChange} />
                                    
                                    <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
                                        {file ? <FiFileText size={28} /> : <FiUploadCloud size={28} />}
                                    </div>
                                    
                                    <h3 className="text-sm font-bold text-slate-800 mb-1">
                                        {file ? file.name : "Click to upload Excel file"}
                                    </h3>
                                    <p className="text-xs text-slate-500 font-medium">
                                        {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "Supported formats: .xlsx, .xls (Max 10MB)"}
                                    </p>
                                </div>
                            </motion.div>
                        )}

                        {step === 2 && validationData && (
                            <motion.div key="step2" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                                {/* Summary Cards */}
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                                        <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Total Rows</div>
                                        <div className="text-2xl font-black text-slate-800">{validationData.totalRows}</div>
                                    </div>
                                    <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                                        <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">Valid Rows</div>
                                        <div className="text-2xl font-black text-emerald-700">{validationData.totalRows - validationData.errorCount}</div>
                                    </div>
                                    <div className={`${validationData.errorCount > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'} rounded-xl p-4 border`}>
                                        <div className={`text-xs font-bold uppercase tracking-wider mb-1 ${validationData.errorCount > 0 ? 'text-red-600' : 'text-slate-500'}`}>Errors Found</div>
                                        <div className={`text-2xl font-black ${validationData.errorCount > 0 ? 'text-red-700' : 'text-slate-800'}`}>{validationData.errorCount}</div>
                                    </div>
                                </div>

                                {/* Validation Table */}
                                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                    <div className="max-h-[300px] overflow-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-slate-50 sticky top-0 z-10 text-xs text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                                                <tr>
                                                    <th className="p-3 w-16 text-center">Row</th>
                                                    <th className="p-3 w-32">Status</th>
                                                    <th className="p-3">Details / Data preview</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 bg-white">
                                                {validationData.report.map((r, i) => (
                                                    <tr key={i} className={r.status === 'ERROR' ? 'bg-red-50/30' : ''}>
                                                        <td className="p-3 text-center text-slate-500 font-medium">{r.rowNumber}</td>
                                                        <td className="p-3">
                                                            {r.status === 'ERROR' ? (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-100 text-red-700 text-xs font-bold"><FiAlertCircle /> ERROR</span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-700 text-xs font-bold"><FiCheckCircle /> VALID</span>
                                                            )}
                                                        </td>
                                                        <td className="p-3">
                                                            {r.status === 'ERROR' ? (
                                                                <ul className="text-xs text-red-600 font-medium space-y-1 list-disc list-inside">
                                                                    {r.errors.map((e, idx) => <li key={idx}><strong>{e.column}:</strong> {e.message}</li>)}
                                                                </ul>
                                                            ) : (
                                                                <div className="text-xs text-slate-500 truncate max-w-md font-mono bg-slate-50 p-1.5 rounded">{JSON.stringify(r.data)}</div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {validationData.hasErrors && (
                                    <div className="flex items-start gap-3 p-4 bg-red-50 text-red-800 rounded-xl border border-red-100 text-sm font-medium">
                                        <FiAlertCircle className="mt-0.5 shrink-0" size={18} />
                                        <p>
                                            <strong>Import Blocked.</strong> The uploaded file contains errors. Please fix the highlighted issues in your Excel file and upload again.
                                            This ensures data integrity and prevents partial imports.
                                        </p>
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {step === 3 && (
                            <motion.div key="step3" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center justify-center py-10 text-center">
                                <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
                                    <FiCheckCircle size={40} />
                                </div>
                                <h3 className="text-2xl font-black text-slate-800 mb-2">Import Successful!</h3>
                                <p className="text-slate-500 font-medium mb-6">Your data has been successfully validated and imported into the system securely.</p>
                                <button onClick={handleClose} className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg shadow-slate-900/20 hover:bg-slate-800 transition-all">
                                    Done & Close
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Footer */}
                {step !== 3 && (
                    <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                        {step === 1 ? (
                            <>
                                <button onClick={handleClose} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm tracking-wide hover:bg-white transition-all">Cancel</button>
                                <button 
                                    onClick={handleValidate} 
                                    disabled={!file || isUploading}
                                    className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-sm tracking-wide hover:bg-primary-dark transition-all shadow-md flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isUploading ? <><FiLoader className="animate-spin" /> Verifying...</> : <>Verify Data <FiChevronRight /></>}
                                </button>
                            </>
                        ) : step === 2 ? (
                            <>
                                <button onClick={resetModal} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm tracking-wide hover:bg-white transition-all">Start Over</button>
                                <button 
                                    onClick={handleExecute} 
                                    disabled={validationData.hasErrors || isExecuting}
                                    className="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm tracking-wide hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isExecuting ? <><FiLoader className="animate-spin" /> Importing...</> : <>Confirm & Execute <FiDatabase /></>}
                                </button>
                            </>
                        ) : null}
                    </div>
                )}
            </motion.div>
        </div>
    );
};

// Simple FiInfo alternative inline to prevent extra imports
const FiInfo = (props) => (
    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" {...props}>
        <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>
    </svg>
);

export default ExcelImportModal;
