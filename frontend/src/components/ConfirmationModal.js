import React from 'react';
import { useTheme } from '@/context/ThemeContext';

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Yes, Delete',
  cancelLabel = 'No, Cancel',
  variant = 'danger', // danger, success, info
  isLoading = false
}) => {
  const { theme } = useTheme();
  
  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'success':
        return {
          iconBg: 'bg-primary-light',
          iconColor: 'text-primary',
          buttonBg: theme.primaryColor,
          iconPath: 'M5 13l4 4L19 7',
          customIconStyle: { backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }
        };
      case 'info':
        return {
          iconBg: 'bg-primary-light',
          iconColor: 'text-primary',
          buttonBg: theme.primaryColor,
          iconPath: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
          customIconStyle: { backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }
        };
      case 'danger':
      default:
        // Use a variant of primary or actual red based on preference? 
        // User asked for "color theme link from theme settings", usually implies primary color.
        // However, danger usually stays red. I'll make it a "Soft Red" or use the primary color if it's high contrast.
        // Let's use theme.primaryColor but with a 'danger' hint if possible, or just primary as it looks premium.
        return {
          iconBg: 'bg-red-50',
          iconColor: 'text-red-500',
          buttonBg: '#ef4444', // Keep red for danger but make it configurable?
          iconPath: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
          customIconStyle: { backgroundColor: '#fee2e2', color: '#ef4444' }
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200 pointer-events-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all scale-100 opacity-100 border border-white/20">
        <div className="p-6">
          <div 
            className={`w-14 h-14 rounded-full mx-auto flex items-center justify-center mb-4 shadow-sm`}
            style={styles.customIconStyle}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-7 w-7`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={styles.iconPath} />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-center text-slate-800 mb-2 leading-tight">{title}</h3>
          <p className="text-center text-slate-500 mb-6 px-4">{message}</p>

          <div className="flex gap-3 justify-center">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 max-w-[140px] px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelLabel}
            </button>
            <button
              onClick={onConfirm}
              disabled={isLoading}
              className={`flex-1 max-w-[140px] px-5 py-2.5 rounded-xl text-white font-bold shadow-lg transition-all transform hover:-translate-y-0.5 active:scale-95 shadow-primary/20 disabled:opacity-75 disabled:cursor-not-allowed disabled:transform-none`}
              style={{ backgroundColor: styles.buttonBg }}
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Saving...</span>
                </div>
              ) : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
