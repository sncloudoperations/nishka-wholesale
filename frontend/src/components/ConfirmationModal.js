import React from 'react';

const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Yes, Delete',
  cancelLabel = 'No, Cancel',
  variant = 'danger' // danger, success, info
}) => {
  if (!isOpen) return null;

  const getVariantStyles = () => {
    switch (variant) {
      case 'success':
        return {
          iconBg: 'bg-primary-light',
          iconColor: 'text-primary',
          buttonBg: 'var(--primary)',
          iconPath: 'M5 13l4 4L19 7'
        };
      case 'info':
        return {
          iconBg: 'bg-primary-light',
          iconColor: 'text-primary',
          buttonBg: 'var(--primary)',
          iconPath: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
        };
      case 'danger':
      default:
        return {
          iconBg: 'bg-red-50',
          iconColor: 'text-red-500',
          buttonBg: 'var(--danger)',
          iconPath: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z'
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200 pointer-events-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all scale-100 opacity-100">
        <div className="p-6">
          <div className={`w-12 h-12 rounded-full ${styles.iconBg} mx-auto flex items-center justify-center mb-4`}>
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${styles.iconColor}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={styles.iconPath} />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-center text-slate-800 mb-2">{title}</h3>
          <p className="text-center text-slate-500 mb-6">{message}</p>

          <div className="flex gap-3 justify-center">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
            >
              {cancelLabel}
            </button>
            <button
              onClick={onConfirm}
              className={`px-5 py-2.5 rounded-xl text-white font-bold shadow-lg transition-all transform hover:-translate-y-0.5`}
              style={{ backgroundColor: variant === 'success' || variant === 'info' ? 'var(--primary)' : 'var(--danger)' }}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
