import React from 'react';
import { FiSearch, FiChevronDown, FiX, FiLoader } from 'react-icons/fi';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

const TableSearchableSelect = ({
    options = [],
    value,
    onChange,
    placeholder = "Select option",
    className = "",
    variant = "standard",
    disabled = false,
    fixed = false,
    multiple = false,
    apiEndpoint = null,
    labelField = 'label',
    valueField = 'value',
    columns = [
        { label: 'Name', key: 'label' }
    ],
    searchParam = 'search',
    dropdownWidth = "500px"
}) => {
    const { theme } = useTheme();
    const [isOpen, setIsOpen] = React.useState(false);
    const [searchTerm, setSearchTerm] = React.useState('');
    const [apiOptions, setApiOptions] = React.useState([]);
    const [loading, setLoading] = React.useState(false);
    const [dropdownPosition, setDropdownPosition] = React.useState({ top: 0, left: 0, width: 0 });
    const wrapperRef = React.useRef(null);
    const dropdownRef = React.useRef(null);
    const inputRef = React.useRef(null);
    const debounceTimer = React.useRef(null);

    // Combine static and API options
    const allOptions = apiEndpoint ? apiOptions : options;

    const getValue = (opt) => {
        if (!opt) return null;
        return opt[valueField];
    };

    const getFieldValue = (opt, fieldPath) => {
        if (!opt) return '';
        // Special case: if fieldPath is defined but doesn't exist on opt, 
        // fallback to common fields like label or the path itself
        const fields = fieldPath.split('.');
        let val = opt;
        for (const f of fields) val = val?.[f];
        
        if (val === undefined || val === null) {
            if (fieldPath === 'label') return opt.value || '';
            if (fieldPath === 'value') return opt.label || '';
            return '';
        }
        return val;
    };

    // Find selected display value
    const selectedOption = React.useMemo(() => {
        if (multiple) {
            return (allOptions || []).filter(opt => (value || []).includes(getValue(opt)));
        }
        return (allOptions || []).find(opt => getValue(opt) == value);
    }, [allOptions, value, multiple, valueField]);

    const displayLabel = React.useMemo(() => {
        if (multiple) {
            if (!selectedOption || selectedOption.length === 0) return placeholder;
            if (selectedOption.length === 1) return getFieldValue(selectedOption[0], labelField) || getFieldValue(selectedOption[0], 'label') || getFieldValue(selectedOption[0], 'productName') || getFieldValue(selectedOption[0], 'value');
            return `${selectedOption.length} selected`;
        }
        if (!selectedOption) return (variant === 'grid' ? '' : placeholder);
        return getFieldValue(selectedOption, labelField) || selectedOption.label || selectedOption.productName || selectedOption.value || placeholder;
    }, [selectedOption, multiple, placeholder, labelField, variant]);

    // Handle API Search
    const fetchApiOptions = React.useCallback(async (query = '') => {
        if (!apiEndpoint) return;
        setLoading(true);
        try {
            const separator = apiEndpoint.includes('?') ? '&' : '?';
            const res = await api.get(`${apiEndpoint}${separator}${searchParam}=${query}`);
            setApiOptions(res.data);
        } catch (error) {
            console.error('TableSearchableSelect error:', error);
        } finally {
            setLoading(false);
        }
    }, [apiEndpoint, searchParam]);

    React.useEffect(() => {
        if (apiEndpoint && isOpen) {
            fetchApiOptions(searchTerm);
        }
    }, [isOpen, apiEndpoint]);

    const handleSearchChange = (e) => {
        const query = e.target.value;
        setSearchTerm(query);

        if (apiEndpoint) {
            if (debounceTimer.current) clearTimeout(debounceTimer.current);
            debounceTimer.current = setTimeout(() => {
                fetchApiOptions(query);
            }, 300);
        }
    };

    const updateDropdownPosition = React.useCallback(() => {
        if (isOpen && (variant === 'grid' || fixed) && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPosition(prev => {
                // Use Math.round to avoid sub-pixel jitter during scrolling
                const top = Math.round(rect.bottom);
                const left = Math.round(rect.left);
                const width = Math.round(rect.width);

                if (prev.top === top && prev.left === left && prev.width === width) {
                    return prev; 
                }
                return { top, left, width };
            });
        }
    }, [isOpen, variant, fixed]);

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && wrapperRef.current.contains(event.target)) return;
            if (dropdownRef.current && dropdownRef.current.contains(event.target)) return;
            setIsOpen(false);
        };

        if (isOpen) {
            window.addEventListener('scroll', updateDropdownPosition, true);
            window.addEventListener('resize', updateDropdownPosition);
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            window.removeEventListener('scroll', updateDropdownPosition, true);
            window.removeEventListener('resize', updateDropdownPosition);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen, updateDropdownPosition]);

    React.useLayoutEffect(() => {
        if (isOpen) {
            updateDropdownPosition();
        }
    }, [isOpen, updateDropdownPosition]);

    React.useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 50);
        }
    }, [isOpen]);

    const filteredOptions = apiEndpoint
        ? apiOptions
        : (options || []).filter(opt =>
            (getFieldValue(opt, labelField) || '').toLowerCase().includes(searchTerm.toLowerCase())
        );

    const handleSelect = (opt) => {
        const val = getValue(opt);
        if (multiple) {
            const currentValues = Array.isArray(value) ? value : [];
            const newValues = currentValues.includes(val)
                ? currentValues.filter(v => v !== val)
                : [...currentValues, val];
            onChange(newValues, (allOptions || []).filter(o => newValues.includes(getValue(o))));
        } else {
            onChange(val, opt);
            setIsOpen(false);
            setSearchTerm('');
        }
    };

    const baseStyles = "w-full h-full flex items-center justify-between cursor-pointer transition-all group";
    const standardStyles = `min-h-[38px] bg-slate-50 border rounded-xl px-4 py-1 flex items-center ${isOpen ? 'border-primary ring-2 ring-primary/10 bg-white' : 'border-slate-200 hover:border-slate-300'}`;
    const gridStyles = `min-h-[24px] bg-transparent px-1 focus:bg-white ${isOpen ? 'bg-white' : ''} ${className.includes('text-right') ? 'justify-end' : ''}`;
    const compactStyles = `min-h-[32px] bg-white border rounded-lg px-3 ${isOpen ? 'border-primary ring-2 ring-primary/10' : 'border-slate-200 hover:border-slate-300'}`;
    const disabledStyles = "opacity-60 cursor-not-allowed bg-slate-50 border-slate-200";

    const containerStyle = variant === 'grid' ? gridStyles : (variant === 'compact' ? compactStyles : standardStyles);

    return (
        <div className={`relative ${variant !== 'grid' ? className : 'h-full w-full'}`} ref={wrapperRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`${baseStyles} ${containerStyle} ${disabled ? disabledStyles : ''} ${className}`}
            >
                <span className={`text-sm truncate font-medium ${selectedOption ? 'text-slate-700' : 'text-slate-400'} ${variant === 'grid' ? 'w-full text-xs font-bold' : ''} ${className.includes('text-right') ? 'text-right' : ''} ${variant === 'compact' ? 'group-hover:text-primary transition-colors text-xs font-bold' : ''}`}>
                    {displayLabel}
                </span>
                {variant !== 'grid' && <FiChevronDown className={`ml-2 flex-shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={variant === 'compact' ? 14 : 16} />}
            </div>

            {isOpen && (
                <div
                    ref={dropdownRef}
                    className={`${(variant === 'grid' || fixed) ? 'fixed' : 'absolute'} z-[99999] ${(variant === 'grid' || fixed) ? '' : 'top-full left-0'} w-full bg-white border border-slate-200 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
                    style={(variant === 'grid' || fixed) ? {
                        top: `${dropdownPosition.top + 2}px`,
                        left: `${dropdownPosition.left}px`,
                        width: dropdownWidth === 'auto' ? `${dropdownPosition.width}px` : `${Math.max(dropdownPosition.width, parseInt(dropdownWidth))}px`,
                        maxWidth: 'calc(100vw - 40px)',
                        backgroundColor: 'white',
                        boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
                        border: '1px solid #e2e8f0',
                        opacity: 1,
                        visibility: 'visible',
                        pointerEvents: 'auto'
                    } : {
                        width: dropdownWidth === 'auto' ? '100%' : dropdownWidth,
                        maxWidth: 'calc(100vw - 20px)',
                        pointerEvents: 'auto'
                    }}
                >
                    <div className="p-2.5 border-b border-slate-100 bg-white">
                        <div className="relative">
                            {loading ? (
                                <FiLoader className="absolute left-3 top-1/2 -translate-y-1/2 text-primary animate-spin" size={14} />
                            ) : (
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                            )}
                            <input
                                ref={inputRef}
                                type="text"
                                className="w-full pl-9 pr-3 py-1.5 text-[13px] bg-white border border-slate-200 rounded focus:outline-none focus:ring-0 focus:border-blue-400 transition-all font-medium text-slate-600 placeholder:text-slate-300"
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={handleSearchChange}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>

                    {/* Table Header */}
                    <div 
                        className="bg-[#f1f5f9] border-b border-[#cbd5e1] px-4 py-1.5 grid gap-4 sticky top-0 z-10"
                        style={{ 
                            gridTemplateColumns: columns.map((col, idx) => col.width || (idx === 0 ? '1fr' : '140px')).join(' ')
                        }}
                    >
                        {columns.map((col, idx) => (
                            <span key={idx} className="text-[11px] font-bold text-[#475569] truncate">
                                {col.label}
                            </span>
                        ))}
                    </div>

                    <div className="max-h-80 overflow-y-auto py-0 custom-scrollbar divide-y divide-slate-50">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => {
                                const isSelected = multiple
                                    ? (value || []).some(v => v == getValue(opt))
                                    : value == getValue(opt);

                                return (
                                    <div
                                        key={getValue(opt)}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleSelect(opt);
                                        }}
                                        className={`px-4 py-2 text-[13px] cursor-pointer transition-all grid gap-4 items-center ${isSelected
                                            ? 'font-bold bg-slate-100'
                                            : 'hover:bg-[#f8fafc] text-[#334155] font-medium'
                                            }`}
                                        style={{ 
                                            gridTemplateColumns: columns.map((col, idx) => col.width || (idx === 0 ? '1fr' : '140px')).join(' '),
                                            color: isSelected ? theme.primaryColor : 'inherit'
                                        }}
                                    >
                                        {columns.map((col, idx) => (
                                            <span key={idx} className="truncate tracking-tight">
                                                {getFieldValue(opt, col.key)}
                                            </span>
                                        ))}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-4 py-10 text-center">
                                <p className="text-xs text-slate-400 font-medium tracking-wide">No results found</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(TableSearchableSelect);
