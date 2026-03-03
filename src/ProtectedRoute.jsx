// ProtectedRoute.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { normalizeRole } from './utils/auth';

const ProtectedRoute = ({ user, allowedRoles, children }) => {
  if (!user) return <Navigate to="/login" replace />; 

  if (
    allowedRoles &&
    !allowedRoles.some((role) => normalizeRole(role) === normalizeRole(user?.role))
  ) return <Navigate to="/" replace />;

  return children;
};


export default ProtectedRoute;
