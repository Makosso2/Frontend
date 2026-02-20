import React, { useState, useEffect, useRef } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import axios from "axios";

const NewOrderModal = ({ show, handleClose, clientId, onSuccess }) => {
  const [formData, setFormData] = useState({
    titre: "",
    produit: "",
    action: "",
    description: "",
    pieceJointe: null,
  });

  const [produits, setProduits] = useState([]);
  const fileInputRef = useRef(null);

  // Récupération des produits pour la liste déroulante
  useEffect(() => {
    const fetchProduits = async () => {
      try {
        const res = await axios.get("/api/produit");
        setProduits(res.data);
      } catch (err) {
        console.error("Erreur récupération produits :", err);
      }
    };
    fetchProduits();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFormData((prev) => ({ ...prev, pieceJointe: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedClientId = Number(clientId);

    if (!parsedClientId) {
      alert("Impossible d'identifier le client connecté.");
      return;
    }

    try {
      if (formData.pieceJointe) {
        const payload = new FormData();
        payload.append("Nom_D", formData.titre);
        payload.append("ProduitID", parseInt(formData.produit, 10));
        payload.append("Action_D", formData.action);
        payload.append("Commentaire_D", formData.description);
        payload.append("Client", parsedClientId);
        payload.append("pieceJointe", formData.pieceJointe);

        await axios.post("/api/demande", payload);
      } else {
        await axios.post("/api/demande", {
          Nom_D: formData.titre,
          ProduitID: parseInt(formData.produit, 10),
          Action_D: formData.action,
          Commentaire_D: formData.description,
          Client: parsedClientId,
        });
      }

      alert("Demande envoyée avec succès");
      onSuccess?.();
      handleClose();

      setFormData({
        titre: "",
        produit: "",
        action: "",
        description: "",
        pieceJointe: null,
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Erreur complète :", err.response?.data || err);
      alert(err.response?.data?.error || "Erreur lors de l'envoi");
    }
  };

  return (
    <Modal show={show} onHide={handleClose} centered dialogClassName="new-order-modal-dialog">
      <Modal.Header closeButton>
        <Modal.Title>Nouvelle demande</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Titre</Form.Label>
            <Form.Control
              type="text"
              name="titre"
              value={formData.titre}
              onChange={handleChange}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Produit</Form.Label>
            <Form.Select
              name="produit"
              value={formData.produit}
              onChange={handleChange}
              required
            >
              <option value="">Choisir un produit</option>
              {produits.map((p) => (
                <option key={p.ProduitID} value={p.ProduitID}>
                  {p.Nom_P}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Action</Form.Label>
            <Form.Select
              name="action"
              value={formData.action}
              onChange={handleChange}
              required
            >
              <option value="">Choisir</option>
              <option value="Devis">Devis</option>
              <option value="Intervention">Intervention</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Pièce jointe (optionnel)</Form.Label>
            <Form.Control type="file" ref={fileInputRef} onChange={handleFileChange} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose}>
            Annuler
          </Button>
          <Button variant="primary" type="submit">
            Envoyer la demande
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default NewOrderModal;
