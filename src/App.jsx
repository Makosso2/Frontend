import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import Layout from './components/layout';

// Pages
import Login from './pages/Login';
import Accueil from './pages/Accueil';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import Customers from './pages/Customers';
import Products from './pages/Products';
import Orders from './pages/Orders';
import Support from './pages/support';
import Settings from './pages/Settings';
import NotificationHistory from './pages/NotificationHistory';

function App() {
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem('user');
    return storedUser ? JSON.parse(storedUser) : null;
  });

  return (
    <Router>
      <Routes>
        {/* Pages publiques */}
        <Route path="/" element={<Accueil />} />
        <Route path="/login" element={<Login onLogin={setUser} />} />

        {/* Pages protégées */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute user={user} allowedRoles={['Agent', 'Administrateur', 'Responsable']}>
              <Layout user={user}>
                <Dashboard />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedRoute user={user} allowedRoles={['Agent', 'Administrateur', 'Responsable']}>
              <Layout user={user}>
                <Analytics />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customers"
          element={
            <ProtectedRoute user={user} allowedRoles={['Administrateur']}>
              <Layout user={user}>
                <Customers />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/products"
          element={
            <ProtectedRoute user={user} allowedRoles={['Administrateur']}>
              <Layout user={user}>
                <Products />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute user={user} allowedRoles={['Client']}>
              <Layout user={user}>
                <Orders />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute user={user}>
              <Layout user={user}>
                <Support />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute user={user}>
              <Layout user={user}>
                <Settings />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute user={user}>
              <Layout user={user}>
                <NotificationHistory />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Redirection vers accueil */}
        <Route path="*" element={<Accueil />} />
      </Routes>
    </Router>
  );
}

export default App;
