import React from 'react';
import { FiSearch, FiChevronDown, FiX, FiLoader } from 'react-icons/fi';
import { createPortal } from 'react-dom';
import api from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

const SearchableSelect = ({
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
    subLabelField = null,
    searchParam = 'search',
    dropdownWidth = 'auto'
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

    // Resolve labels and values
    const getLabel = (opt) => {
        if (!opt) return '';
        // Handle nested label fields like 'customer.name'
        const fields = labelField.split('.');
        let val = opt;
        for (const f of fields) val = val?.[f];
        return val || '';
    };

    const getSubLabel = (opt) => {
        if (!subLabelField || !opt) return null;

        // Handle array of sub-label fields
        if (Array.isArray(subLabelField)) {
            return subLabelField.map(fieldPath => {
                const fields = fieldPath.split('.');
                let val = opt;
                for (const f of fields) val = val?.[f];
                return val;
            }).filter(val => val !== undefined && val !== null && val !== '').join(' • ');
        }

        const fields = subLabelField.split('.');
        let val = opt;
        for (const f of fields) val = val?.[f];
        return val || '';
    };

    const getValue = (opt) => {
        if (!opt) return null;
        return opt[valueField];
    };

    // Find selected display value
    const selectedOption = React.useMemo(() => {
        if (multiple) {
            return (allOptions || []).filter(opt => (value || []).includes(getValue(opt)));
        }
        return (allOptions || []).find(opt => getValue(opt) == value);
    }, [allOptions, value, multiple, valueField]);

    const displayLabelValue = React.useMemo(() => {
        if (multiple) {
            if (!selectedOption || selectedOption.length === 0) return placeholder;
            if (selectedOption.length === 1) return getLabel(selectedOption[0]);
            return `${selectedOption.length} selected`;
        }
        return selectedOption ? getLabel(selectedOption) : (variant === 'grid' ? '' : placeholder);
    }, [selectedOption, multiple, placeholder, variant, labelField]);

    // Handle API Search
    const fetchApiOptions = React.useCallback(async (query = '') => {
        if (!apiEndpoint) return;
        console.log(`[SearchableSelect] Fetching: ${apiEndpoint}, query: "${query}", searchParam: "${searchParam}"`);
        setLoading(true);
        try {
            const separator = apiEndpoint.includes('?') ? '&' : '?';
            const url = `${apiEndpoint}${separator}${searchParam}=${query}`;
            console.log(`[SearchableSelect] API Call URL: ${url}`);
            const res = await api.get(url);
            console.log(`[SearchableSelect] Response Status: ${res.status}, Data Count: ${res.data?.length || 0}`);
            setApiOptions(res.data);
        } catch (error) {
            console.error('SearchableSelect error:', error);
        } finally {
            setLoading(false);
        }
    }, [apiEndpoint, searchParam]);

    React.useEffect(() => {
        if (apiEndpoint && isOpen) {
            fetchApiOptions(searchTerm);
        }
    }, [isOpen, apiEndpoint]); // Fetch on open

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
        if (isOpen && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom,
                left: rect.left,
                width: rect.width
            });
        }
    }, [isOpen]);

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
            inputRef.current.focus();
        }
    }, [isOpen]);

    const filteredOptions = apiEndpoint
        ? apiOptions
        : (options || []).filter(opt =>
            (getLabel(opt) || '').toLowerCase().includes(searchTerm.toLowerCase())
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

    const removeTag = (e, val) => {
        e.stopPropagation();
        if (multiple) {
            const currentValues = Array.isArray(value) ? value : [];
            const newValues = currentValues.filter(v => v !== val);
            onChange(newValues, (allOptions || []).filter(o => newValues.includes(getValue(o))));
        }
    };

    const baseStyles = "w-full h-full flex items-center justify-between cursor-pointer transition-all group";
    const standardStyles = `min-h-[38px] ${multiple ? 'py-1' : 'h-10'} bg-white border rounded-xl px-3 flex items-center ${isOpen ? 'ring-2' : 'hover:border-slate-300'}`;
    const gridStyles = `min-h-[24px] bg-transparent px-1 focus:bg-white ${isOpen ? 'bg-white' : ''} ${className.includes('text-right') ? 'justify-end' : ''}`;
    const compactStyles = `min-h-[32px] bg-white border rounded-lg px-3 ${isOpen ? 'ring-2' : 'hover:border-slate-300'}`;
    const disabledStyles = "opacity-60 cursor-not-allowed bg-slate-50 border-slate-200";

    const containerStyle = variant === 'grid' ? gridStyles : (variant === 'compact' ? compactStyles : standardStyles);

    return (
        <div className={`relative ${variant !== 'grid' ? (className.includes('w-') ? className : `max-w-md ${className}`) : 'h-full w-full'}`} ref={wrapperRef}>
            <div
                onClick={() => !disabled && setIsOpen(!isOpen)}
                className={`${baseStyles} ${containerStyle} ${disabled ? disabledStyles : ''} ${className}`}
                style={isOpen ? { borderColor: 'var(--primary)', '--tw-ring-color': 'var(--primary-light)' } : { borderColor: 'var(--border)' }}
            >
                {multiple ? (
                    <div className="flex flex-wrap gap-1 items-center py-0.5 max-w-[calc(100%-24px)]">
                        {selectedOption && selectedOption.length > 0 ? (
                            selectedOption.map(opt => (
                                <span
                                    key={getValue(opt)}
                                    className="bg-white text-slate-700 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1.5 border border-slate-200 shadow-sm"
                                    onClick={(e) => { e.stopPropagation(); }}
                                >
                                    {getLabel(opt)}
                                    <button
                                        type="button"
                                        onClick={(e) => removeTag(e, getValue(opt))}
                                        className="hover:text-red-500 rounded-full transition-colors flex items-center justify-center p-0.5"
                                    >
                                        <FiX size={10} />
                                    </button>
                                </span>
                            ))
                        ) : (
                            <span className={`text-sm font-medium text-slate-400 ${variant === 'grid' ? 'text-xs font-bold' : ''}`}>{placeholder}</span>
                        )}
                    </div>
                ) : (
                    <span className={`text-sm truncate font-medium ${selectedOption ? 'text-slate-700' : 'text-slate-400'} ${variant === 'grid' ? 'w-full text-xs font-bold' : ''} ${className.includes('text-right') ? 'text-right' : ''} ${variant === 'compact' ? 'group-hover:text-primary transition-colors text-xs font-bold' : ''}`}>
                        {displayLabelValue}
                    </span>
                )}
                {variant !== 'grid' && <FiChevronDown className={`ml-2 flex-shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={variant === 'compact' ? 14 : 16} />}
            </div>

            {isOpen && typeof document !== 'undefined' && createPortal(
                <div
                    ref={dropdownRef}
                    className={`fixed z-[99999] w-full mt-1 bg-white border border-slate-200 shadow-xl rounded-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
                    style={{
                        top: `${dropdownPosition.top + 4}px`,
                        left: `${dropdownPosition.left}px`,
                        width: dropdownWidth === 'auto' ? `${dropdownPosition.width}px` : dropdownWidth,
                        backgroundColor: 'white',
                        boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
                        border: '1px solid #e2e8f0',
                        opacity: 1,
                        visibility: 'visible',
                        pointerEvents: 'auto'
                    }}
                >
                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                        <div className="relative">
                            {loading ? (
                                <FiLoader className="absolute left-3 top-1/2 -translate-y-1/2 animate-spin" style={{ color: 'var(--primary)' }} size={12} />
                            ) : (
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} size={12} />
                            )}
                            <input
                                ref={inputRef}
                                type="text"
                                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg focus:outline-none focus:ring-1 transition-all font-medium"
                                style={{ 
                                    backgroundColor: 'var(--surface)', 
                                    borderColor: 'var(--border)', 
                                    color: 'var(--text-primary)',
                                    '--tw-ring-color': 'var(--primary-light)' 
                                }}
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={handleSearchChange}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto py-2 custom-scrollbar">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => {
                                const isSelected = multiple
                                    ? (value || []).some(v => v == getValue(opt))
                                    : value == getValue(opt);
                                const label = getLabel(opt);
                                const subLabel = getSubLabel(opt);

                                return (
                                    <div
                                        key={getValue(opt)}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            handleSelect(opt);
                                        }}
                                        className={`px-3 py-2 text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-between gap-3 ${isSelected
                                            ? 'font-bold'
                                            : 'hover:bg-slate-100 font-medium'
                                            }`}
                                        style={isSelected 
                                            ? { backgroundColor: 'var(--primary-light)', color: 'var(--primary)' } 
                                            : { color: 'var(--text-primary)' }
                                        }
                                    >
                                        <div className="flex flex-col truncate min-w-0">
                                            <span className="truncate text-xs sm:text-[13px]">{label}</span>
                                            {subLabel && <span className="text-[10px] font-normal mt-0.5" style={{ color: 'var(--text-secondary)' }}>{subLabel}</span>}
                                        </div>
                                        {isSelected && (
                                            multiple
                                                ? <div className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[10px] flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }}>✓</div>
                                                : <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: 'var(--primary)' }} />
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <div className="px-4 py-10 text-center">
                                <p className="text-xs text-slate-400 font-medium">No results found</p>
                            </div>
                        )}
                    </div>
                </div>, document.fullscreenElement || document.body
            )}
        </div>
    );
};

export default SearchableSelect;
