import React from 'react';
import {
  LifePreserver,
  HouseDoor,
  ClipboardCheck,
  People,
  Bell,
  ShieldCheck,
  Envelope,
  Telephone,
} from 'react-bootstrap-icons';

const Support = () => {
  const user = (() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  })();

  const role = user?.Roles || user?.role || 'Utilisateur';

  const roleGuides = {
    Client: [
      'Creer une nouvelle demande depuis la page "Mes demandes".',
      'Suivre le statut de chaque demande (Nouvelle, En cours, En attente, Cloturee).',
      'Consulter les details et les mises a jour en temps reel.',
    ],
    Agent: [
      'Consulter les demandes assignees depuis "Demande".',
      'Mettre a jour le statut, la priorite et le suivi interne.',
      'Collaborer avec les membres d\'equipe et notifier les parties concernees.',
    ],
    Responsable: [
      'Assigner les demandes aux agents pertinents.',
      'Controler la priorite et les delais de resolution.',
      'Superviser les performances et la charge de l\'equipe.',
    ],
    Administrateur: [
      'Gerer les utilisateurs, roles et droits d\'acces.',
      'Administrer le catalogue services/produits.',
      'Superviser l\'ensemble des operations et la qualite des donnees.',
    ],
  };

  const currentGuide = roleGuides[role] || [
    'Acceder a votre espace selon vos droits.',
    'Consulter les informations disponibles sur vos pages autorisees.',
    'Contacter le support en cas de blocage.',
  ];

  return (
    <div className="container-fluid py-4">
      <div className="mb-4">
        <h2 className="mb-1 d-flex align-items-center gap-2">
          <LifePreserver /> Centre de Support
        </h2>
        <p className="text-muted mb-0">
          Guide d\'utilisation de l\'application CRM pour bien demarrer et resoudre rapidement les problemes courants.
        </p>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center gap-2 mb-2">
                <HouseDoor className="text-primary" />
                <h6 className="mb-0">Vue generale</h6>
              </div>
              <p className="text-muted small mb-0">
                L\'application centralise les demandes client, leur suivi operationnel et la collaboration entre equipes.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center gap-2 mb-2">
                <ClipboardCheck className="text-success" />
                <h6 className="mb-0">Demandes</h6>
              </div>
              <p className="text-muted small mb-0">
                Chaque demande passe par un cycle: creation, assignation, traitement, resolution et cloture.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center gap-2 mb-2">
                <People className="text-warning" />
                <h6 className="mb-0">Collaboration</h6>
              </div>
              <p className="text-muted small mb-0">
                Les responsables et membres d\'equipe peuvent intervenir conjointement sur une meme demande.
              </p>
            </div>
          </div>
        </div>

        <div className="col-md-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex align-items-center gap-2 mb-2">
                <Bell className="text-danger" />
                <h6 className="mb-0">Notifications</h6>
              </div>
              <p className="text-muted small mb-0">
                Les utilisateurs concernes recoivent des notifications lors des changements importants.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 pb-0">
              <h5 className="mb-0">Votre parcours ({role})</h5>
            </div>
            <div className="card-body">
              <ol className="mb-0">
                {currentGuide.map((step, index) => (
                  <li key={index} className="mb-2">{step}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 pb-0">
              <h5 className="mb-0">Bonnes pratiques</h5>
            </div>
            <div className="card-body">
              <ul className="mb-0">
                <li className="mb-2">Verifier la priorite avant chaque assignation.</li>
                <li className="mb-2">Mettre a jour le statut a chaque etape reelle.</li>
                <li className="mb-2">Renseigner une description interne claire en cloture.</li>
                <li className="mb-2">Eviter les doublons en recherchant les demandes existantes.</li>
                <li className="mb-0">Consulter les notifications pour ne rater aucun changement.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mt-4">
        <div className="card-header bg-white border-0">
          <h5 className="mb-0 d-flex align-items-center gap-2">
            <ShieldCheck className="text-primary" /> FAQ rapide
          </h5>
        </div>
        <div className="card-body">
          <div className="mb-3">
            <div className="fw-semibold">Pourquoi je ne vois pas certaines pages ?</div>
            <div className="text-muted small">L\'acces depend de votre role (Client, Agent, Responsable, Administrateur).</div>
          </div>
          <div className="mb-3">
            <div className="fw-semibold">Quand une demande peut-elle etre cloturee ?</div>
            <div className="text-muted small">Quand la resolution est terminee et qu\'une description interne est renseignee.</div>
          </div>
          <div>
            <div className="fw-semibold">Qui recoit les notifications ?</div>
            <div className="text-muted small">Le responsable et les membres d\'equipe selectionnes lors des mises a jour.</div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mt-4">
        <div className="card-body d-flex flex-column flex-md-row justify-content-between gap-3 align-items-md-center">
          <div>
            <h6 className="mb-1">Besoin d\'aide supplementaire ?</h6>
            <p className="text-muted small mb-0">Contactez l\'equipe support technique.</p>
          </div>
          <div className="d-flex flex-column flex-sm-row gap-3">
            <a className="btn btn-outline-primary" href="mailto:support@crm.local">
              <Envelope className="me-2" /> support@crm.local
            </a>
            <a className="btn btn-outline-secondary" href="tel:+243000000000">
              <Telephone className="me-2" /> +243 000 000 000
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Support;
