import { createContext, useContext, useState, useEffect } from 'react';
import api from '@/lib/api';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState({
    primaryColor: '#0f172a', // Midnight Primary
    secondaryColor: '#334155', // Midnight Secondary
    gradientType: 'linear',
  });
  const [loading, setLoading] = useState(true);

  // 1. Initial Load from LocalStorage (Instant)
  useEffect(() => {
    const savedTheme = localStorage.getItem('app_theme');
    const userRole = localStorage.getItem('role'); // Check if user is logged in

    if (savedTheme) {
      try {
        const parsed = JSON.parse(savedTheme);
        setTheme(parsed);
        applyTheme(parsed);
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
          primaryColor: data.primaryColor || '#0f172a',
          secondaryColor: data.secondaryColor || '#334155',
          gradientType: data.gradientType || 'linear',
          companyProfile: data // Store full profile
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

        // If on Login Page (unauthenticated) OR if User has a preference, prioritize it from LocalStorage
        const savedTheme = localStorage.getItem('app_theme');
        if (savedTheme) {
          try {
            const parsed = JSON.parse(savedTheme);
            // If it's a user theme, KEEP IT even if company settings load
            // This ensures "Login Page" gets the last used theme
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

        // Only overwrite app_theme if it's NOT a specific user theme, OR if we want to sync company updates
        // But if user has a custom theme, we don't want to overwrite it with company defaults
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
    const primary = themeData.primaryColor || '#0f172a';
    const secondary = themeData.secondaryColor || '#334155';

    root.style.setProperty('--primary', primary);
    root.style.setProperty('--primary-dark', secondary);

    // Calculate light variant (optional, simple opacity version)
    root.style.setProperty('--primary-light', `${primary}20`); // 20% opacity hex
  };

  const updateTheme = async (newTheme) => {
    // Optimistic update
    setTheme(newTheme);
    localStorage.setItem('app_theme', JSON.stringify(newTheme));
    applyTheme(newTheme);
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
