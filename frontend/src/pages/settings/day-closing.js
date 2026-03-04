import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { toast } from 'react-toastify';
import { FiCalendar, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import ProfessionalModal from '@/components/ProfessionalModal';
import { useTheme } from '@/context/ThemeContext';
import SearchableSelect from '@/components/SearchableSelect';

export default function DayClosing() {
    const { refreshTheme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [branches, setBranches] = useState([]);
    const [selectedBranchId, setSelectedBranchId] = useState(null);
    const [selectedBranch, setSelectedBranch] = useState(null);
    const [user, setUser] = useState(null);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        setUser(storedUser);
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            const res = await api.get('/branches');
            setBranches(res.data);

            const storedUser = JSON.parse(localStorage.getItem('user'));
            if (storedUser?.branchId) {
                const myBranch = res.data.find(b => b.id === storedUser.branchId);
                if (myBranch) {
                    setSelectedBranchId(myBranch.id);
                    setSelectedBranch(myBranch);
                }
            } else if (res.data.length > 0) {
                setSelectedBranchId(res.data[0].id);
                setSelectedBranch(res.data[0]);
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to load branches');
        }
    };

    const handleBranchChange = (val) => {
        const bId = parseInt(val);
        setSelectedBranchId(bId);
        const branch = branches.find(b => b.id === bId);
        setSelectedBranch(branch);
    };

    const handleDayClosingClick = () => {
        if (!selectedBranchId) return toast.error("Please select a branch");
        setIsConfirmOpen(true);
    };

    const confirmDayClosing = async () => {
        setIsConfirmOpen(false);
        setLoading(true);
        try {
            const res = await api.post(`/branches/${selectedBranchId}/day-closing`);
            toast.success(res.data.message);

            // Update local state
            if (res.data.newDate) {
                const updatedBranches = branches.map(b =>
                    b.id === selectedBranchId ? { ...b, billDate: res.data.newDate } : b
                );
                setBranches(updatedBranches);
                setSelectedBranch({ ...selectedBranch, billDate: res.data.newDate });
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
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                        <FiCalendar /> Day Closing
                    </h1>
                    <p className="text-slate-500 text-sm">Manage daily business closure and date advancement per branch.</p>
                </div>
                {user?.role === 'admin' && (
                    <div className="w-64">
                        <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block">Select Branch</label>
                        <SearchableSelect
                            options={branches.map(b => ({ label: b.name, value: b.id }))}
                            value={selectedBranchId}
                            onChange={handleBranchChange}
                            placeholder="Select Branch"
                        />
                    </div>
                )}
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
                            {selectedBranch ? formatDate(selectedBranch.billDate) : 'Select a branch'}
                        </h2>
                        <p className="text-sm text-slate-500">
                            {selectedBranch?.name || '---'}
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
                                <li>Ensure all Pending Sales for this branch are completed.</li>
                                <li>Ensure all Purchase entries for this branch are finalized.</li>
                                <li>Review pending Stock Transfers for this branch.</li>
                            </ul>
                        </div>

                        <button
                            onClick={handleDayClosingClick}
                            disabled={loading || !selectedBranchId}
                            className={`w-full py-3 px-4 rounded-lg text-white font-bold shadow-md transition-all flex items-center justify-center gap-2
                                ${loading || !selectedBranchId ? 'bg-slate-400 cursor-not-allowed' : 'bg-primary hover:bg-primary-dark hover:shadow-lg active:scale-95'}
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
                message={`Are you sure you want to close the day for ${selectedBranch?.name}? This action will advance the business date to the next day.`}
                confirmText="Yes, Close Day"
                type="danger"
                details={[
                    { label: 'Branch', value: selectedBranch?.name },
                    { label: 'Current Date', value: formatDate(selectedBranch?.billDate) },
                    { label: 'Action', value: 'Advance to Next Day' }
                ]}
            />
        </div>
    );
}
