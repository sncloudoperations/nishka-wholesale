import SearchableSelect from '../SearchableSelect';

const HeaderSection = ({
    customers,
    salesmen,
    branches,
    transactionTypes,
    formData,
    setFormData
}) => {

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    return (
        <div className="bg-white p-4 shadow-md mb-4 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

                {/* Customer Select */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">Select Customer</label>
                    <SearchableSelect
                        options={customers.map(c => ({ value: c.id, label: `${c.name} (${c.phone})` }))}
                        value={formData.customerId}
                        onChange={(val) => setFormData(prev => ({ ...prev, customerId: val }))}
                        placeholder="Select Customer"
                    />
                </div>

                {/* Salesman Select */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">Select Salesman</label>
                    <SearchableSelect
                        options={salesmen.map(s => ({ value: s.id, label: s.name }))}
                        value={formData.salesmanId}
                        onChange={(val) => setFormData(prev => ({ ...prev, salesmanId: val }))}
                        placeholder="Select Salesman"
                    />
                </div>

                {/* Branch Select */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">Select Branch</label>
                    <SearchableSelect
                        options={branches.map(b => ({ value: b.id, label: b.name }))}
                        value={formData.branchId}
                        onChange={(val) => setFormData(prev => ({ ...prev, branchId: val }))}
                        placeholder="Select Branch"
                    />
                </div>

                {/* Transaction Type */}
                <div className="col-span-2">
                    <label className="block text-[11px] font-medium text-gray-700 mb-0.5">Transaction Type</label>
                    <div className="h-7">
                        <SearchableSelect
                            options={transactionTypes.filter(t => !/pur|chase/i.test(t.name)).map(t => ({ value: t.id, label: t.name }))}
                            value={formData.transactionTypeId}
                            onChange={(val) => setFormData(prev => ({ ...prev, transactionTypeId: val }))}
                            placeholder="Select Type"
                            className="text-xs h-7 min-h-[28px]"
                        />
                    </div>
                </div>

                {/* Bill Date */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">Bill Date</label>
                    <input
                        type="date"
                        name="billDate"
                        value={formData.billDate}
                        onChange={handleChange}
                        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
                    />
                </div>

                {/* Global GST Rate */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">
                        Global GST Rate (%)
                        {formData.gstLocked && <span className="ml-2 text-xs text-red-500">(Locked)</span>}
                    </label>
                    <input
                        type="number"
                        name="globalGstRate"
                        value={formData.globalGstRate}
                        onChange={handleChange}
                        readOnly={formData.gstLocked}
                        className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm p-2 border ${formData.gstLocked ? 'bg-gray-100' : 'focus:border-indigo-500 focus:ring-indigo-500'}`}
                    />
                </div>

                {/* Board Rate (Implicitly Global) */}
                <div>
                    <label className="block text-sm font-medium text-gray-700">
                        Board Rate (99.5)
                        {formData.gstLocked && <span className="ml-2 text-xs text-red-500">(Locked)</span>}
                    </label>
                    <input
                        type="number"
                        name="boardRate"
                        value={formData.boardRate}
                        onChange={handleChange}
                        readOnly={formData.gstLocked}
                        placeholder="Tax Inclusive 99.5 Rate"
                        className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm p-2 border ${formData.gstLocked ? 'bg-gray-100' : 'focus:border-indigo-500 focus:ring-indigo-500'}`}
                    />
                </div>

                {/* Action: Lock Settings */}
                <div className="flex items-end">
                    {!formData.gstLocked ? (
                        <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, gstLocked: true }))}
                            className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 w-full"
                        >
                            Lock Rates & Start Billing
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, gstLocked: false }))}
                            className="bg-gray-500 text-white px-4 py-2 rounded shadow hover:bg-gray-600 w-full"
                        >
                            Unlock Rates
                        </button>
                    )}
                </div>

            </div>
        </div>
    );
};

export default HeaderSection;
