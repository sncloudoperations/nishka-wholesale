import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiCalendar, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import { useTheme } from '@/context/ThemeContext';

export default function DayClosing() {
    const { refreshTheme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [currentDate, setCurrentDate] = useState(null);

    const [companyName, setCompanyName] = useState('');
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    useEffect(() => {
        fetchCompanyProfile();
    }, []);

    const fetchCompanyProfile = async () => {
        try {
            const res = await api.get('/company');
            if (res.data) {
                setCurrentDate(res.data.billDate);
                setCompanyName(res.data.companyName);
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to load company profile');
        }
    };

    const handleDayClosingClick = () => {
        setIsConfirmOpen(true);
    };

    const confirmDayClosing = async () => {
        setIsConfirmOpen(false);
        setLoading(true);
        try {
            const res = await api.post('/company/day-closing');
            toast.success(res.data.message);

            // Update local state
            if (res.data.newDate) {
                setCurrentDate(res.data.newDate);
                refreshTheme(); // Sync global theme state
            }
        } catch (error) {
            console.error(error);
            const reason = error.response?.data?.reason || error.response?.data?.error || 'Day closing failed';
            toast.error(reason, { autoClose: 5000 });
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Loading...';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                    <FiCalendar /> Day Closing
                </h1>
                <p className="text-slate-500 text-sm">Manage daily business closure and date advancement.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Current Status Card */}
                <div className="card bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                    <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center gap-2">
                        Current Operating Date
                    </h3>

                    <div className="flex flex-col items-center justify-center py-8">
                        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                            <FiCalendar className="text-3xl text-primary" />
                        </div>
                        <h2 className="text-3xl font-bold text-slate-800 mb-2">
                            {formatDate(currentDate)}
                        </h2>
                        <p className="text-sm text-slate-500">
                            {companyName}
                        </p>
                    </div>
                </div>

                {/* Actions Card */}
                <div className="card bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                    <h3 className="text-sm font-bold text-slate-400 uppercase mb-4 flex items-center gap-2">
                        Actions
                    </h3>

                    <div className="space-y-6">
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                            <h4 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                                <FiAlertCircle /> Before Closing
                            </h4>
                            <ul className="text-sm text-blue-700 space-y-2 list-disc pl-4">
                                <li>Ensure all Pending Sales are completed or cancelled.</li>
                                <li>Ensure all Purchase entries are finalized.</li>
                                <li>Review pending Stock Transfers for the day.</li>
                            </ul>
                        </div>

                        <button
                            onClick={handleDayClosingClick}
                            disabled={loading}
                            className={`w-full py-3 px-4 rounded-lg text-white font-bold shadow-md transition-all flex items-center justify-center gap-2
                                ${loading ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary hover:bg-primary-dark hover:shadow-lg active:scale-95'}
                            `}
                        >
                            {loading ? (
                                <>Processing...</>
                            ) : (
                                <>
                                    <FiCheckCircle /> Perform Day Closing
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            <ProfessionalModal
                isOpen={isConfirmOpen}
                onClose={() => setIsConfirmOpen(false)}
                onConfirm={confirmDayClosing}
                title="Confirm Day Closing"
                message="Are you sure you want to close the day? This action will advance the business date to the next day. Please ensure all physical cash and stock verification is complete."
                confirmText="Yes, Close Day"
                type="danger"
                details={[
                    { label: 'Current Date', value: formatDate(currentDate) },
                    { label: 'Action', value: 'Advance to Next Day' }
                ]}
            />
        </div>
    );
}
