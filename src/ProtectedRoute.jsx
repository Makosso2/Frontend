// ProtectedRoute.jsx
import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ user, allowedRoles, children }) => {
  if (!user) return <Navigate to="/login" replace />; 

  if (
    allowedRoles &&
    !allowedRoles.some(role => role.toLowerCase() === user.role.toLowerCase())
  ) return <Navigate to="/" replace />;

  return children;
};


export default ProtectedRoute;
