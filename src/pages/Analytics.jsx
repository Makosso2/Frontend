import React, { useEffect, useState } from 'react';
import api from '../api/client';
import Pagemodale from '../components/dashboard/Pagemodal';
import { FileText, Wrench, Clock, CheckCircle, ExclamationTriangle, Folder2Open } from 'react-bootstrap-icons';
import { showNotification } from '../components/common/NotificationToast';

const normalize = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const Analytics = () => {
  const [demandes, setDemandes] = useState([]);
  const [produits, setProduits] = useState([]);
  const [stats, setStats] = useState([]);

  const [filterStatut, setFilterStatut] = useState('');
  const [filterPriorite, setFilterPriorite] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [showModal, setShowModal] = useState(false);
  const [selectedDemande, setSelectedDemande] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const user = (() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  })();

  const currentUserID = user?.UtilisateurID || user?.id || null;
  const currentUserRole = user?.role || '';

  useEffect(() => {
    const fetchDemandes = async () => {
      try {
        const [demandesRes, produitsRes] = await Promise.all([
          api.get('/api/demande/', {
            params: { userId: Number(currentUserID || 0), role: currentUserRole },
          }),
          api.get('/api/requery/produit').catch(() => ({ data: [] })),
        ]);

        setDemandes(demandesRes.data || []);
        setProduits(produitsRes.data || []);
      } catch (err) {
        console.error('Erreur récupération demandes :', err);
      }
    };
    fetchDemandes();
  }, [reloadKey, currentUserID, currentUserRole]);

  const getServiceLabel = (demande) => {
    if (demande?.Nom_S) return demande.Nom_S;
    const produitId = Number(demande?.ProduitID || 0);
    if (!produitId) return '-';
    const produit = (produits || []).find((p) => Number(p.ProduitID) === produitId);
    return produit?.Nom_S || '-';
  };

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/api/requery/demandes/statut', {
          params: { userId: Number(currentUserID || 0), role: currentUserRole },
        });
        const formatted = (res.data?.repartition || []).map((d) => ({
          statut: d.Statut,
          value: d.NombreDemandes,
        }));
        setStats(formatted);
      } catch (err) {
        console.error('Erreur récupération stats :', err);
      }
    };
    fetchStats();
  }, [reloadKey, currentUserID, currentUserRole]);

  const handleOpenModal = async (d) => {
    try {
      const res = await api.get(`/api/requery/demande/${d.DemandeID}`, {
        params: { userId: Number(currentUserID || 0), role: currentUserRole },
      });
      setSelectedDemande({
        ...(res.data?.demande || {}),
        Action_D: res.data?.demande?.Action_D || d.Action_D || d.action || '',
        Action: res.data?.demande?.Action || d.Action || '',
        typeAction: res.data?.demande?.typeAction || d.typeAction || '',
      });
      setShowModal(true);
    } catch (err) {
      console.error(err);
      showNotification('Impossible de charger les détails de la demande.', 'danger');
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedDemande(null);
  };

  const cardMapping = [
    { title: 'Nouvelles', statut: 'nouvelle', icon: <Folder2Open />, color: 'primary' },
    { title: 'En cours', statut: 'en cours', icon: <Clock />, color: 'warning' },
    { title: 'En attente', statut: 'en attente', icon: <ExclamationTriangle />, color: 'secondary' },
    { title: 'Cloturees', statut: 'cloturee', icon: <CheckCircle />, color: 'success' },
  ];

  const filteredDemandes = demandes.filter(
    (d) =>
      (filterStatut ? normalize(d.Statut) === filterStatut : true) &&
      (filterPriorite ? normalize(d.Priorite) === filterPriorite : true)
  );

  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentDemandes = filteredDemandes.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.max(1, Math.ceil(filteredDemandes.length / itemsPerPage));

  const getStatutBadge = (statut) => {
    const key = normalize(statut);
    const map = { nouvelle: 'primary', 'en cours': 'warning', cloturee: 'success', 'en attente': 'secondary' };
    return <span className={`badge bg-${map[key] || 'secondary'}`}>{statut}</span>;
  };

  const getPrioriteBadge = (priorite) => {
    const key = normalize(priorite);
    if (key === 'moyen' || key === 'moyenne') return <span className="badge bg-warning text-dark">Moyenne</span>;
    const map = { forte: 'danger', faible: 'success' };
    return <span className={`badge bg-${map[key] || 'secondary'}`}>{priorite}</span>;
  };

  const getActionBadge = (action) => {
    return normalize(action) === 'devis' ? (
      <span className="badge bg-info"><FileText className="me-1" /> Devis</span>
    ) : (
      <span className="badge bg-dark"><Wrench className="me-1" /> Intervention</span>
    );
  };

  return (
    <div className="container-fluid py-4">
      <div className="row g-3 mb-4">
        {cardMapping.map((card, i) => {
          const data = stats.find((d) => normalize(d.statut) === card.statut);
          const value = data ? data.value : 0;
          return (
            <div key={i} className="col-12 col-sm-6 col-lg-3">
              <div className="dashboard-card rounded-4 p-3 h-100">
                <div className="d-flex align-items-center justify-content-between">
                  <div>
                    <h4 className="mb-0">{value}</h4>
                    <small className="text-muted">{card.title}</small>
                  </div>
                  <div className={`fs-3 text-${card.color}`}>{card.icon}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="row mb-3">
        <div className="col-md-3">
          <select className="form-select" value={filterStatut} onChange={(e) => { setFilterStatut(e.target.value); setCurrentPage(1); }}>
            <option value="">Tous les statuts</option>
            <option value="nouvelle">Nouvelle</option>
            <option value="en cours">En cours</option>
            <option value="cloturee">Cloturee</option>
            <option value="en attente">En attente</option>
          </select>
        </div>
        <div className="col-md-3">
          <select className="form-select" value={filterPriorite} onChange={(e) => { setFilterPriorite(e.target.value); setCurrentPage(1); }}>
            <option value="">Toutes les priorites</option>
            <option value="forte">Forte</option>
            <option value="moyen">Moyenne</option>
            <option value="faible">Faible</option>
          </select>
        </div>
      </div>

      <div className="dashboard-card rounded-2">
        <div className="card-header bg-white">
          <h5 className="mb-0">Demandes</h5>
        </div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Client</th>
                <th>Titre</th>
                <th>Service</th>
                <th>Statut</th>
                <th>Priorite</th>
                <th>Date</th>
                <th>Action</th>
                <th>Gestion</th>
              </tr>
            </thead>
            <tbody>
              {currentDemandes.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted py-3">Aucune demande</td>
                </tr>
              ) : (
                currentDemandes.map((d) => (
                  <tr key={d.DemandeID}>
                    <td className="fw-semibold">{d.Entreprise_U}</td>
                    <td>{d.Nom_D}</td>
                    <td>{getServiceLabel(d)}</td>
                    <td>{getStatutBadge(d.Statut)}</td>
                    <td>{getPrioriteBadge(d.Priorite)}</td>
                    <td>{d.DateDebut_D ? new Date(d.DateDebut_D).toLocaleDateString() : '-'}</td>
                    <td>{getActionBadge(d.Action_D)}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => handleOpenModal(d)}>
                        Gerer
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="d-flex justify-content-between align-items-center p-3">
          <span className="text-muted">Page {currentPage} / {totalPages}</span>
          <div>
            <button className="btn btn-outline-secondary btn-sm me-2" disabled={currentPage === 1} onClick={() => setCurrentPage((prev) => prev - 1)}>Precedent</button>
            <button className="btn btn-outline-secondary btn-sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage((prev) => prev + 1)}>Suivant</button>
          </div>
        </div>
      </div>

      {selectedDemande && (
        <Pagemodale
          key={selectedDemande.DemandeID}
          show={showModal}
          onClose={handleCloseModal}
          demande={selectedDemande}
          currentUserID={Number(currentUserID || 0)}
          currentUserRole={currentUserRole}
          refresh={() => setReloadKey((prev) => prev + 1)}
        />
      )}
    </div>
  );
};

export default Analytics;


