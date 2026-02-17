import { useState, useEffect } from 'react';

import { FiDatabase, FiPlay, FiRefreshCw, FiTrash2, FiEdit2, FiSave, FiX, FiSearch, FiPlus } from 'react-icons/fi';
import api from '@/lib/api';
import { toast } from 'react-hot-toast';
import { useTheme } from '@/context/ThemeContext';

export default function SqlEditor() {
    const { theme } = useTheme();
    const [activeTab, setActiveTab] = useState('browser'); // 'browser', 'query', 'history'
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState('');
    const [tableData, setTableData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [pagination, setPagination] = useState({ page: 1, pageSize: 50, totalCount: 0, totalPages: 0 });

    // SQL Query State
    const [query, setQuery] = useState('SELECT * FROM "User" LIMIT 10;');
    const [queryResult, setQueryResult] = useState(null);
    const [queryError, setQueryError] = useState(null);

    // History State
    const [history, setHistory] = useState([]);
    const [historySearch, setHistorySearch] = useState('');
    const [historyStatus, setHistoryStatus] = useState('ALL');

    // Filter History
    const filteredHistory = history.filter(log => {
        const matchesSearch = log.query.toLowerCase().includes(historySearch.toLowerCase()) ||
            (log.user?.username || '').toLowerCase().includes(historySearch.toLowerCase());
        const matchesStatus = historyStatus === 'ALL' || log.status === historyStatus;
        return matchesSearch && matchesStatus;
    });

    // Table Search
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchTables();
    }, []);

    useEffect(() => {
        if (selectedTable) {
            setPagination(prev => ({ ...prev, page: 1 })); // Reset to page 1 on table change
            fetchTableData(1);
        }
    }, [selectedTable]);

    useEffect(() => {
        if (activeTab === 'history') {
            fetchHistory();
        }
    }, [activeTab]);

    const fetchTables = async () => {
        try {
            const res = await api.get('/data/tables');
            setTables(res.data);
        } catch (error) {
            toast.error('Failed to fetch tables');
            console.error(error);
        }
    };

    const fetchTableData = async (page = 1) => {
        if (!selectedTable) return;
        setLoading(true);
        try {
            const res = await api.get('/data/table-data', {
                params: { tableName: selectedTable, page, pageSize: pagination.pageSize }
            });
            setTableData(res.data.data);
            setPagination(res.data.pagination || { ...pagination, page });
        } catch (error) {
            toast.error('Failed to fetch table data');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/data/history');
            setHistory(res.data);
        } catch (error) {
            toast.error('Failed to fetch history');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleExecuteQuery = async () => {
        setLoading(true);
        setQueryError(null);
        setQueryResult(null);
        try {
            const res = await api.post('/data/execute', { query });
            setQueryResult(res.data);
            toast.success('Query executed successfully');
        } catch (error) {
            setQueryError(error.response?.data?.error || error.message);
            toast.error('Query execution failed');
        } finally {
            setLoading(false);
        }
    };

    const applyTemplate = (type) => {
        const table = selectedTable || 'TableName';
        let template = '';
        switch (type) {
            case 'SELECT':
                template = `SELECT * FROM "${table}" LIMIT 100;`;
                break;
            case 'INSERT':
                template = `INSERT INTO "${table}" (col1, col2) VALUES (val1, val2);`;
                break;
            case 'UPDATE':
                template = `UPDATE "${table}" SET col1 = 'val1' WHERE id = 1;`;
                break;
            case 'DELETE':
                template = `DELETE FROM "${table}" WHERE id = 1;`;
                break;
            default:
                break;
        }
        setQuery(template);
        setActiveTab('query');
    };

    // Filter tables for Sidebar
    const filteredTables = tables.filter(t => t.toLowerCase().includes(searchTerm.toLowerCase()));

    return (
        <div className="flex h-[calc(100vh-100px)]">
            {/* Sidebar - Table List & Templates */}
            <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
                {/* Templates Section */}
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                    <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Query Templates</h2>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            onClick={() => applyTemplate('SELECT')}
                            className="flex items-center justify-center gap-2 px-2 py-2 text-xs bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-black rounded-md font-medium transition-colors shadow-sm"
                        >
                            <FiSearch className="text-gray-500 group-hover:text-black" /> SELECT
                        </button>
                        <button
                            onClick={() => applyTemplate('INSERT')}
                            className="flex items-center justify-center gap-2 px-2 py-2 text-xs bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-black rounded-md font-medium transition-colors shadow-sm"
                        >
                            <FiPlus className="text-gray-500 group-hover:text-black" /> INSERT
                        </button>
                        <button
                            onClick={() => applyTemplate('UPDATE')}
                            className="flex items-center justify-center gap-2 px-2 py-2 text-xs bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-black rounded-md font-medium transition-colors shadow-sm"
                        >
                            <FiEdit2 className="text-gray-500 group-hover:text-black" /> UPDATE
                        </button>
                        <button
                            onClick={() => applyTemplate('DELETE')}
                            className="flex items-center justify-center gap-2 px-2 py-2 text-xs bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-black rounded-md font-medium transition-colors shadow-sm"
                        >
                            <FiTrash2 className="text-gray-500 group-hover:text-black" /> DELETE
                        </button>
                    </div>
                </div>

                <div className="p-4 border-b border-gray-100 bg-gray-50">
                    <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-2">Tables</h2>
                    <div className="relative">
                        <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search tables..."
                            className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto thin-scrollbar">
                    {filteredTables.map(table => (
                        <button
                            key={table}
                            onClick={() => { setSelectedTable(table); setActiveTab('browser'); }}
                            className={`w-full text-left px-4 py-2 text-sm truncate transition-colors ${selectedTable === table
                                ? 'bg-primary/10 text-primary font-medium border-r-2 border-primary'
                                : 'text-gray-600 hover:bg-gray-50'}`}
                        >
                            {table}
                        </button>
                    ))}
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col bg-gray-50 overflow-hidden">
                {/* Toolbar */}
                <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="flex bg-gray-100 rounded-lg p-1">
                            <button
                                onClick={() => setActiveTab('browser')}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'browser' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Table Browser
                            </button>
                            <button
                                onClick={() => setActiveTab('query')}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'query' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                SQL Query
                            </button>
                            <button
                                onClick={() => setActiveTab('history')}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'history' ? 'bg-white shadow-sm text-primary' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                History
                            </button>
                        </div>

                        {activeTab === 'browser' && selectedTable && (
                            <span className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                <FiDatabase className="text-primary" />
                                {selectedTable}
                                <span className="text-xs font-normal text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                    {pagination.totalCount} records
                                </span>
                            </span>
                        )}
                    </div>

                    {activeTab === 'browser' && selectedTable && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => fetchTableData(pagination.page)}
                                className="p-2 text-gray-500 hover:text-primary hover:bg-primary/10 rounded-full transition-colors"
                                title="Refresh Data"
                            >
                                <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    )}

                    {activeTab === 'query' && (
                        <button
                            onClick={handleExecuteQuery}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 shadow-sm"
                        >
                            {loading ? <FiRefreshCw className="animate-spin" /> : <FiPlay />}
                            Run Query
                        </button>
                    )}

                    {activeTab === 'history' && (
                        <button
                            onClick={fetchHistory}
                            className="p-2 text-gray-500 hover:text-primary hover:bg-primary/10 rounded-full transition-colors"
                            title="Refresh History"
                        >
                            <FiRefreshCw className={loading ? 'animate-spin' : ''} />
                        </button>
                    )}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-hidden p-6">
                    {activeTab === 'browser' ? (
                        selectedTable ? (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-full flex flex-col overflow-hidden">
                                <div className="flex-1 overflow-auto thin-scrollbar relative">
                                    {loading && (
                                        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm z-10 flex items-center justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                                        </div>
                                    )}
                                    <table className="w-full text-left border-collapse">
                                        <thead className="bg-gray-50 sticky top-0 z-10">
                                            <tr>
                                                {tableData.length > 0 && Object.keys(tableData[0]).map(key => (
                                                    <th key={key} className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 whitespace-nowrap">
                                                        {key}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {tableData.map((row, idx) => (
                                                <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                                                    {Object.keys(row).map(key => (
                                                        <td key={key} className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap max-w-[300px] truncate border-b border-gray-100">
                                                            <span title={String(row[key])}>
                                                                {row[key] === null ? <span className="text-gray-300 italic">null</span> : String(row[key])}
                                                            </span>
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                            {tableData.length === 0 && !loading && (
                                                <tr>
                                                    <td colSpan="100%" className="px-6 py-12 text-center text-gray-400">
                                                        No data found in this table.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Simple Pagination */}
                                {pagination.totalPages > 1 && (
                                    <div className="bg-white border-t border-gray-200 px-4 py-3 flex items-center justify-between">
                                        <div className="text-xs text-gray-500">
                                            Page {pagination.page} of {pagination.totalPages} ({pagination.totalCount} items)
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                disabled={pagination.page <= 1}
                                                onClick={() => fetchTableData(pagination.page - 1)}
                                                className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 hover:bg-gray-50"
                                            >
                                                Previous
                                            </button>
                                            <button
                                                disabled={pagination.page >= pagination.totalPages}
                                                onClick={() => fetchTableData(pagination.page + 1)}
                                                className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 hover:bg-gray-50"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-gray-400">
                                <FiDatabase className="text-6xl mb-4 text-gray-200" />
                                <p className="text-lg font-medium">Select a table from the sidebar to view data</p>
                            </div>
                        )
                    ) : activeTab === 'query' ? (
                        // SQL Query View
                        <div className="h-full flex flex-col gap-4">
                            <div className="h-1/3 min-h-[200px] bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                                <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase">
                                    SQL Editor
                                </div>
                                <textarea
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    className="flex-1 w-full p-4 font-mono text-sm focus:outline-none resize-none"
                                    placeholder="Enter your SQL query here..."
                                />
                            </div>

                            <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                                <div className="bg-gray-50 px-4 py-2 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase flex justify-between">
                                    <span>Results</span>
                                    {queryResult && Array.isArray(queryResult) && (
                                        <span className="normal-case font-normal text-gray-400">{queryResult.length} rows</span>
                                    )}
                                </div>

                                <div className="flex-1 overflow-auto thin-scrollbar relative">
                                    {queryError ? (
                                        <div className="p-6 text-red-600 font-mono text-sm whitespace-pre-wrap">
                                            Error: {queryError}
                                        </div>
                                    ) : queryResult ? (
                                        Array.isArray(queryResult) ? (
                                            queryResult.length > 0 ? (
                                                <table className="w-full text-left border-collapse">
                                                    <thead className="bg-gray-50 sticky top-0">
                                                        <tr>
                                                            {Object.keys(queryResult[0]).map(key => (
                                                                <th key={key} className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 whitespace-nowrap">
                                                                    {key}
                                                                </th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                        {queryResult.map((row, idx) => (
                                                            <tr key={idx} className="hover:bg-gray-50">
                                                                {Object.values(row).map((val, i) => (
                                                                    <td key={i} className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap border-b border-gray-100">
                                                                        {val === null ? <span className="text-gray-300 italic">null</span> : String(val)}
                                                                    </td>
                                                                ))}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            ) : (
                                                <div className="p-6 text-gray-500 italic">Query returned 0 rows.</div>
                                            )
                                        ) : (
                                            <div className="p-6 text-green-600 font-mono text-sm">
                                                Operation successful. Result: {JSON.stringify(queryResult, null, 2)}
                                            </div>
                                        )
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-gray-400">
                                            Enter a query and hit Run to see results
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        // History View
                        <div className="h-full bg-white rounded-xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
                            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    Query Execution History (Last 100)
                                </h2>
                                <div className="flex gap-2">
                                    <div className="relative">
                                        <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            placeholder="Search query..."
                                            value={historySearch}
                                            onChange={(e) => setHistorySearch(e.target.value)}
                                            className="pl-8 pr-3 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 w-48"
                                        />
                                    </div>
                                    <select
                                        value={historyStatus}
                                        onChange={(e) => setHistoryStatus(e.target.value)}
                                        className="px-2 py-1 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                                    >
                                        <option value="ALL">All Status</option>
                                        <option value="SUCCESS">Success</option>
                                        <option value="ERROR">Error</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex-1 overflow-auto thin-scrollbar">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-white sticky top-0 shadow-sm z-10">
                                        <tr>
                                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 w-32">Time</th>
                                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 w-32">User</th>
                                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200 w-24">Status</th>
                                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200">Query</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {filteredHistory.map((log) => (
                                            <tr key={log.id} className="hover:bg-gray-50 transition-colors text-sm group">
                                                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                                                    {new Date(log.createdAt).toLocaleString()}
                                                </td>
                                                <td className="px-4 py-3 text-gray-700 font-medium whitespace-nowrap">
                                                    {log.user?.username || 'Unknown'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${log.status === 'SUCCESS' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                                        }`}>
                                                        {log.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                                                    <div className="max-h-20 overflow-y-auto whitespace-pre-wrap">{log.query}</div>
                                                    {log.errorMessage && (
                                                        <div className="mt-1 text-red-600 bg-red-50 p-1 rounded border border-red-100">
                                                            {log.errorMessage}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                        {filteredHistory.length === 0 && !loading && (
                                            <tr>
                                                <td colSpan="4" className="px-6 py-12 text-center text-gray-400">
                                                    No history found matching your filters.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
