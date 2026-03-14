import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiStar, FiX, FiCheck, FiMessageSquare, FiTrendingUp, FiSmile, FiMeh, FiFrown } from 'react-icons/fi';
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
    const [loading, setLoading] = useState(false);
    const { theme } = useTheme();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0) return toast.warning("Please provide a rating");

        setLoading(true);
        try {
            const payload = {
                customerId: sale?.customerId || editingFeedback?.customerId,
                saleId: sale?.id || editingFeedback?.saleId,
                salesmanId,
                rating,
                experience,
                feedback,
                source: editingFeedback?.source || 'CALL'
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
        { id: 'HAPPY', icon: <FiSmile className="text-emerald-500" />, label: 'Happy', color: 'bg-emerald-50 border-emerald-100' },
        { id: 'GOOD', icon: <FiTrendingUp className="text-blue-500" />, label: 'Good', color: 'bg-blue-50 border-blue-100' },
        { id: 'NEUTRAL', icon: <FiMeh className="text-amber-500" />, label: 'Neutral', color: 'bg-amber-50 border-amber-100' },
        { id: 'UNHAPPY', icon: <FiFrown className="text-rose-500" />, label: 'Unhappy', color: 'bg-rose-50 border-rose-100' },
    ];

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100"
                >
                    <div className="p-8 border-b border-slate-100 bg-slate-50/30 flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight">{editingFeedback ? 'Update Feedback' : 'Collect Feedback'}</h2>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Customer: {sale?.customer?.name || editingFeedback?.customer?.name}</p>
                        </div>
                        <button onClick={onClose} className="w-10 h-10 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all shadow-sm">
                            <FiX size={20} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="p-8 space-y-8">
                        {/* Rating Stars */}
                        <div className="text-center space-y-4">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Overall Satisfaction</label>
                            <div className="flex justify-center gap-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        className="transition-all transform active:scale-95"
                                        onMouseEnter={() => setHover(star)}
                                        onMouseLeave={() => setHover(0)}
                                        onClick={() => setRating(star)}
                                    >
                                        <FiStar
                                            size={44}
                                            className={`${(hover || rating) >= star ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} transition-colors duration-200`}
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Experience Selector */}
                        <div className="space-y-4">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Experience Type</label>
                            <div className="grid grid-cols-4 gap-3">
                                {experienceTypes.map((type) => (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => setExperience(type.id)}
                                        className={`flex flex-col items-center justify-center p-4 rounded-3xl border transition-all ${experience === type.id ? `${type.color} ring-2 scale-105 shadow-md` : 'bg-slate-50 border-transparent grayscale opacity-60 hover:grayscale-0 hover:opacity-100'
                                            }`}
                                        style={experience === type.id ? { '--tw-ring-color': `${theme.primaryColor}33` } : {}}
                                    >
                                        <span className="text-2xl mb-1">{type.icon}</span>
                                        <span className="text-[9px] font-black uppercase tracking-tight">{type.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Text Feedback */}
                        <div className="space-y-2">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Detailed Remarks</label>
                            <textarea
                                value={feedback}
                                onChange={(e) => setFeedback(e.target.value)}
                                className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[2rem] focus:outline-none focus:ring-4 transition-all font-medium text-slate-700 min-h-[120px] resize-none"
                                style={{ '--tw-ring-color': `${theme.primaryColor}1a` }}
                                placeholder="What did the customer say about our service?"
                            />
                        </div>

                        {/* Salesman Selection */}
                        <div className="space-y-2">
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Served By (Salesman)</label>
                            <SearchableSelect
                                apiEndpoint="/users"
                                value={salesmanId}
                                onChange={(val) => setSalesmanId(val)}
                                placeholder="Search Salesman..."
                                labelField="name"
                                valueField="id"
                                className="font-bold"
                                fixed={true}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full text-white py-5 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl active:scale-[0.98] disabled:opacity-50"
                            style={{ backgroundColor: theme.primaryColor, boxShadow: `0 20px 25px -5px ${theme.primaryColor}33` }}
                        >
                            {loading ? 'Processing...' : (editingFeedback ? 'Update Feedback' : 'Submit Feedback')}
                        </button>
                    </form>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}
