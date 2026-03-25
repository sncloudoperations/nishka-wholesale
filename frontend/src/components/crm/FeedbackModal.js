import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiStar, FiX, FiCheck, FiMessageSquare, FiTrendingUp, FiSmile, FiMeh, FiFrown, FiUser, FiCheckCircle } from 'react-icons/fi';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import SearchableSelect from '../SearchableSelect';
import { useTheme } from '@/context/ThemeContext';

export default function FeedbackModal({ isOpen, onClose, sale, onSave, editingFeedback = null }) {
    const [rating, setRating] = useState(editingFeedback?.rating || 0);
    const [hover, setHover] = useState(0);
    const [experience, setExperience] = useState(editingFeedback?.experience || 'GOOD');
    const [feedback, setFeedback] = useState(editingFeedback?.feedback || '');
    const [salesmanId, setSalesmanId] = useState(editingFeedback?.salesmanId || sale?.salesmanId || '');
    const [visitId, setVisitId] = useState(editingFeedback?.visitId || null);
    const [salesmen, setSalesmen] = useState([]);
    const [loading, setLoading] = useState(false);
    const { theme } = useTheme();

    const crmColor = 'rgb(97, 22, 61)';

    useEffect(() => {
        if (isOpen) {
            fetchSalesmen();
            if ((sale?.customerId || editingFeedback?.customerId) && !editingFeedback) {
                fetchLatestVisit();
            }
        }
    }, [isOpen]);

    const fetchSalesmen = async () => {
        try {
            const res = await api.get('/users');
            setSalesmen(res.data);
        } catch (err) {
            console.error("Failed to fetch salesmen", err);
        }
    };

    const fetchLatestVisit = async () => {
        try {
            const customerId = sale?.customerId || editingFeedback?.customerId;
            if (!customerId) return;
            const res = await api.get(`/crm/feedback/latest-visit/${customerId}`);
            if (res.data) {
                if (res.data.assignedTo) {
                    setSalesmanId(res.data.assignedTo);
                }
                setVisitId(res.data.id);
            }
        } catch (err) {
            console.error("Failed to fetch latest visit", err);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0) return toast.warning("Please provide a rating");

        setLoading(true);
        try {
            const payload = {
                customerId: sale?.customerId || editingFeedback?.customerId,
                saleId: sale?.id || editingFeedback?.saleId,
                visitId,
                salesmanId,
                rating,
                experience,
                feedback,
                source: editingFeedback?.source || (sale ? 'WALK-IN' : 'CALL')
            };

            if (editingFeedback) {
                await api.put(`/crm/feedback/${editingFeedback.id}`, payload);
                toast.success("Feedback updated successfully!");
            } else {
                await api.post('/crm/feedback', payload);
                toast.success("Feedback saved successfully!");
            }
            onSave();
            onClose();
        } catch (err) {
            toast.error(editingFeedback ? "Failed to update feedback" : "Failed to save feedback");
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const experienceTypes = [
        { id: 'HAPPY', icon: <FiSmile />, label: 'Happy', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
        { id: 'GOOD', icon: <FiTrendingUp />, label: 'Good', color: 'bg-blue-50 text-blue-700 border-blue-200' },
        { id: 'NEUTRAL', icon: <FiMeh />, label: 'Neutral', color: 'bg-slate-50 text-slate-700 border-slate-200' },
        { id: 'UNHAPPY', icon: <FiFrown />, label: 'Unhappy', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    ];

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                    className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-100 flex flex-col"
                >
                    {/* Header - Matching visits.js Entry Modal */}
                    <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <div>
                            <h2 className="text-xl font-bold text-slate-800 uppercase tracking-tight">
                                {editingFeedback ? 'Update Feedback' : 'Collect Feedback'}
                            </h2>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                Customer: {sale?.customer?.name || editingFeedback?.customer?.name || 'Walk-in'}
                            </p>
                        </div>
                        <button 
                            onClick={onClose} 
                            className="w-8 h-8 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-400 hover:text-rose-600 transition-all"
                        >
                            <FiX size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto max-h-[85vh] custom-scrollbar">
                        {/* Rating Section */}
                        <div className="space-y-3">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Overall Satisfaction</label>
                            <div className="flex justify-center gap-3 py-4 bg-slate-50 rounded-xl border border-slate-100">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        className="transition-transform active:scale-90"
                                        onMouseEnter={() => setHover(star)}
                                        onMouseLeave={() => setHover(0)}
                                        onClick={() => setRating(star)}
                                    >
                                        <FiStar
                                            size={32}
                                            className={`${(hover || rating) >= star ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} transition-colors duration-200`}
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Experience Type */}
                        <div className="space-y-3">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Experience Type</label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {experienceTypes.map((type) => (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => setExperience(type.id)}
                                        className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all ${
                                            experience === type.id 
                                            ? `${type.color} ring-2 ring-offset-1` 
                                            : 'bg-white text-slate-400 border-slate-100 hover:bg-slate-50'
                                        }`}
                                        style={experience === type.id ? { ringColor: crmColor } : {}}
                                    >
                                        {type.icon}
                                        {type.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Remarks */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Detailed Remarks</label>
                            <textarea
                                value={feedback}
                                onChange={(e) => setFeedback(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all h-24 placeholder:text-slate-400 font-medium"
                                placeholder="What did the customer say about our service?"
                            />
                        </div>

                        {/* Salesman Dropdown */}
                        <div className="space-y-1.5">
                            <div className="flex justify-between items-center px-1">
                                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Served By (Salesman)</label>
                                {visitId && (
                                    <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-tighter">
                                        Auto-Linked to Visit
                                    </span>
                                )}
                            </div>
                            <SearchableSelect
                                options={salesmen}
                                value={salesmanId}
                                onChange={(val) => setSalesmanId(val)}
                                placeholder="Select Salesman"
                                labelField="name"
                                valueField="id"
                                className="text-xs font-bold"
                                fixed={true}
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full btn shadow-lg text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            style={{ backgroundColor: crmColor }}
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <><FiCheckCircle size={18} /> {editingFeedback ? 'Update' : 'Save'} Feedback</>
                            )}
                        </button>
                    </form>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
