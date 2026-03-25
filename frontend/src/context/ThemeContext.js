import { createContext, useContext, useState, useEffect } from 'react';
import api from '@/lib/api';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState({
    primaryColor: '#0f172a',
    secondaryColor: '#334155',
    accent: '#6366f1',
    success: '#10b981',
    warning: '#f59e0b',
    danger: '#ef4444',
    info: '#3b82f6',
    background: '#fafafa',
    surface: '#ffffff',
    textPrimary: '#0f172a',
    textSecondary: '#64748b',
    border: '#f1f5f9',
    hover: '#f8fafc',
    active: '#f1f5f9',
    gradientType: 'linear',
  });
  const [loading, setLoading] = useState(true);

  // 1. Initial Load from LocalStorage (Instant)
  useEffect(() => {
    const savedTheme = localStorage.getItem('app_theme');

    if (savedTheme) {
      try {
        const parsed = JSON.parse(savedTheme);
        setTheme(prev => ({ ...prev, ...parsed }));
        applyTheme({ ...theme, ...parsed });
      } catch (err) {
        console.error('Failed to parse cached theme');
      }
    }

    // Always fetch fresh theme (User or Company)
    fetchTheme();
  }, []);

  // 2. Apply theme whenever it changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const fetchTheme = async () => {
    try {
      const { data } = await api.get('/company');
      if (data) {
        const newTheme = {
          ...theme,
          primaryColor: data.primaryColor || '#0f172a',
          secondaryColor: data.secondaryColor || '#334155',
          gradientType: data.gradientType || 'linear',
          companyProfile: data 
        };

        // CHECK FOR USER THEME PREFERENCE
        const userStr = localStorage.getItem('user');
        if (userStr) {
          try {
            const user = JSON.parse(userStr);
            if (user.themeColor) {
              const userTheme = JSON.parse(user.themeColor);
              newTheme.primaryColor = userTheme.primaryColor;
              newTheme.secondaryColor = userTheme.secondaryColor;
              newTheme.gradientType = userTheme.gradientType;
              newTheme.isUserTheme = true;
            }
          } catch (e) {
            console.error("Error parsing user theme", e);
          }
        }

        const savedTheme = localStorage.getItem('app_theme');
        if (savedTheme) {
          try {
            const parsed = JSON.parse(savedTheme);
            if (parsed.isUserTheme) {
              newTheme.primaryColor = parsed.primaryColor;
              newTheme.secondaryColor = parsed.secondaryColor;
              newTheme.gradientType = parsed.gradientType;
              newTheme.isUserTheme = true;
            }
          } catch (e) { }
        }

        setTheme(newTheme);

        // CHECK FOR BRANCH SPECIFIC SETTINGS (CURRENCY/COUNTRY)
        if (userStr) {
          try {
            const user = JSON.parse(userStr);
            if (user.branchId) {
              const { data: branchData } = await api.get(`/branches/${user.branchId}`);
              if (branchData) {
                setTheme(prev => ({
                  ...prev,
                  companyProfile: {
                    ...prev.companyProfile,
                    currencySymbol: branchData.currencySymbol || prev.companyProfile?.currencySymbol || '₹',
                    country: branchData.country || prev.companyProfile?.country || 'India',
                    billDate: branchData.billDate || prev.companyProfile?.billDate
                  }
                }));
              }
            }
          } catch (e) {
            console.error("Error fetching branch theme overrides", e);
          }
        }

        if (!newTheme.isUserTheme) {
          localStorage.setItem('app_theme', JSON.stringify(newTheme));
        }
      }
    } catch (err) {
      console.error('Failed to load theme:', err);
    } finally {
      setLoading(false);
    }
  };

  const applyTheme = (themeData) => {
    if (typeof window === 'undefined') return;

    const root = document.documentElement;
    
    // Core Colors
    root.style.setProperty('--primary', themeData.primaryColor);
    root.style.setProperty('--secondary', themeData.secondaryColor);
    root.style.setProperty('--accent', themeData.accent || '#6366f1');
    
    // Status Colors
    root.style.setProperty('--success', themeData.success || '#10b981');
    root.style.setProperty('--warning', themeData.warning || '#f59e0b');
    root.style.setProperty('--danger', themeData.danger || '#ef4444');
    root.style.setProperty('--info', themeData.info || '#3b82f6');
    
    // UI Tokens
    root.style.setProperty('--background', themeData.background || '#fafafa');
    root.style.setProperty('--surface', themeData.surface || '#ffffff');
    root.style.setProperty('--text-primary', themeData.textPrimary || '#0f172a');
    root.style.setProperty('--text-secondary', themeData.textSecondary || '#64748b');
    root.style.setProperty('--border', themeData.border || '#f1f5f9');
    root.style.setProperty('--hover', themeData.hover || '#f8fafc');
    root.style.setProperty('--active', themeData.active || '#f1f5f9');

    // Variants
    root.style.setProperty('--primary-light', `${themeData.primaryColor}20`);
  };

  const updateTheme = (newTheme) => {
    const merged = { ...theme, ...newTheme };
    setTheme(merged);
    localStorage.setItem('app_theme', JSON.stringify({ ...merged, isUserTheme: true }));
  };

  return (
    <ThemeContext.Provider value={{ theme, updateTheme, refreshTheme: fetchTheme }}>
      {!loading || theme.primaryColor ? children : null}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

