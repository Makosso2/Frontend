import React, { useEffect, useState } from 'react';
import api from '../api/client';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/layout/logo.png';
import { BoxSeam, Check2Circle, Layers } from 'react-bootstrap-icons';

const Accueil = () => {
  const navigate = useNavigate();
  const [produits, setProduits] = useState([]);
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState('');
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState('');
  const [formData, setFormData] = useState({
    Nom_Pr: '',
    Prenom_Pr: '',
    Email: '',
    Entreprise: '',
    ProduitID: '',
    Commentaire_Pr: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const scrollToForm = () => {
    const node = document.getElementById('devis-form');
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToId = (id) => {
    const node = document.getElementById(id);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  useEffect(() => {
    const fetchServices = async () => {
      setServicesLoading(true);
      setServicesError('');
      try {
        const response = await api.get('/api/requery/service');
        setServices(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error('Erreur recuperation services :', err);
        setServicesError('Impossible de charger les services pour le moment.');
      } finally {
        setServicesLoading(false);
      }
    };

    const fetchProduits = async () => {
      setProductsLoading(true);
      setProductsError('');
      try {
        const response = await api.get('/api/produit');
        setProduits(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        console.error('Erreur recuperation produits :', err);
        setProductsError('Impossible de charger les produits pour le moment.');
      } finally {
        setProductsLoading(false);
      }
    };

    fetchServices();
    fetchProduits();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await api.post('/api/prospect', formData);
      setMessage('Demande envoyee avec succes.');
      setFormData({
        Nom_Pr: '',
        Prenom_Pr: '',
        Email: '',
        Entreprise: '',
        ProduitID: '',
        Commentaire_Pr: '',
      });
    } catch (error) {
      console.error(error);
      setMessage("Erreur lors de l'envoi, veuillez reessayer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing-page bg-light">
      <style>
        {`
          .landing-page .hero-wrap {
            min-height: 70vh;
            background: radial-gradient(circle at 20% 20%, rgba(255,255,255,0.18), transparent 40%),
                        linear-gradient(125deg, #0b63f3 0%, #0042a5 55%, #022c70 100%);
            color: white;
          }
          .landing-page .hero-card {
            background: rgba(255,255,255,0.12);
            border: 1px solid rgba(255,255,255,0.2);
            backdrop-filter: blur(4px);
            border-radius: 16px;
          }
          .landing-page .service-card,
          .landing-page .product-card {
            transition: transform .2s ease, box-shadow .2s ease;
            border-radius: 14px;
          }
          .landing-page .service-card:hover,
          .landing-page .product-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 14px 26px rgba(0,0,0,.08);
          }
          .landing-page .section-title {
            font-weight: 700;
            letter-spacing: .2px;
          }
          .landing-page .partner-chip {
            border: 1px solid #dbe7ff;
            border-radius: 999px;
            padding: .55rem 1.1rem;
            background: white;
            color: #2855b3;
            font-weight: 600;
          }
        `}
      </style>

      <nav className="navbar navbar-expand-lg bg-white shadow-sm py-3 sticky-top">
        <div className="container d-flex justify-content-between align-items-center gap-3">
          <img src={Logo} alt="Logo" style={{ height: '66px' }} />
          <div className="d-none d-md-flex align-items-center gap-3">
            <button type="button" className="btn btn-link text-decoration-none" onClick={() => scrollToId('a-propos')}>
              A propos
            </button>
            <button type="button" className="btn btn-link text-decoration-none" onClick={() => scrollToId('services')}>
              Services
            </button>
            <button type="button" className="btn btn-link text-decoration-none" onClick={() => scrollToId('produits')}>
              Produits
            </button>
            <button type="button" className="btn btn-link text-decoration-none" onClick={() => scrollToId('devis-form')}>
              Contact
            </button>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/login')}>Connexion</button>
        </div>
      </nav>

      <section className="hero-wrap d-flex align-items-center">
        <div className="container py-5">
          <div className="row g-4 align-items-center">
            <div className="col-lg-8">
              <h1 className="display-4 fw-bold mb-3">Des solutions technologiques qui accélerent votre croissance</h1>
              <p className="lead mb-4 text-white-50">
                MTI Congo accompagne les entreprises sur les réseaux, la sécurite, le cloud et les infrastructures critiques.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <button className="btn btn-light text-primary fw-semibold" onClick={scrollToForm}>Demander un devis</button>
                <button className="btn btn-outline-light" onClick={() => navigate('/login')}>Acceder a la plateforme</button>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="hero-card p-4">
                <h6 className="fw-bold mb-3">Pourquoi nous choisir</h6>
                <div className="d-flex flex-column gap-2 small">
                  <span><Check2Circle className="me-2" /> Expertise metier et terrain</span>
                  <span><Check2Circle className="me-2" /> Equipes reactives et qualifiees</span>
                  <span><Check2Circle className="me-2" /> Suivi transparent des demandes</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="a-propos" className="py-5 bg-white border-top border-bottom">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <h2 className="section-title mb-3">A propos de MTI Congo</h2>
              <p className="text-muted mb-2">
                Nous aidons les organisations a moderniser leurs infrastructures IT avec une approche orientee resultat.
              </p>
              <p className="text-muted mb-0">
                Notre equipe combine expertise technique, suivi rigoureux et accompagnement sur mesure.
              </p>
            </div>
            <div className="col-lg-5">
              <div className="card border-0 shadow-sm p-4">
                <h6 className="fw-bold mb-2">Notre engagement</h6>
                <ul className="mb-0 text-muted small">
                  <li>Qualite de service mesurable</li>
                  <li>Transparence sur les interventions</li>
                  <li>Disponibilite et proximite client</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="py-5">
        <div className="container">
          <div className="text-center mb-4">
            <h2 className="section-title">Nos Services</h2>
            <p className="text-muted mb-0">Une expertise complete pour votre transformation digitale.</p>
          </div>

          {servicesLoading && <div className="alert alert-light border">Chargement des services...</div>}
          {!servicesLoading && servicesError && <div className="alert alert-warning">{servicesError}</div>}

          {!servicesLoading && !servicesError && (
            <div className="row g-4">
              {services.length === 0 ? (
                <div className="col-12">
                  <div className="alert alert-secondary mb-0">Aucun service disponible pour le moment.</div>
                </div>
              ) : (
                services.map((s) => (
                  <div key={s.ServiceID} className="col-sm-6 col-lg-4">
                    <div className="card service-card h-100 border-0 shadow-sm text-center p-4">
                      <div className="text-primary mb-3"><Layers size={28} /></div>
                      <h5>{s.Nom_S}</h5>
                      <p className="text-muted mb-1">Service actif dans votre catalogue backend.</p>
                      {s.ResponsableNom && <small className="text-muted">Responsable: {s.ResponsableNom}</small>}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      <section id="produits" className="py-5 bg-white border-top border-bottom">
        <div className="container">
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <div>
              <h2 className="section-title mb-1">Nos Produits</h2>
              <p className="text-muted mb-0">Catalogue disponible pour vos besoins techniques.</p>
            </div>
            <button className="btn btn-outline-primary btn-sm" onClick={scrollToForm}>Selectionner un produit</button>
          </div>

          {productsLoading && <div className="alert alert-light border">Chargement des produits...</div>}
          {!productsLoading && productsError && <div className="alert alert-warning">{productsError}</div>}

          {!productsLoading && !productsError && (
            <div className="row g-3">
              {produits.length === 0 ? (
                <div className="col-12">
                  <div className="alert alert-secondary mb-0">Aucun produit disponible pour le moment.</div>
                </div>
              ) : (
                produits.slice(0, 12).map((p) => (
                  <div key={p.ProduitID} className="col-sm-6 col-xl-3">
                    <div className="card product-card h-100 border-0 shadow-sm">
                      <div className="card-body">
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <BoxSeam className="text-primary" />
                          {p.Nom_S && <span className="badge text-bg-primary-subtle text-primary">{p.Nom_S}</span>}
                        </div>
                        <h6 className="fw-semibold mb-2">{p.Nom_P}</h6>
                        <p className="text-muted small mb-0">{p.Description_P || 'Solution adaptee a vos besoins professionnels.'}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      <section className="py-5">
        <div className="container text-center">
          <h4 className="section-title mb-4">Nos Partenaires</h4>
          <div className="d-flex flex-wrap justify-content-center gap-2">
            {['MTN', 'Airtel', 'Orange', 'Visa', 'Mastercard'].map((name) => (
              <span key={name} className="partner-chip">{name}</span>
            ))}
          </div>
        </div>
      </section>

      <section id="devis-form" className="py-5 bg-light">
        <div className="container">
          <div className="row align-items-start g-5">
            <div className="col-lg-5">
              <h3 className="fw-bold mb-3">Demande de devis</h3>
              <p className="text-muted mb-3">
                Décrivez votre besoin et nous vous proposerons la solution la plus adaptee.
              </p>
              <ul className="list-unstyled text-muted small mb-0">
                <li className="mb-2"><Check2Circle className="me-2 text-success" /> Réponse rapide</li>
                <li className="mb-2"><Check2Circle className="me-2 text-success" /> Accompagnement personnalise</li>
                <li><Check2Circle className="me-2 text-success" /> Suivi complet de votre demande</li>
              </ul>
            </div>

            <div className="col-lg-7">
              <div className="bg-white p-4 shadow-sm rounded-4 border">
                <h6 className="fw-bold mb-3">Formulaire</h6>

                {message && <div className="alert alert-info">{message}</div>}

                <form onSubmit={handleSubmit}>
                  <div className="row g-2">
                    <div className="col-md-6">
                      <input name="Nom_Pr" value={formData.Nom_Pr} onChange={handleChange} className="form-control" placeholder="Nom" required />
                    </div>
                    <div className="col-md-6">
                      <input name="Prenom_Pr" value={formData.Prenom_Pr} onChange={handleChange} className="form-control" placeholder="Prenom" required />
                    </div>
                  </div>

                  <div className="row g-2 mt-1">
                    <div className="col-md-6">
                      <input type="email" name="Email" value={formData.Email} onChange={handleChange} className="form-control" placeholder="Email" required />
                    </div>
                    <div className="col-md-6">
                      <input name="Entreprise" value={formData.Entreprise} onChange={handleChange} className="form-control" placeholder="Entreprise" required />
                    </div>
                  </div>

                  <select name="ProduitID" value={formData.ProduitID} onChange={handleChange} className="form-select mt-2" required>
                    <option value="">Selectionnez un produit</option>
                    {produits.map((p) => (
                      <option key={p.ProduitID} value={p.ProduitID}>{p.Nom_P}</option>
                    ))}
                  </select>

                  <textarea
                    name="Commentaire_Pr"
                    value={formData.Commentaire_Pr}
                    onChange={handleChange}
                    className="form-control mt-2"
                    rows="4"
                    placeholder="Decrivez votre besoin"
                  />

                  <button type="submit" className="btn btn-primary w-100 mt-3" disabled={loading}>
                    {loading ? 'Envoi...' : 'Envoyer la demande'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-dark text-light py-4">
        <div className="container">
          <div className="row g-4">
            <div className="col-md-4">
              <h6 className="fw-bold">MTI Congo</h6>
              <small>Pointe-noire, Congo<br />contact@mticongo.com</small>
            </div>
            <div className="col-md-4">
              <h6 className="fw-bold">Nos Services</h6>
              <small>Reseaux<br />Securite<br />Cloud<br />Telecom</small>
            </div>
            <div className="col-md-4">
              <h6 className="fw-bold">Contact</h6>
              <small>+242 XXX XXX XXX<br />support@mticongo.com</small>
            </div>
          </div>
          <hr className="border-secondary my-3" />
          <div className="text-center small">© {new Date().getFullYear()} MTI Congo - Tous droits reserves</div>
        </div>
      </footer>
    </div>
  );
};

export default Accueil;
