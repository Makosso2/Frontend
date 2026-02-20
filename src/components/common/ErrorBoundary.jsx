import React, { Component } from 'react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null, 
      errorInfo: null 
    };
  }

  static getDerivedStateFromError(error) {
    // Mettez à jour l'état pour que le prochain rendu affiche l'UI de secours
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Vous pouvez également enregistrer l'erreur dans un service de rapport d'erreurs
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });
  };

  render() {
    if (this.state.hasError) {
      // Vous pouvez afficher n'importe quelle UI de secours
      return (
        <div className="error-boundary min-vh-100 d-flex align-items-center justify-content-center">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-6 col-md-8">
                <div className="dashboard-card text-center p-5">
                  <div className="mb-4">
                    <div className="error-icon d-inline-flex align-items-center justify-content-center bg-danger-subtle rounded-circle mb-4" 
                         style={{ width: '80px', height: '80px' }}>
                    </div>
                    <h2 className="h3 mb-3">Oups ! Quelque chose s'est mal passé</h2>
                    <p className="text-muted mb-4">
                      Une erreur s'est produite dans l'application. Notre équipe a été notifiée.
                    </p>
                    
                    {process.env.NODE_ENV === 'development' && this.state.error && (
                      <div className="error-details text-start mb-4">
                        <details className="bg-light p-3 rounded">
                          <summary className="fw-semibold mb-2">Détails de l'erreur (développement)</summary>
                          <pre className="mb-2 text-danger small">{this.state.error.toString()}</pre>
                          <pre className="small text-muted mb-0">{this.state.errorInfo?.componentStack}</pre>
                        </details>
                      </div>
                    )}

                    <div className="d-flex flex-column flex-sm-row gap-3 justify-content-center">
                      <button 
                        className="btn btn-primary"
                        onClick={this.handleReset}
                      >
                        Réessayer
                      </button>
                      <button 
                        className="btn btn-outline-secondary"
                        onClick={() => window.location.reload()}
                      >
                        Recharger la page
                      </button>
                      <button 
                        className="btn btn-link text-decoration-none"
                        onClick={() => window.location.href = '/'}
                      >
                        Retour à l'accueil
                      </button>
                    </div>

                    <div className="mt-5 pt-4 border-top">
                      <p className="text-muted small mb-2">
                        Si le problème persiste, contactez notre support technique.
                      </p>
                      <div className="d-flex justify-content-center gap-3">
                        <a href="mailto:support@dashboard.com" className="text-decoration-none small">
                          support@dashboard.com
                        </a>
                        <span className="text-muted">•</span>
                        <a href="tel:+33123456789" className="text-decoration-none small">
                          +33 1 23 45 67 89
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;