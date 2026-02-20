import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle, ExclamationTriangle, InfoCircle } from 'react-bootstrap-icons';
import {
  getNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from '../utils/notifications';

const formatDateTime = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('fr-FR');
};

const typeBadge = (type) => {
  const key = (type || '').toLowerCase();
  if (key === 'success') return { label: 'Cloturée', className: 'bg-success' };
  if (key === 'warning') return { label: 'En Attent', className: 'bg-warning text-dark' };
  if (key === 'danger' || key === 'error') return { label: 'Danger', className: 'bg-danger' };
  return { label: 'Info', className: 'bg-info text-dark' };
};

const NotificationHistory = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const user = useMemo(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  const currentUserId = Number(user?.UtilisateurID || user?.id || 0);

  const loadNotifications = useCallback(async () => {
    if (!currentUserId) {
      setNotifications([]);
      return;
    }
    try {
      setLoading(true);
      const data = await getNotificationsForUser(currentUserId);
      setNotifications(data || []);
    } catch (err) {
      console.error('Erreur chargement historique notifications :', err);
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    loadNotifications();

    const onCustomUpdate = () => loadNotifications();
    window.addEventListener('crm-notifications-updated', onCustomUpdate);
    return () => {
      window.removeEventListener('crm-notifications-updated', onCustomUpdate);
    };
  }, [loadNotifications]);

  const filteredNotifications = useMemo(() => {
    const searchKey = search.trim().toLowerCase();
    return notifications.filter((item) => {
      if (statusFilter === 'read' && !item.read) return false;
      if (statusFilter === 'unread' && item.read) return false;
      if (!searchKey) return true;

      const haystack = `${item.title || ''} ${item.message || ''}`.toLowerCase();
      return haystack.includes(searchKey);
    });
  }, [notifications, search, statusFilter]);

  const unreadCount = notifications.filter((item) => !item.read).length;

  const handleMarkAll = async () => {
    if (!currentUserId) return;
    try {
      await markAllNotificationsRead(currentUserId);
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch (err) {
      console.error('Erreur marquage global notifications :', err);
    }
  };

  const handleMarkOne = async (notificationId) => {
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
    <div className="container-fluid py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h3 className="mb-1 d-flex align-items-center gap-2">
            <Bell />
            Historique des notifications
          </h3>
          <div className="text-muted small">
            {notifications.length} notification(s), dont {unreadCount} non lue(s)
          </div>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={loadNotifications}>
            Actualiser
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleMarkAll} disabled={!unreadCount}>
            Tout marquer lu
          </button>
        </div>
      </div>

      <div className="card shadow-sm mb-3">
        <div className="card-body">
          <div className="row g-2">
            <div className="col-md-3">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Toutes</option>
                <option value="unread">Non lues</option>
                <option value="read">Lues</option>
              </select>
            </div>
            <div className="col-md-9">
              <input
                type="text"
                className="form-control"
                placeholder="Rechercher par titre ou message..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="list-group list-group-flush">
          {loading ? (
            <div className="list-group-item text-muted">Chargement...</div>
          ) : filteredNotifications.length === 0 ? (
            <div className="list-group-item text-muted">Aucune notification trouvee</div>
          ) : (
            filteredNotifications.map((item) => {
              const badge = typeBadge(item.type);
              return (
                <div key={item.id} className="list-group-item">
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className={`badge ${badge.className}`}>{badge.label}</span>
                        <strong>{item.title || 'Notification'}</strong>
                        {!item.read && <span className="badge bg-danger">Non lue</span>}
                      </div>
                      <div className="text-muted">{item.message || ''}</div>
                      <div className="small text-secondary mt-1">
                        {item.type === 'warning' ? <ExclamationTriangle className="me-1" /> : <InfoCircle className="me-1" />}
                        {formatDateTime(item.createdAt)}
                      </div>
                    </div>
                    {!item.read && (
                      <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={() => handleMarkOne(item.id)}
                      >
                        <CheckCircle className="me-1" />
                        Marquer lu
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default NotificationHistory;
