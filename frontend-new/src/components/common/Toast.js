import { useEffect } from 'react';
import './Toast.css';

export function Toast({ toasts, removeToast }) {
  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <ToastItem 
          key={toast.id} 
          toast={toast} 
          onRemove={() => removeToast(toast.id)} 
        />
      ))}
    </div>
  );
}

function ToastItem({ toast, onRemove }) {
  useEffect(() => {
    const timer = setTimeout(onRemove, toast.duration || 3500);
    return () => clearTimeout(timer);
  }, [onRemove, toast.duration]);

  return (
    <div className={`toast toast-${toast.type || 'info'}`}>
      <span className="toast-message">{toast.message}</span>
      <button className="toast-close" onClick={onRemove}>×</button>
    </div>
  );
}
