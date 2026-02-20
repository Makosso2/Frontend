import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from './logo.png';
import { Bell, Person } from 'react-bootstrap-icons';
import {
  getNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../utils/notifications';

const formatRelativeTime = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'A l instant';
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Il y a ${days} j`;
};

const typeClass = (type) => {
  const key = (type || '').toLowerCase();
  if (key === 'success') return 'notif-item notif-success';
  if (key === 'warning') return 'notif-item notif-warning';
  if (key === 'danger' || key === 'error') return 'notif-item notif-danger';
  return 'notif-item notif-info';
};

const Header = ({ toggleSidebar, user }) => {
  const HEADER_HEIGHT = 72;
  const navigate = useNavigate();

  const displayName =
    [user?.Prenom_U, user?.Nom_U].filter(Boolean).join(' ') ||
    user?.nom ||
    user?.username ||
    'Utilisateur';

  const displayEntreprise = (
    user?.Entreprise_U ||
    user?.entreprise ||
    user?.Entreprise ||
    'Entreprise non definie'
  )
    .toString()
    .trim();

  const currentUserId = useMemo(
    () => Number(user?.UtilisateurID || user?.id || 0),
    [user?.UtilisateurID, user?.id]
  );

  const [notifications, setNotifications] = useState([]);
  const [loadingNotif, setLoadingNotif] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  useEffect(() => {
    let mounted = true;

    const syncNotifications = async () => {
      if (!currentUserId) {
        if (mounted) setNotifications([]);
        return;
      }
      try {
        if (mounted) setLoadingNotif(true);
        const list = await getNotificationsForUser(currentUserId);
        if (mounted) setNotifications(list);
      } catch (err) {
        console.error('Erreur chargement notifications :', err);
      } finally {
        if (mounted) setLoadingNotif(false);
      }
    };

    syncNotifications();
    const intervalId = setInterval(syncNotifications, 30000);
    const onCustomUpdate = () => syncNotifications();
    window.addEventListener('crm-notifications-updated', onCustomUpdate);

    return () => {
      mounted = false;
      clearInterval(intervalId);
      window.removeEventListener('crm-notifications-updated', onCustomUpdate);
    };
  }, [currentUserId]);

  const handleMarkAllRead = async () => {
    if (!currentUserId) return;
    try {
      await markAllNotificationsRead(currentUserId);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch (err) {
      console.error('Erreur marquage notifications :', err);
    }
  };

  const handleMarkOneRead = async (notificationId) => {
    try {
      await markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((item) => (item.id === notificationId ? { ...item, read: true } : item))
      );
    } catch (err) {
      console.error('Erreur marquage notification :', err);
    }
  };

  return (
    <header
      className="position-fixed top-0 start-0 end-0 bg-white border-bottom shadow-sm"
      style={{ height: HEADER_HEIGHT, zIndex: 1100 }}
    >
      <div className="container-fluid h-100">
        <div className="d-flex align-items-center justify-content-between h-100">
          <div className="d-flex align-items-center gap-3">
            <button className="btn btn-outline-primary" onClick={toggleSidebar}>
              &#9776;
            </button>

            <img src={Logo} alt="Logo" style={{ height: '50px', objectFit: 'contain' }} />
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="dropdown">
              <button className="btn btn-light position-relative" data-bs-toggle="dropdown">
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                    {unreadCount}
                  </span>
                )}
              </button>
              <div className="dropdown-menu dropdown-menu-end shadow notification-menu">
                <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
                  <h6 className="mb-0">Notifications</h6>
                  <div className="d-flex gap-2 align-items-center">
                    <button type="button" className="btn btn-link btn-sm p-0" onClick={handleMarkAllRead}>
                      Tout marquer lu
                    </button>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0"
                      onClick={() => navigate('/notifications')}
                    >
                      Voir tout
                    </button>
                  </div>
                </div>

                <div className="notification-list">
                  {loadingNotif ? (
                    <span className="dropdown-item-text text-muted">Chargement...</span>
                  ) : notifications.length === 0 ? (
                    <span className="dropdown-item-text text-muted">Aucune notification</span>
                  ) : (
                    notifications.slice(0, 8).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`${typeClass(item.type)} ${item.read ? 'is-read' : ''}`}
                        onClick={() => !item.read && handleMarkOneRead(item.id)}
                      >
                        <div className="notif-head">
                          <span className="notif-title">{item.title || 'Notification'}</span>
                          {!item.read && <span className="notif-dot" />}
                        </div>
                        <div className="notif-message">{item.message}</div>
                        <div className="notif-time">{formatRelativeTime(item.createdAt)}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="dropdown">
              <button
                className="btn btn-link text-decoration-none d-flex align-items-center gap-2"
                data-bs-toggle="dropdown"
              >
                <Person size={20} />
                <div className="d-none d-md-block text-start">
                  <div className="fw-semibold small">{displayName}</div>
                  <div className="text-muted small">{displayEntreprise}</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
