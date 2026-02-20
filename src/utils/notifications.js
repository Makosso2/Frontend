import axios from 'axios';

const notifyUpdated = () => {
  window.dispatchEvent(new Event('crm-notifications-updated'));
};

const mapNotification = (item) => ({
  id: item.NotificationID,
  userId: item.UtilisateurID,
  title: item.Titre || 'Notification',
  message: item.Message_N || '',
  type: item.Type_N || 'info',
  read: Boolean(item.IsRead),
  createdAt: item.DateCreation,
  demandeId: item.DemandeID || null,
});

export const getNotificationsForUser = async (userId) => {
  if (!userId) return [];
  const res = await axios.get('/api/notification', {
    params: { userId: Number(userId) },
  });
  return (res.data || []).map(mapNotification);
};

export const getUnreadCount = async (userId) => {
  const list = await getNotificationsForUser(userId);
  return list.filter((item) => !item.read).length;
};

export const markNotificationRead = async (notificationId) => {
  if (!notificationId) return;
  await axios.put(`/api/notification/${notificationId}/read`);
  notifyUpdated();
};

export const markAllNotificationsRead = async (userId) => {
  if (!userId) return;
  await axios.put('/api/notification/read-all', { userId: Number(userId) });
  notifyUpdated();
};

export const addNotificationForUsers = async (userIds, message, meta = {}) => {
  const targets = [...new Set((userIds || []).map((id) => Number(id)).filter(Boolean))];
  if (!targets.length || !message) return;

  await Promise.all(
    targets.map((userId) =>
      axios.post('/api/notification', {
        UtilisateurID: userId,
        Titre: meta.title || 'Mise a jour de demande',
        Message_N: message,
        Type_N: meta.type || 'info',
        DemandeID: meta.demandeId || null,
      })
    )
  );

  notifyUpdated();
};

export const addNotifications = async (entries) => {
  const items = Array.isArray(entries) ? entries : [];
  if (!items.length) return;

  await Promise.all(
    items
      .filter((entry) => Number(entry?.userId) && entry?.message)
      .map((entry) =>
        axios.post('/api/notification', {
          UtilisateurID: Number(entry.userId),
          Titre: entry?.meta?.title || 'Mise a jour de demande',
          Message_N: entry.message,
          Type_N: entry?.meta?.type || 'info',
          DemandeID: entry?.meta?.demandeId || null,
        })
      )
  );

  notifyUpdated();
};
