import React from 'react';
import { NavLink } from 'react-router-dom';
import { Grid, BarChart, People, Cart, Box, Gear, QuestionCircle, BoxArrowRight, Bell } from 'react-bootstrap-icons';
import { normalizeRole } from '../../utils/auth';

const menuItems = [
  { label: 'Dashboard', icon: Grid, path: '/dashboard', roles: ['Agent', 'Administrateur', 'Responsable'] },
  { label: 'Demande', icon: BarChart, path: '/analytics', roles: ['Agent', 'Administrateur', 'Responsable'] },
  { label: 'Dashbord', icon: Box, path: '/orders', roles: ['Client'] },
  { label: 'Utilisateur', icon: People, path: '/customers', roles: ['Administrateur'] },
  { label: 'Service', icon: Cart, path: '/services', roles: ['Administrateur'] },
  { label: 'Produit', icon: Cart, path: '/produits', roles: ['Administrateur'] },
  { label: 'Notifications', icon: Bell, path: '/notifications', roles: ['Agent', 'Administrateur', 'Responsable', 'Client'] },
  { label: 'Paramètre', icon: Gear, path: '/settings', roles: ['Agent', 'Administrateur', 'Responsable', 'Client'] },
  { label: 'Support', icon: QuestionCircle, path: '/support', roles: ['Agent', 'Administrateur', 'Responsable', 'Client'] },
];

const HEADER_HEIGHT = 72;

const Sidebar = ({ isCollapsed, user }) => {
  const sidebarWidth = isCollapsed ? 72 : 240;
  const displayEntreprise =
    user?.Entreprise_U ||
    user?.entreprise ||
    user?.Entreprise ||
    '';

  const handleLogout = () => {
    localStorage.removeItem('user');
    window.location.href = '/login';
  };

  if (!user) return null;

  return (
    <aside
      className="position-fixed bg-primary text-white d-flex flex-column"
      style={{
        top: HEADER_HEIGHT,
        left: 0,
        width: sidebarWidth,
        height: `calc(100vh - ${HEADER_HEIGHT}px)`,
        paddingTop: '20px',
        transition: 'width 0.3s ease',
        overflowY: 'auto',
        zIndex: 1000,
      }}
    >
      <nav className="nav flex-column gap-1 px-2 mt-3 w-100">
        {menuItems
          .filter((item) => item.roles.map(normalizeRole).includes(normalizeRole(user?.role)))
          .map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `d-flex align-items-center justify-content-${isCollapsed ? 'center' : 'start'} gap-2 p-2 rounded text-white text-decoration-none ${
                    isActive ? 'bg-white bg-opacity-25 fw-bold' : 'hover-bg-light'
                  }`
                }
              >
                <Icon size={20} />
                {!isCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
      </nav>

      <div className="mt-auto w-100 px-2 pb-3">
        {!isCollapsed && (
          <div className="small text-white-50 mb-2 px-2">
            <div>{displayEntreprise}</div>
          </div>
        )}

        <button
          type="button"
          className={`btn btn-danger w-100 d-flex align-items-center ${isCollapsed ? 'justify-content-center' : 'justify-content-start'} gap-2`}
          onClick={handleLogout}
          title="Deconnexion"
        >
          <BoxArrowRight size={18} />
          {!isCollapsed && <span>Deconnexion</span>}
        </button>
      </div>

      <style>
        {`
          .hover-bg-light:hover {
            background-color: rgba(255,255,255,0.2);
          }
        `}
      </style>
    </aside>
  );
};

export default Sidebar;
