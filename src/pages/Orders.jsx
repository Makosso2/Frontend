import React, { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { CheckCircle, Clock, XCircle, FileText, ExclamationTriangle, FolderPlus } from 'react-bootstrap-icons';
import NewOrderModal from '../components/dashboard/NewOrderModal';
import DetailOrderModal from '../components/dashboard/DetailOrderModal';

const CARD_MAPPING = [
  { title: 'Nouvelle', key: 'nouvelle', icon: <XCircle />, color: 'primary' },
  { title: 'En cours', key: 'en cours', icon: <Clock />, color: 'warning' },
  { title: 'En attente', key: 'en attente', icon: <ExclamationTriangle />, color: 'danger' },
  { title: 'Cloturee', key: 'cloturee', icon: <CheckCircle />, color: 'success' },
];

const resolveDemandeId = (source) =>
  Number(
    source?.DemandeID ||
    source?.demandeId ||
    source?.demandeID ||
    source?.ID ||
    source?.id ||
    0
  );

const Orders = () => {
  const [user] = useState(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  const [demandes, setDemandes] = useState([]);
  const [statutFilter, setStatutFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const clientId = user?.id || user?.ClientID || user?.UtilisateurID || null;
  const currentUserRole = user?.role || '';
  const [userEntreprise, setUserEntreprise] = useState(
    user?.Entreprise_U || user?.entreprise || user?.Entreprise || ''
  );

  const normalize = (value) =>
    (value || '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  useEffect(() => {
    const fetchUserEntreprise = async () => {
      if (userEntreprise || !clientId) return;
      try {
          const res = await api.get(`/api/utilisateur/${clientId}`);
        const entrepriseFromApi =
          res.data?.Entreprise_U || res.data?.entreprise || res.data?.Entreprise || '';
        setUserEntreprise(entrepriseFromApi);
      } catch (err) {
        console.error(err);
      }
    };
    fetchUserEntreprise();
  }, [clientId, userEntreprise]);

  useEffect(() => {
    const fetchDemandes = async () => {
      try {
        const [entrepriseRes, demandesRes] = await Promise.all([
          api.get('/api/requery/demandes/entreprise', {
            params: { userId: Number(clientId || 0), role: currentUserRole },
          }),
          api
            .get('/api/demande', {
              params: { userId: Number(clientId || 0), role: currentUserRole },
            })
            .catch(() => ({ data: [] })),
        ]);

        const demandesById = new Map(
          (demandesRes.data || [])
            .map((item) => [resolveDemandeId(item), item])
            .filter(([id]) => id > 0)
        );

        const normalized = (entrepriseRes.data || []).map((d) => {
          const demandeId = resolveDemandeId(d);
          const demandeFull = demandesById.get(demandeId) || {};
          const rawDate = d.date || d.DateDebut_D || d.Date_D || d.DateDemande || null;
          return {
            ...d,
            DemandeID: demandeId || resolveDemandeId(demandeFull),
            produit: d.produit || d.Nom_P || d.Nom_D || demandeFull.Nom_D || '-',
            statut: d.statut || d.Statut || demandeFull.Statut || '',
            action: d.action || d.Action_D || d.Action || d.typeAction || demandeFull.Action_D || '',
            description: d.description || d.Commentaire_D || d.commentaire || demandeFull.Commentaire_D || '',
            file:
              d.pieceJointeUrl ||
              d.file ||
              d.PieceJointe ||
              d.piece_jointe ||
              d.pieceJointe ||
              demandeFull.PieceJointe_D ||
              '',
            date: rawDate ? new Date(rawDate).toLocaleDateString() : '',
          };
        });

        const normalizedUserEntreprise = normalize(userEntreprise);
        const userClientId = Number(clientId || 0);

        const filteredByUser = normalized.filter((d) => {
          const demandeEntreprise = normalize(d.entreprise || d.Entreprise_U || d.Entreprise || '');
          const demandeClientId = Number(d.ClientID || d.Client || d.UtilisateurID || 0);

          const sameEntreprise = Boolean(
            normalizedUserEntreprise &&
            demandeEntreprise &&
            demandeEntreprise === normalizedUserEntreprise
          );
          const sameClient = Boolean(userClientId && demandeClientId && demandeClientId === userClientId);

          // Client: on garde seulement ses demandes (match entreprise ou match id client)
          return sameEntreprise || sameClient;
        });

        setDemandes(filteredByUser);
      } catch (err) {
        console.error(err);
      }
    };

    fetchDemandes();
  }, [clientId, currentUserRole, userEntreprise, reloadKey]);

  const filteredDemandes = useMemo(
    () =>
      demandes.filter((d) => {
        if (!statutFilter) return true;
        return normalize(d.statut) === statutFilter;
      }),
    [demandes, statutFilter]
  );

  const stats = useMemo(
    () => CARD_MAPPING.map((card) => ({
      key: card.key,
      value: demandes.filter((d) => normalize(d.statut) === card.key).length,
    })),
    [demandes]
  );

  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentDemandes = filteredDemandes.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.max(1, Math.ceil(filteredDemandes.length / itemsPerPage));

  const getStatutBadge = (rawStatut) => {
    const key = normalize(rawStatut);
    const colorMap = {
      nouvelle: 'primary',
      'en cours': 'warning',
      'en attente': 'danger',
      cloturee: 'success',
    };
    const labelMap = {
      nouvelle: 'Nouvelle',
      'en cours': 'En cours',
      'en attente': 'En attente',
      cloturee: 'Cloturee',
    };
    return <span className={`badge bg-${colorMap[key] || 'secondary'}`}>{labelMap[key] || rawStatut}</span>;
  };

  const getActionBadge = (rawAction) => {
    const key = normalize(rawAction);
    const colorMap = {
      devis: 'info',
      intervention: 'dark',
    };
    const labelMap = {
      devis: 'Devis',
      intervention: 'Intervention',
    };
    return <span className={`badge bg-${colorMap[key] || 'secondary'}`}>{labelMap[key] || rawAction || '-'}</span>;
  };

  const getDemandeAction = (demande) => demande.action || demande.Action_D || demande.Action || demande.typeAction || '';

  const handleOpenDetails = async (orderRow) => {
    const demandeId = resolveDemandeId(orderRow);
    if (!demandeId) {
      setSelectedOrder(orderRow);
      setShowDetailModal(true);
      return;
    }

    try {
      const res = await api.get(`/api/requery/demande/${demandeId}`, {
        params: { userId: Number(clientId || 0), role: currentUserRole },
      });
      const demande = res.data?.demande || {};

      const mergedOrder = {
        ...orderRow,
        ...demande,
        produit: orderRow.produit || demande.Titre || demande.Nom_D || '-',
        statut: orderRow.statut || demande.Statut || '',
        action: orderRow.action || demande.Action_D || demande.Action || '',
        description: orderRow.description || demande.CommentaireClient || demande.Commentaire_D || '',
        file: demande.PieceJointeUrl || orderRow.file || demande.PieceJointe || demande.PieceJointe_D || '',
      };

      setSelectedOrder(mergedOrder);
    } catch (err) {
      console.error('Erreur récupération détail demande :', err);
      setSelectedOrder(orderRow);
    } finally {
      setShowDetailModal(true);
    }
  };

  return (
    <div className="container-fluid py-4">
      <NewOrderModal
        show={showModal}
        handleClose={() => setShowModal(false)}
        clientId={clientId}
        entrepriseName={userEntreprise}
        onSuccess={() => setReloadKey((prev) => prev + 1)}
      />
      <DetailOrderModal show={showDetailModal} handleClose={() => setShowDetailModal(false)} order={selectedOrder} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="mb-0">Mes demandes</h2>
          <p className="text-muted">Suivi de vos demandes CRM</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <FolderPlus className="me-2" /> Nouvelle demande
        </button>
      </div>

      <div className="row mb-4">
        {CARD_MAPPING.map((card, i) => {
          const data = stats.find((s) => s.key === card.key);
          const value = data ? data.value : 0;
          return (
            <div key={i} className="col-md-3">
              <div className="card shadow-sm h-100">
                <div className="card-body d-flex align-items-center justify-content-between">
                  <div>
                    <h6 className="text-muted mb-1">{card.title}</h6>
                    <h3 className="mb-0">{value}</h3>
                  </div>
                  <div className={`fs-1 text-${card.color}`}>{card.icon}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="row mb-3">
        <div className="col-md-3">
          <select className="form-select" onChange={(e) => { setStatutFilter(e.target.value); setCurrentPage(1); }}>
            <option value="">Tous les statuts</option>
            <option value="nouvelle">Nouvelle</option>
            <option value="en cours">En cours</option>
            <option value="en attente">En attente</option>
            <option value="cloturee">Cloturee</option>
          </select>
        </div>
      </div>

      <div className="card shadow-sm rounded-3">
        <div className="table-responsive">
          <table className="table table-hover table-lg align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Demande</th>
                <th>Statut</th>
                <th>Date</th>
                <th>Actions</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {currentDemandes.length === 0 ? (
                <tr><td colSpan="5">Aucune demande</td></tr>
              ) : (
                currentDemandes.map((d) => (
                  <tr key={resolveDemandeId(d) || `${d.produit}-${d.date}`}>
                    <td>{d.produit}</td>
                    <td>{getStatutBadge(d.statut)}</td>
                    <td>{d.date}</td>
                    <td>{getActionBadge(getDemandeAction(d))}</td>
                    <td>
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => handleOpenDetails(d)}
                      >
                        <FileText /> Details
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
            <button
              className="btn btn-outline-secondary btn-sm me-2"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              Precedent
            </button>
            <button
              className="btn btn-outline-secondary btn-sm"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              Suivant
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Orders;
