import React, { useEffect, useState } from 'react';
import api from '../api/client';
import StatsCards from '../components/dashboard/StatsCards';
import ActivityChart from '../components/dashboard/ActivityChart';
import RequestDurationStats from '../components/dashboard/RequestDurationStats';

const Dashboard = () => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchClients = async () => {
      try {
        setLoading(true);
        const res = await api.get('/api/requery/clients/demandes');
        setClients(res.data || []);
      } catch (err) {
        console.error('Erreur recuperation clients/demandes :', err);
      } finally {
        setLoading(false);
      }
    };

    fetchClients();
  }, []);

  return (
    <div className="container-fluid py-4">
      <div className="row mb-4">
        <div className="col">
          <h1 className="h2 mb-0">Tableau de Bord</h1>
          <p className="text-muted mb-0">Bienvenue sur votre dashboard</p>
        </div>
      </div>

      <StatsCards />

      <div className="row mt-4 mb-4">
        <div className="col-12">
          <ActivityChart />
        </div>
      </div>

      <div className="row mb-4">
        <div className="col-12">
          <RequestDurationStats />
        </div>
      </div>

      <div className="card shadow-sm border-0">
        <div className="card-header bg-white fw-semibold">Clients et nombre de demandes</div>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Client</th>
                <th>Entreprise</th>
                <th className="text-end">Nombre de demandes</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="3" className="text-center text-muted py-3">Chargement...</td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan="3" className="text-center text-muted py-3">Aucun client trouve</td>
                </tr>
              ) : (
                clients.map((client) => (
                  <tr key={client.UtilisateurID}>
                    <td>{`${client.Prenom_U || ''} ${client.Nom_U || ''}`.trim() || 'Client'}</td>
                    <td>{client.Entreprise_U || '-'}</td>
                    <td className="text-end fw-semibold">{client.NombreDemandes || 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
