import React, { useMemo, useState } from 'react';
import { PersonGear, Bell, ShieldLock } from 'react-bootstrap-icons';
import { showNotification } from '../components/common/NotificationToast';

const SETTINGS_KEY = 'crm_settings';

const readSettings = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const Settings = () => {
  const user = useMemo(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  const stored = readSettings();
  const [emailNotif, setEmailNotif] = useState(stored.emailNotif ?? true);
  const [appNotif, setAppNotif] = useState(stored.appNotif ?? true);
  const [language, setLanguage] = useState(stored.language || 'fr');
  const [timezone, setTimezone] = useState(stored.timezone || 'Africa/Kinshasa');

  const displayName =
    [user?.Prenom_U, user?.Nom_U].filter(Boolean).join(' ') ||
    user?.nom ||
    'Utilisateur';
  const displayRole = user?.Roles || user?.role || '-';
  const displayEmail = user?.Email_U || '-';
  const displayEntreprise = user?.Entreprise_U || user?.entreprise || '-';

  const handleSavePreferences = () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        emailNotif,
        appNotif,
        language,
        timezone,
      })
    );
    showNotification('Parametres enregistres.', 'success');
  };

  return (
    <div className="container-fluid py-4">
      <div className="mb-4">
        <h2 className="mb-1">Parametres</h2>
        <p className="text-muted mb-0">Gerez votre profil, vos notifications et vos preferences.</p>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 d-flex align-items-center gap-2">
              <PersonGear />
              <h5 className="mb-0">Profil</h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label text-muted small">Nom complet</label>
                <input className="form-control" value={displayName} disabled />
              </div>
              <div className="mb-3">
                <label className="form-label text-muted small">Role</label>
                <input className="form-control" value={displayRole} disabled />
              </div>
              <div className="mb-3">
                <label className="form-label text-muted small">Email</label>
                <input className="form-control" value={displayEmail} disabled />
              </div>
              <div>
                <label className="form-label text-muted small">Entreprise</label>
                <input className="form-control" value={displayEntreprise} disabled />
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 d-flex align-items-center gap-2">
              <Bell />
              <h5 className="mb-0">Notifications</h5>
            </div>
            <div className="card-body">
              <div className="form-check form-switch mb-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="appNotif"
                  checked={appNotif}
                  onChange={(e) => setAppNotif(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="appNotif">
                  Notifications dans l'application
                </label>
              </div>

              <div className="form-check form-switch mb-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="emailNotif"
                  checked={emailNotif}
                  onChange={(e) => setEmailNotif(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="emailNotif">
                  Notifications par email
                </label>
              </div>
            </div>
          </div>
        </div>

        

        <div className="col-lg-6">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0">
              <h5 className="mb-0">Preferences regionales</h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label">Langue</label>
                <select className="form-select" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="fr">Francais</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="mb-3">
                <label className="form-label">Fuseau horaire</label>
                <select className="form-select" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  <option value="Africa/Kinshasa">Africa/Kinshasa</option>
                  <option value="Europe/Paris">Europe/Paris</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <button className="btn btn-primary" onClick={handleSavePreferences}>
                Enregistrer les preferences
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;


