/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from "react";
import { Toast } from "react-bootstrap";

const listeners = new Set();

export const showNotification = (message, type = "success", duration = 4000) => {
  const payload = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    message,
    type,
    duration,
  };
  listeners.forEach((listener) => listener(payload));
};

const variantByType = {
  success: "success",
  danger: "danger",
  warning: "warning",
  info: "info",
};

const NotificationToast = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (payload) => {
      setToasts((prev) => [...prev, payload]);
    };

    listeners.add(handler);
    return () => listeners.delete(handler);
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  return (
    <div className="toast-container position-fixed top-0 end-0 p-3" style={{ zIndex: 3000 }}>
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          bg={variantByType[toast.type] || "info"}
          onClose={() => removeToast(toast.id)}
          autohide
          delay={toast.duration}
          className="mb-2"
        >
          <Toast.Body className="text-white">{toast.message}</Toast.Body>
        </Toast>
      ))}
    </div>
  );
};

export default NotificationToast;
