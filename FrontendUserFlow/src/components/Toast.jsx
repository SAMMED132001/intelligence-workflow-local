// src/components/Toast.jsx
import React, { useEffect, useState } from 'react';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

const toastVariants = {
  success: {
    icon: CheckCircle,
    bgColor: 'bg-green-50',
    borderColor: 'border-green-400',
    textColor: 'text-green-800',
    iconColor: 'text-green-400',
    progressColor: 'bg-green-500',
  },
  error: {
    icon: AlertCircle,
    bgColor: 'bg-red-50',
    borderColor: 'border-red-400',
    textColor: 'text-red-800',
    iconColor: 'text-red-400',
    progressColor: 'bg-red-500',
  },
  warning: {
    icon: AlertTriangle,
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-400',
    textColor: 'text-yellow-800',
    iconColor: 'text-yellow-400',
    progressColor: 'bg-yellow-500',
  },
  info: {
    icon: Info,
    bgColor: 'bg-blue-50 dark:bg-slate-900',
    borderColor: 'border-blue-400 dark:border-blue-500',
    textColor: 'text-blue-900 dark:text-blue-100',
    iconColor: 'text-blue-600 dark:text-blue-300',
    progressColor: 'bg-blue-500',
  },
};

const Toast = ({ 
  id, 
  message, 
  type = 'info', 
  duration = 5000, 
  onClose,
  position = 'bottom-right', // ✅ Default changed to bottom-right
  title,
  action,
  actionLabel,
  onActionClick,
  dismissible = true,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);

  const variant = toastVariants[type] || toastVariants.info;
  const Icon = variant.icon;

  useEffect(() => {
    if (duration === 0) return;

    const startTime = Date.now();
    const interval = 50;
    
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);
      
      if (remaining <= 0) {
        clearInterval(timer);
        handleClose();
      }
    }, interval);

    return () => clearInterval(timer);
  }, [duration]);

  const handleClose = () => {
    if (!dismissible) return;
    setIsVisible(false);
    setTimeout(() => {
      onClose(id);
    }, 300);
  };

  if (!isVisible) return null;

  return (
    <div 
      className={`
        fixed z-50 w-full max-w-sm 
        ${position === 'top-right' ? 'top-4 right-4' : ''}
        ${position === 'top-left' ? 'top-4 left-4' : ''}
        ${position === 'bottom-right' ? 'bottom-4 right-4' : ''}
        ${position === 'bottom-left' ? 'bottom-4 left-4' : ''}
        ${position === 'top-center' ? 'top-4 left-1/2 -translate-x-1/2' : ''}
        ${position === 'bottom-center' ? 'bottom-4 left-1/2 -translate-x-1/2' : ''}
        transform transition-all duration-300 ease-in-out
        ${isVisible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}
      `}
    >
      <div className={`
        relative overflow-hidden rounded-lg shadow-lg border 
        ${variant.bgColor} ${variant.borderColor}
      `}>
        <div className="p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <Icon className={`h-5 w-5 ${variant.iconColor}`} aria-hidden="true" />
            </div>
            <div className="ml-3 w-0 flex-1">
              {title && (
                <p className={`text-sm font-medium ${variant.textColor}`}>
                  {title}
                </p>
              )}
              <p className={`text-sm ${variant.textColor} ${title ? 'mt-1' : ''}`}>
                {message}
              </p>
              {action && (
                <div className="mt-3">
                  <button
                    onClick={() => {
                      if (onActionClick) onActionClick();
                      if (dismissible) handleClose();
                    }}
                    className={`
                      inline-flex items-center px-3 py-1.5 border border-transparent 
                      text-xs font-medium rounded-md shadow-sm 
                      ${variant.textColor} ${variant.bgColor}
                      hover:bg-opacity-80 focus:outline-none focus:ring-2 
                      focus:ring-offset-2 focus:ring-${type}-500
                    `}
                  >
                    {actionLabel || 'Action'}
                  </button>
                </div>
              )}
            </div>
            {dismissible && (
              <div className="ml-4 flex-shrink-0 flex">
                <button
                  onClick={handleClose}
                  className={`
                    inline-flex rounded-md p-1.5 
                    ${variant.bgColor} ${variant.textColor}
                    hover:bg-opacity-80 focus:outline-none focus:ring-2 
                    focus:ring-offset-2 focus:ring-${type}-500
                  `}
                >
                  <span className="sr-only">Close</span>
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
        {duration > 0 && (
          <div 
            className="absolute bottom-0 left-0 h-1 transition-all duration-50"
            style={{ 
              width: `${progress}%`,
              backgroundColor: variant.progressColor,
            }}
          />
        )}
      </div>
    </div>
  );
};

// ✅ FIXED: Toast Container Component
export const ToastContainer = ({ toasts, removeToast }) => {
  if (toasts.length === 0) return null;

  // Group toasts by position
  const groupedToasts = toasts.reduce((acc, toast) => {
    // ✅ CHANGED: Default from 'top-right' to 'bottom-right'
    const position = toast.position || 'bottom-right';
    if (!acc[position]) acc[position] = [];
    acc[position].push(toast);
    return acc;
  }, {});

  return (
    <>
      {Object.entries(groupedToasts).map(([position, positionToasts]) => (
        <div 
          key={position}
          className={`fixed z-50 flex flex-col gap-2 ${
            position.includes('bottom') ? 'toast-container-bottom' : ''
          }`}
          style={{
            top: position.includes('top') ? '1rem' : 'auto',
            bottom: position.includes('bottom') ? '1rem' : 'auto',
            left: position.includes('left') ? '1rem' : 'auto',
            right: position.includes('right') ? '1rem' : 'auto',
            ...(position === 'top-center' || position === 'bottom-center' ? {
              left: '50%',
              transform: 'translateX(-50%)',
            } : {}),
          }}
        >
          {positionToasts.map((toast) => (
            <Toast
              key={toast.id}
              {...toast}
              onClose={removeToast}
            />
          ))}
        </div>
      ))}
    </>
  );
};

// Toast Provider & Hook
const ToastContext = React.createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = (toast) => {
    const id = toast.id || Date.now().toString();
    // ✅ Ensure position defaults to bottom-right if not provided
    const newToast = { 
      ...toast, 
      id,
      position: toast.position || 'bottom-right' 
    };
    setToasts((prev) => [...prev, newToast]);
    return id;
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const clearAllToasts = () => {
    setToasts([]);
  };

  const success = (message, options = {}) => {
    return addToast({ message, type: 'success', ...options });
  };

  const error = (message, options = {}) => {
    return addToast({ message, type: 'error', ...options });
  };

  const warning = (message, options = {}) => {
    return addToast({ message, type: 'warning', ...options });
  };

  const info = (message, options = {}) => {
    return addToast({ message, type: 'info', ...options });
  };

  return (
    <ToastContext.Provider
      value={{
        toasts,
        addToast,
        removeToast,
        clearAllToasts,
        success,
        error,
        warning,
        info,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

// Standalone toast functions
let toastContainer = null;

export const showToast = (message, type = 'info', options = {}) => {
  if (toastContainer) {
    const id = Date.now().toString();
    const toast = { 
      id, 
      message, 
      type, 
      position: 'bottom-right', // ✅ Default to bottom-right
      ...options 
    };
    toastContainer.addToast(toast);
    return id;
  }
  console.warn('Toast container not initialized. Wrap your app with ToastProvider.');
  return null;
};

showToast.success = (message, options) => showToast(message, 'success', options);
showToast.error = (message, options) => showToast(message, 'error', options);
showToast.warning = (message, options) => showToast(message, 'warning', options);
showToast.info = (message, options) => showToast(message, 'info', options);

export default Toast;
