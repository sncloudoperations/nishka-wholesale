import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FiSearch, FiChevronDown, FiX, FiLoader } from 'react-icons/fi';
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
    searchParam = 'search'
}) => {
    const { theme } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [apiOptions, setApiOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0, width: 0 });
    const wrapperRef = useRef(null);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);
    const debounceTimer = useRef(null);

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
    const selectedOption = multiple
        ? (allOptions || []).filter(opt => (value || []).includes(getValue(opt)))
        : (allOptions || []).find(opt => getValue(opt) == value);

    // If selected but not in current options (common with API), we might need to fetch it or use a separate state
    // For now, if value is set but selectedOption is null, we display the value as id
    const displayLabel = () => {
        if (multiple) {
            if (!selectedOption || selectedOption.length === 0) return placeholder;
            if (selectedOption.length === 1) return getLabel(selectedOption[0]);
            return `${selectedOption.length} selected`;
        }
        return selectedOption ? getLabel(selectedOption) : (variant === 'grid' ? '' : placeholder);
    };

    // Handle API Search
    const fetchApiOptions = useCallback(async (query = '') => {
        if (!apiEndpoint) return;
        setLoading(true);
        try {
            const separator = apiEndpoint.includes('?') ? '&' : '?';
            const res = await api.get(`${apiEndpoint}${separator}${searchParam}=${query}`);
            setApiOptions(res.data);
        } catch (error) {
            console.error('SearchableSelect error:', error);
        } finally {
            setLoading(false);
        }
    }, [apiEndpoint, searchParam]);

    useEffect(() => {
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

    useEffect(() => {
        const handleClickOutside = (event) => {
            const inWrapper = wrapperRef.current && wrapperRef.current.contains(event.target);
            const inDropdown = dropdownRef.current && dropdownRef.current.contains(event.target);
            if (!inWrapper && !inDropdown) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
        if (isOpen && (variant === 'grid' || fixed) && wrapperRef.current) {
            const rect = wrapperRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom + window.scrollY,
                left: rect.left + window.scrollX,
                width: rect.width
            });
        }
    }, [isOpen, variant, fixed]);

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
                    {displayLabel()}
                </span>
                {variant !== 'grid' && <FiChevronDown className={`ml-2 flex-shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} size={variant === 'compact' ? 14 : 16} />}
            </div>

            {isOpen && (
                <div
                    ref={dropdownRef}
                    className={`${(variant === 'grid' || fixed) ? 'fixed' : 'absolute'} z-[9999] ${(variant === 'grid' || fixed) ? '' : 'top-full left-0'} w-full mt-1 bg-white border border-slate-200 shadow-xl rounded-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100`}
                    style={(variant === 'grid' || fixed) ? {
                        top: `${dropdownPosition.top + 4}px`,
                        left: `${dropdownPosition.left}px`,
                        width: `${Math.max(dropdownPosition.width, 220)}px`
                    } : {}}
                >
                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                        <div className="relative">
                            {loading ? (
                                <FiLoader className="absolute left-3 top-1/2 -translate-y-1/2 text-primary animate-spin" size={12} />
                            ) : (
                                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                            )}
                            <input
                                ref={inputRef}
                                type="text"
                                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary/50 transition-all font-medium"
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
                                        onClick={() => handleSelect(opt)}
                                        className={`px-3 py-2 text-xs sm:text-sm cursor-pointer transition-all flex items-center justify-between gap-3 ${isSelected
                                            ? 'font-bold'
                                            : 'hover:bg-slate-100 text-slate-700 font-medium'
                                            }`}
                                        style={isSelected ? { backgroundColor: `${theme.primaryColor}12`, color: theme.primaryColor } : {}}
                                    >
                                        <div className="flex flex-col truncate min-w-0">
                                            <span className="truncate text-xs sm:text-[13px]">{label}</span>
                                            {subLabel && <span className="text-[10px] text-slate-400 font-normal mt-0.5">{subLabel}</span>}
                                        </div>
                                        {isSelected && (
                                            multiple
                                                ? <div className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[10px] flex-shrink-0" style={{ backgroundColor: theme.primaryColor }}>✓</div>
                                                : <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: theme.primaryColor }} />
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
                </div>
            )}
        </div>
    );
};

export default SearchableSelect;
