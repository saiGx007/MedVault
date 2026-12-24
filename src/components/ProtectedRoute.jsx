import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRole }) {
  const { authReady, isAuthenticated, user } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fa]">
        <div className="flex items-center gap-3 text-sm font-medium text-[#475569]">
          <span className="w-4 h-4 rounded-full border-2 border-[#2563eb] border-t-transparent animate-spin" />
          <span>Restoring your MedVault session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole === 'ADMIN' && !user.isAdminEmail) {
    return <Navigate to={user.role === 'DOCTOR' ? '/doctor/dashboard' : '/patient/dashboard'} replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    const home = `/${String(user.role).toLowerCase()}/dashboard`;
    return <Navigate to={home} replace />;
  }

  return children;
}