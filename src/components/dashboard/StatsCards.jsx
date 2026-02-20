import React, { useEffect, useState } from 'react';
import axios from "axios";
import {
  Database,
  Trash,
  PencilSquare,
  CheckCircle,
  Clock,
  ExclamationTriangle,
  Folder2Open
} from 'react-bootstrap-icons';

const StatsCards = () => {
  const [stats, setStats] = useState([]);
  const [authContext] = useState(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return { userId: 0, role: '' };
    try {
      const user = JSON.parse(raw);
      return {
        userId: Number(user?.UtilisateurID || user?.id || 0),
        role: user?.role || '',
      };
    } catch {
      return { userId: 0, role: '' };
    }
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await axios.get("/api/requery/demandes/statut", {
          params: { userId: authContext.userId, role: authContext.role },
        });
        // On prend uniquement la partie 'repartition'
        const repartition = response.data.repartition || [];
        setStats(repartition);
      } catch (err) {
        console.error("Erreur récupération stats :", err);
      }
    };
    fetchStats();
  }, [authContext.role, authContext.userId]);

  // Mapping pour associer titre, couleurs et icônes aux statuts
  const cardMapping = [
    { title: 'Nouvelles', statut: 'Nouvelle', icon: <Folder2Open />, color: 'primary', bg: 'bg-primary-subtle' },
    { title: 'En cours', statut: 'En cours', icon: <PencilSquare />, color: 'warning', bg: 'bg-warning-subtle' },
    { title: 'En attente', statut: 'En attente', icon: <ExclamationTriangle />, color: 'secondary', bg: 'bg-danger-subtle' },
    { title: 'Clôturées', statut: 'Cloturée', icon: <CheckCircle />, color: 'success', bg: 'bg-success-subtle' }
  ];

  // Calcul total opérations
  const total = stats.reduce((acc, s) => acc + (s.NombreDemandes || 0), 0);

  return (
    <div className="row g-4">
      {/* Card Total */}
      <div className="col-md-6">
        <div className="card border-0 shadow-sm h-100">
          <div className="card-body d-flex align-items-center gap-3">
            <div
              className="d-flex align-items-center justify-content-center rounded bg-primary-subtle"
              style={{ width: 48, height: 48 }}
            >
              <Database className="text-primary" size={22} />
            </div>
            <div>
              <h4 className="fw-bold mb-1">{total}</h4>
              <div className="fw-semibold text-uppercase small">Total des opérations</div>
            </div>
          </div>
        </div>
      </div>

      {/* Cards par statut */}
      {cardMapping.map((card, index) => {
        const data = stats.find(s => s.Statut === card.statut);
        const value = data ? data.NombreDemandes : 0;

        return (
          <div key={index} className="col-md-6">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body d-flex align-items-center gap-3">
                <div
                  className={`d-flex align-items-center justify-content-center rounded ${card.bg}`}
                  style={{ width: 48, height: 48 }}
                >
                  {card.icon}
                </div>
                <div>
                  <h4 className="fw-bold mb-1">{value}</h4>
                  <div className="fw-semibold text-uppercase small">{card.title}</div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default StatsCards;
