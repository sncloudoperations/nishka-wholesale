import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { MENU_STRUCTURE } from '@/lib/menuStructure';
import { useTabs } from '@/context/TabContext';
import { FiChevronDown, FiGrid, FiSearch, FiSettings, FiChevronLeft, FiMoreHorizontal } from 'react-icons/fi';

export default function TopNavigation({ isMobile = false, onClose = () => { } }) {
  const router = useRouter();
  const { addTab } = useTabs();
  const [user, setUser] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [menuSearch, setMenuSearch] = useState(''); // New state for menu search
  const [expandedGroups, setExpandedGroups] = useState({}); // New state for sub-menu collapse
  const searchRef = useRef(null);
  const closeTimeoutRef = useRef(null);

  // Dynamic visible count based on screen width
  const getVisibleCount = (width) => {
    if (width >= 1920) return 12;  // 4K / very wide
    if (width >= 1600) return 11;  // large desktop
    if (width >= 1440) return 10;  // standard desktop
    if (width >= 1280) return 9;   // small desktop
    if (width >= 1024) return 7;   // laptop
    return 5;                      // small laptop
  };
  const [visibleCount, setVisibleCount] = useState(() =>
    typeof window !== 'undefined' ? getVisibleCount(window.innerWidth) : 8
  );

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    } else {
      setUser(null);
    }

    // Click outside to close search
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [router.pathname]);

  // Update visible count on window resize
  useEffect(() => {
    const handleResize = () => setVisibleCount(getVisibleCount(window.innerWidth));
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMouseEnter = (groupTitle) => {
    if (isMobile) return;
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    if (activeDropdown !== groupTitle) {
      setMenuSearch('');
      setExpandedGroups({}); // Reset collapse state when switching groups
    }
    setActiveDropdown(groupTitle);
  };

  const handleMouseLeave = () => {
    if (isMobile) return;
    closeTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
      setMenuSearch(''); // Clear menu search when closing
      setExpandedGroups({});
    }, 300); // 300ms delay for stability
  };

  const handleItemClick = (item) => {
    addTab({ name: item.name, path: item.path });
    setActiveDropdown(null);
    setSearchTerm(''); // Clear search on selection
    if (isMobile) onClose();
  };

  // Auto-expand subgroups when searching within a menu
  useEffect(() => {
    if (!menuSearch) {
      setExpandedGroups({});
      return;
    }

    const currentGroup = MENU_STRUCTURE.find(g => g.title === activeDropdown);
    if (!currentGroup || !currentGroup.subGroups) return;

    const searchLower = menuSearch.toLowerCase();
    const newExpanded = {};

    currentGroup.subGroups.forEach(sg => {
      const hasMatch = sg.items.some(item =>
        item.name.toLowerCase().includes(searchLower)
      );
      if (hasMatch) {
        newExpanded[sg.name] = true;
      }
    });

    if (Object.keys(newExpanded).length > 0) {
      setExpandedGroups(prev => ({ ...prev, ...newExpanded }));
    }
  }, [menuSearch, activeDropdown]);

  useEffect(() => {
    if (!searchTerm) {
      setSearchResults([]);
      return;
    }

    const results = [];
    MENU_STRUCTURE.forEach(group => {
      // Role-based permission check applies to all users
      if (user) {
        const allowedModules = user.allowedModules || [];
        const hasFullGroupAccess = allowedModules.includes(group.title);

        // Get all items (flattened)
        const allItems = [
          ...(group.items || []),
          ...(group.subGroups?.flatMap(sg => sg.items) || [])
        ];

        // Skip group if no item is accessible
        const hasAccessibleItems = allItems.some(item =>
          hasFullGroupAccess || allowedModules.includes(`${group.title}:${item.name}`)
        );
        if (!hasAccessibleItems) return;

        allItems.forEach(item => {
          const hasAccess = user.role === 'admin' || hasFullGroupAccess || allowedModules.includes(`${group.title}:${item.name}`);
          if (hasAccess && item.name.toLowerCase().includes(searchTerm.toLowerCase())) {
            results.push({ ...item, group: group.title });
          }
        });
      }
    });
    setSearchResults(results);
  }, [searchTerm, user]);

  const filteredGroups = MENU_STRUCTURE.map(group => {
    if (!user) return null;

    const allowedModules = user.allowedModules || [];
    const hasFullGroupAccess = allowedModules.includes(group.title);

    const filterItems = (items) => items?.filter(item => {
      if (user.role === 'admin' || hasFullGroupAccess) return true;
      if (allowedModules.includes(`${group.title}:${item.name}`)) return true;
      return false;
    }) || [];

    const visibleItems = filterItems(group.items);
    const visibleSubGroups = group.subGroups?.map(sg => {
      const items = filterItems(sg.items);
      return items.length > 0 ? { ...sg, items } : null;
    }).filter(Boolean) || [];

    if (visibleItems.length > 0 || visibleSubGroups.length > 0) {
      return { ...group, items: visibleItems, subGroups: visibleSubGroups };
    }
    return null;
  }).filter(Boolean);

  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  const toggleDropdown = (groupTitle) => {
    if (!isMobile) return;
    setActiveDropdown(prev => prev === groupTitle ? null : groupTitle);
  };

  if (isMobile) {
    return (
      <div className="flex flex-col gap-2">
        {/* Search Bar for Mobile */}
        <div className="relative mb-4" ref={searchRef}>
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Quick search modules..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 text-slate-800 placeholder-slate-400"
            />
          </div>
          {searchTerm && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-100 rounded-xl shadow-xl py-2 z-[60] max-h-[300px] overflow-y-auto">
              {searchResults.map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => handleItemClick(item)}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <item.icon className="text-slate-400" />
                  <div className="flex flex-col">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">{item.group}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Vertical Menu Groups */}
        {filteredGroups.map((group, idx) => {
          const isDropdownActive = activeDropdown === group.title;
          return (
            <div key={idx} className="border border-gray-100 rounded-xl overflow-hidden mb-1">
              <button
                onClick={() => toggleDropdown(group.title)}
                className={`w-full flex items-center justify-between px-4 py-3 transition-colors ${isDropdownActive ? 'bg-primary text-white' : 'bg-white text-slate-700 hover:bg-gray-50'}`}
              >
                <div className="flex items-center gap-3">
                  {group.icon && <group.icon className={isDropdownActive ? 'text-white' : 'text-primary'} size={18} />}
                  <span className="text-sm font-bold uppercase tracking-wide">{group.title}</span>
                </div>
                <FiChevronDown className={`transition-transform duration-300 ${isDropdownActive ? 'rotate-180' : ''}`} />
              </button>

              {isDropdownActive && (
                <div className="bg-gray-50/50 py-1">
                  {/* Main items */}
                  {group.items?.map((item) => (
                    <div
                      key={item.path}
                      onClick={() => handleItemClick(item)}
                      className={`flex items-center gap-3 px-6 py-3 text-sm cursor-pointer transition-colors ${router.pathname === item.path ? 'bg-primary-light text-primary-dark font-bold' : 'text-slate-600 hover:bg-white'}`}
                    >
                      <item.icon className={router.pathname === item.path ? 'text-primary' : 'text-slate-400'} />
                      <span>{item.name}</span>
                    </div>
                  ))}

                  {/* Sub-groups */}
                  {group.subGroups?.map((sg, sgIdx) => (
                    <div key={sgIdx} className="border-t border-gray-100/50">
                      <div
                        onClick={() => toggleGroup(sg.name)}
                        className="flex items-center justify-between px-6 py-2.5 cursor-pointer bg-white/50 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          {sg.icon && <sg.icon className="text-slate-400" size={14} />}
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{sg.name}</span>
                        </div>
                        <FiChevronDown className={`text-slate-300 transition-transform ${expandedGroups[sg.name] ? 'rotate-180' : ''}`} />
                      </div>
                      {expandedGroups[sg.name] && (
                        <div className="bg-white/80">
                          {sg.items.map((item) => (
                            <div
                              key={item.path}
                              onClick={() => handleItemClick(item)}
                              className={`flex items-center gap-3 px-8 py-3 text-sm cursor-pointer transition-colors ${router.pathname === item.path ? 'bg-primary-light text-primary-dark font-bold' : 'text-slate-500 hover:bg-gray-50'}`}
                            >
                              <item.icon className={router.pathname === item.path ? 'text-primary' : 'text-slate-300'} />
                              <span>{item.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // Split groups for "More" menu — count is dynamic based on screen width
  const primaryGroups = filteredGroups.slice(0, visibleCount);
  const overflowGroups = filteredGroups.slice(visibleCount);

  return (
    <nav className="bg-gradient-to-r from-primary-dark to-primary px-2 xl:px-4 h-12 flex items-center justify-between gap-2 shadow-md relative z-30 overflow-visible">
      <div className="flex items-center h-full flex-1 min-w-0 overflow-visible">
        <div className="flex items-center h-full gap-0.5 xl:gap-1">
          {primaryGroups.map((group, idx) => (
            <div
              key={idx}
              className="relative group h-full flex items-center"
              onMouseEnter={() => handleMouseEnter(group.title)}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => setActiveDropdown(activeDropdown === group.title ? null : group.title)}
                className={`flex items-center gap-1 xl:gap-1.5 px-2 xl:px-3 py-1.5 rounded-full text-[11px] xl:text-[13px] font-semibold capitalize tracking-normal transition-all whitespace-nowrap
                        ${activeDropdown === group.title
                    ? 'bg-white text-primary-dark shadow-sm transform scale-105'
                    : 'text-white/90 hover:bg-white/20 hover:text-white'}
                    `}
              >
                {group.icon && <group.icon className="text-base xl:text-lg" />}
                <span className="hidden sm:inline">{group.title.toLowerCase()}</span>
                <FiChevronDown className={`transition-transform duration-200 ${activeDropdown === group.title ? 'rotate-180' : 'opacity-70'}`} />
              </button>

              {/* Dropdown Menu */}
              {activeDropdown === group.title && (
                <div
                  className="absolute top-full left-0 w-64 pt-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200"
                  onMouseEnter={() => handleMouseEnter(group.title)}
                >
                  <div className="bg-white border text-left border-gray-100 rounded-lg shadow-xl py-2 pb-12 max-h-[70vh] overflow-y-auto thin-scrollbar">
                    {/* Menu Search Input */}
                    <div className="px-3 pb-2 sticky top-0 bg-white z-10 border-b border-gray-50 mb-1">
                      <div className="relative">
                        <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                        <input
                          type="text"
                          placeholder={`Search ${group.title}...`}
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary/50 text-slate-700 placeholder-slate-400 transition-all message-search-input"
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                    </div>

                    {/* Main items (not in sub-groups) */}
                    {group.items?.filter(item => item.name.toLowerCase().includes(menuSearch.toLowerCase())).map((item) => (
                      <div
                        key={item.path}
                        onClick={() => handleItemClick(item)}
                        className={`flex items-center gap-3 px-4 py-2.5 text-sm cursor-pointer transition-colors
                                            ${router.pathname === item.path ? 'bg-primary-light text-primary-dark font-bold border-l-4 border-primary' : 'text-slate-600 hover:bg-slate-50 hover:text-primary-dark'}
                                        `}
                      >
                        <item.icon className={router.pathname === item.path ? 'text-primary' : 'text-slate-400'} />
                        {item.name}
                      </div>
                    ))}

                    {/* Sub-groups */}
                    {group.subGroups?.map((sg, sgIdx) => {
                      const filteredItems = sg.items.filter(item => item.name.toLowerCase().includes(menuSearch.toLowerCase()));
                      if (filteredItems.length === 0) return null;

                      const isExpanded = expandedGroups[sg.name];

                      return (
                        <div key={sgIdx} className="border-b border-gray-50/50 last:border-0 overflow-hidden">
                          <div
                            onClick={(e) => { e.stopPropagation(); toggleGroup(sg.name); }}
                            className={`flex items-center justify-between px-4 py-3 cursor-pointer transition-all duration-200 
                                      ${isExpanded ? 'bg-primary-light/30' : 'hover:bg-slate-50'}`}
                          >
                            <div className="flex items-center gap-2">
                              {sg.icon && <sg.icon className={`transition-colors duration-200 ${isExpanded ? 'text-primary-dark' : 'text-slate-400'}`} size={14} />}
                              <span className={`text-[11px] font-bold uppercase tracking-wider transition-colors duration-200
                                              ${isExpanded ? 'text-primary-dark' : 'text-slate-400'}`}>
                                {sg.name}
                              </span>
                            </div>
                            <FiChevronDown className={`text-slate-400 transition-transform duration-300 ease-in-out ${isExpanded ? 'rotate-180 text-primary' : ''}`} />
                          </div>

                          <div
                            className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[1200px] opacity-100' : 'max-h-0 opacity-0'}`}
                          >
                            <div className="py-1 bg-white/50">
                              {filteredItems.map((item) => (
                                <div
                                  key={item.path}
                                  onClick={() => handleItemClick(item)}
                                  className={`flex items-center gap-3 px-6 py-2.5 text-sm cursor-pointer transition-all duration-200
                                                        ${router.pathname === item.path
                                      ? 'bg-primary-light text-primary-dark font-bold border-l-4 border-primary'
                                      : 'text-slate-600 hover:bg-slate-50 hover:text-primary-dark hover:pl-7'}
                                                    `}
                                >
                                  <item.icon className={`transition-colors duration-200 ${router.pathname === item.path ? 'text-primary' : 'text-slate-300 group-hover:text-primary'}`} />
                                  <span>{item.name}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* More Menu for Overflow */}
          {overflowGroups.length > 0 && (
            <div
              className="relative group h-full flex items-center"
              onMouseEnter={() => handleMouseEnter('OVERFLOW_MORE')}
              onMouseLeave={handleMouseLeave}
            >
              <button
                onClick={() => setActiveDropdown(activeDropdown === 'OVERFLOW_MORE' ? null : 'OVERFLOW_MORE')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs xl:text-sm font-semibold capitalize tracking-normal transition-all
                        ${activeDropdown === 'OVERFLOW_MORE'
                    ? 'bg-white text-primary-dark shadow-sm'
                    : 'text-white/80 hover:bg-white/20 hover:text-white'}
                `}
              >
                <FiMoreHorizontal size={24} />
              </button>

              {activeDropdown === 'OVERFLOW_MORE' && (
                <div className="absolute top-full right-0 w-64 pt-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="bg-white border border-gray-100 rounded-lg shadow-xl py-2 max-h-[70vh] overflow-y-auto thin-scrollbar">
                    {overflowGroups.map((group, idx) => (
                      <div key={idx} className="relative">
                        <div
                          className="px-4 py-2 hover:bg-slate-50 cursor-pointer flex items-center justify-between group/item"
                          onClick={() => toggleGroup(`more_${group.title}`)}
                        >
                          <div className="flex items-center gap-3">
                            {group.icon && <group.icon className="text-primary" />}
                            <span className="text-sm font-bold text-slate-700 capitalize">{group.title.toLowerCase()}</span>
                          </div>
                          <FiChevronDown className={`text-slate-400 transition-transform ${expandedGroups[`more_${group.title}`] ? 'rotate-180 text-primary' : ''}`} />
                        </div>

                        {expandedGroups[`more_${group.title}`] && (
                          <div className="bg-slate-50/50 py-1 border-y border-slate-100">
                            {/* Flat items */}
                            {group.items?.map((item) => (
                              <div
                                key={item.path}
                                onClick={() => handleItemClick(item)}
                                className={`flex items-center gap-3 px-8 py-2.5 text-sm cursor-pointer transition-colors
                                  ${router.pathname === item.path ? 'bg-primary-light text-primary-dark font-bold border-l-4 border-primary' : 'text-slate-600 hover:bg-white hover:text-primary-dark'}
                                `}
                              >
                                <item.icon className={router.pathname === item.path ? 'text-primary' : 'text-slate-300'} />
                                <span>{item.name}</span>
                              </div>
                            ))}

                            {/* Sub-groups in overflow */}
                            {group.subGroups?.map((sg, sgIdx) => {
                              const sgKey = `more_${group.title}_${sg.name}`;
                              const isExpanded = expandedGroups[sgKey];
                              return (
                                <div key={sgIdx} className="border-t border-slate-100 first:border-0 overflow-hidden">
                                  <div
                                    onClick={(e) => { e.stopPropagation(); toggleGroup(sgKey); }}
                                    className={`flex items-center justify-between px-8 py-2.5 cursor-pointer transition-all duration-200 
                                              ${isExpanded ? 'bg-white' : 'hover:bg-white'}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      {sg.icon && <sg.icon className={isExpanded ? 'text-primary' : 'text-slate-300'} size={14} />}
                                      <span className={`text-[9px] font-black uppercase tracking-widest ${isExpanded ? 'text-primary' : 'text-slate-300'}`}>
                                        {sg.name}
                                      </span>
                                    </div>
                                    <FiChevronDown className={`text-slate-300 transform transition-transform duration-300 ${isExpanded ? 'rotate-180 text-primary' : ''}`} size={12} />
                                  </div>

                                  <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isExpanded ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0'}`}>
                                    {sg.items.map((item) => (
                                      <div
                                        key={item.path}
                                        onClick={() => handleItemClick(item)}
                                        className={`flex items-center gap-3 px-10 py-2.5 text-sm cursor-pointer transition-all duration-200
                                                    ${router.pathname === item.path
                                                      ? 'bg-primary-light text-primary-dark font-bold border-l-4 border-primary'
                                                      : 'text-slate-500 hover:bg-white hover:text-primary-dark hover:pl-11'}
                                                `}
                                      >
                                        <item.icon className={router.pathname === item.path ? 'text-primary' : 'text-slate-300'} />
                                        <span>{item.name}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>


      {/* Search Bar - Responsive width */}
      <div className="relative ml-2" ref={searchRef}>
        <div className="relative group">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-dark z-10" />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-12 sm:w-32 xl:w-48 pl-10 pr-3 py-1.5 text-sm bg-white border border-transparent rounded-full focus:outline-none focus:ring-2 focus:ring-white/50 text-slate-800 placeholder-transparent sm:placeholder-slate-400 shadow-sm transition-all duration-300 focus:w-48 sm:focus:w-56 xl:focus:w-64"
          />
        </div>

        {/* Search Results Dropdown */}
        {searchTerm && searchResults.length > 0 && (
          <div className="absolute top-full right-0 mt-2 w-72 bg-white border border-gray-200 rounded-lg shadow-xl py-2 z-50 max-h-[400px] overflow-y-auto thin-scrollbar">
            <div className="px-3 py-1.5 bg-slate-50 border-b border-gray-50 text-xs font-bold text-slate-400 uppercase mb-1">
              Search Results
            </div>
            {searchResults.map((item, idx) => (
              <div
                key={idx}
                onClick={() => handleItemClick(item)}
                className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-primary-dark cursor-pointer transition-colors"
              >
                <item.icon className="text-slate-400" />
                <div className="flex flex-col">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-[10px] text-slate-400">{item.group}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {searchTerm && searchResults.length === 0 && (
          <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-xl p-4 text-center z-50">
            <p className="text-sm text-slate-500">No results found</p>
          </div>
        )}
      </div>
    </nav>
  );
}
