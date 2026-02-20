import React from 'react';
import { Modal, Button, Badge } from 'react-bootstrap';
import { Paperclip, Calendar3, InfoCircle } from 'react-bootstrap-icons';

const DetailOrderModal = ({ show, handleClose, order }) => {
  if (!order) return null;

  const actionValue = order.Action_D || order.action || order.Action || order.typeAction || '';

  const getBadge = (statut) => {
    switch (statut) {
      case 'Cloturee':
      case 'Cloturée':
        return <Badge bg="success">Cloturee</Badge>;
      case 'En cours':
        return <Badge bg="warning" text="dark">En cours</Badge>;
      case 'En attente':
        return <Badge bg="danger">En attente</Badge>;
      default:
        return <Badge bg="primary">Nouvelle</Badge>;
    }
  };

  return (
    <Modal show={show} onHide={handleClose} centered backdrop="static" style={{ zIndex: 2000 }}>
      <Modal.Header closeButton>
        <Modal.Title>
          <InfoCircle className="me-2" />
          Details de la demande
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <div className="mb-3">
          <strong>Titre :</strong>
          <div className="mt-1">{order.produit}</div>
        </div>

        <div className="mb-3">
          <strong>Statut :</strong>
          <div className="mt-1">{getBadge(order.statut)}</div>
        </div>

        <div className="mb-3">
          <strong>Date :</strong>
          <div className="mt-1">
            <Calendar3 className="me-2" />
            {order.date}
          </div>
        </div>

        <div className="mb-3">
          <strong>Action :</strong>
          <div className="mt-1">{actionValue || 'Non definie'}</div>
        </div>

        <div className="mb-3">
          <strong>Description :</strong>
          <div className="mt-2 p-2 border rounded bg-light">
            {order.description || 'Aucune description fournie.'}
          </div>
        </div>

        <div className="mb-3">
          <strong>Piece jointe :</strong>
          <div className="mt-2">
            {order.file ? (
              <a href={order.file} target="_blank" rel="noreferrer" className="btn btn-outline-primary btn-sm">
                <Paperclip className="me-1" />
                Telecharger la piece jointe
              </a>
            ) : (
              <span className="text-muted">Aucune piece jointe</span>
            )}
          </div>
        </div>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={handleClose}>
          Fermer
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default DetailOrderModal;
