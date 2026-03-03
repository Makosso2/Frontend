import React, { useEffect, useState } from 'react';
import api from '../../api/client';

const RecentDemands = ({ entreprise }) => {
  const [demandes, setDemandes] = useState([]);

  useEffect(() => {
    const loadDemandes = async () => {
      try {
        const res = await api.get('/api/requery/demandes-par-entreprise', {
          params: { entreprise },
        });
        setDemandes(res.data || []);
      } catch (err) {
        console.error(err);
      }
    };

    loadDemandes();
  }, [entreprise]);

  // Mapping du statut aux couleurs Bootstrap
  const getBadgeColor = (status) => {
    const mapStatus = {
      'Nouvelle': 'primary',
      'En cours': 'warning',
      'En attente': 'danger',
      'Cloturée': 'success'
    };
    return mapStatus[status] || 'secondary';
  };

  return (
    <div className="card h-100 shadow-sm border-0">
      <div className="card-header bg-transparent">
        <h5 className="mb-0">Demandes récentes - {entreprise}</h5>
      </div>

      <div className="table-responsive">
        <table className="table table-hover mb-0 align-middle">
          <thead className="table-light">
            <tr>
              <th>Nom Demande</th>
              <th>Client</th>
              <th>Priorité</th>
              <th>Statut</th>
              <th>Date Début</th>
              <th>Date Fin</th>
            </tr>
          </thead>
          <tbody>
            {demandes.map((d) => (
              <tr key={d.Nom_D + d.DateDebut_D}>
                <td className="fw-semibold">{d.Nom_D}</td>
                <td>{d.NomClient}</td>
                <td>{d.Priorite}</td>
                <td>
                  <span className={`badge bg-${getBadgeColor(d.Statut)}`}>
                    {d.Statut}
                  </span>
                </td>
                <td>{new Date(d.DateDebut_D).toLocaleDateString()}</td>
                <td>{d.DateFin_D ? new Date(d.DateFin_D).toLocaleDateString() : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card-footer bg-transparent text-center">
        <button className="btn btn-link text-decoration-none">
          Voir toutes les demandes →
        </button>
      </div>
    </div>
  );
};

export default RecentDemands;
