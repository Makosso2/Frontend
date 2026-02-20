import React from 'react';
import Logo from '../layout/logo.png'

const LoadingSpinner = () => {
  return (
    <div className="d-flex justify-content-center align-items-center min-vh-100 bg-light">
      <div className="text-center">
        <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }} role="status">
          <span className="visually-hidden">Chargement...</span>
        </div>
        <div className="mt-3">
          <img src={Logo} alt="Logo" style={{ height: 300 }} />
          <p className="text-muted">Préparation de votre expérience 2026...</p>
        </div>
      </div>
    </div>
  );
};

export default LoadingSpinner;