import React, { useState, useEffect, useRef } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import api from "../../api/client";
import { addNotifications } from "../../utils/notifications";
import { showNotification } from "../common/NotificationToast";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "doc", "docx", "xls", "xlsx"]);

const validateFiles = (files) => {
  const list = Array.isArray(files) ? files : [];
  for (const file of list) {
    const size = Number(file?.size || 0);
    if (size > MAX_FILE_SIZE) {
      return { ok: false, message: "Fichier trop volumineux (max 10MB)." };
    }
    const name = (file?.name || "").toLowerCase();
    const ext = name.includes(".") ? name.split(".").pop() : "";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return { ok: false, message: "Type de fichier non autorise." };
    }
  }
  return { ok: true };
};

const normalizeText = (value) =>
  (value || "")
    .toString()
    .trim()
    .toLowerCase();

const resolveCreatedDemandeId = async ({
  createRes,
  clientId,
  produitId,
  titre,
  action,
  description,
  role,
}) => {
  const fromResponse = Number(
    createRes?.data?.DemandeID ||
      createRes?.data?.demandeId ||
      createRes?.data?.demandeID ||
      createRes?.data?.demande?.DemandeID ||
      createRes?.data?.demande?.demandeId ||
      createRes?.data?.result?.DemandeID ||
      createRes?.data?.result?.demandeId ||
      createRes?.data?.data?.DemandeID ||
      createRes?.data?.data?.demandeId ||
      createRes?.data?.insertId ||
      createRes?.data?.insertedId ||
      createRes?.data?.id ||
      createRes?.data?.ID ||
      0
  );
  if (fromResponse) return fromResponse;

  try {
    const listRes = await api.get("/api/demande", {
      params: { userId: clientId, role },
    });
    const list = Array.isArray(listRes.data) ? listRes.data : [];
    const titleKey = normalizeText(titre);
    const actionKey = normalizeText(action);
    const descriptionKey = normalizeText(description);

    const strictMatches = list.filter((item) => {
      const itemClientId = Number(item?.Client || item?.ClientID || item?.UtilisateurID || 0);
      const itemProduitId = Number(item?.ProduitID || item?.produitId || 0);
      const itemTitle = normalizeText(item?.Nom_D || item?.Titre || item?.titre);
      const itemAction = normalizeText(item?.Action_D || item?.Action || item?.typeAction);
      const itemDescription = normalizeText(
        item?.Commentaire_D || item?.CommentaireClient || item?.description || item?.commentaire
      );
      return (
        itemClientId === Number(clientId) &&
        itemProduitId === Number(produitId) &&
        itemTitle === titleKey &&
        itemAction === actionKey &&
        itemDescription === descriptionKey
      );
    });

    const relaxedMatches = list.filter((item) => {
      const itemClientId = Number(item?.Client || item?.ClientID || item?.UtilisateurID || 0);
      const itemProduitId = Number(item?.ProduitID || item?.produitId || 0);
      const itemTitle = normalizeText(item?.Nom_D || item?.Titre || item?.titre);
      return (
        itemClientId === Number(clientId) &&
        itemProduitId === Number(produitId) &&
        itemTitle === titleKey
      );
    });

    const candidates = strictMatches.length ? strictMatches : relaxedMatches;
    const latest = [...candidates].sort(
      (a, b) => Number(b?.DemandeID || b?.demandeId || b?.id || 0) - Number(a?.DemandeID || a?.demandeId || a?.id || 0)
    )[0];

    return Number(latest?.DemandeID || latest?.demandeId || latest?.id || 0);
  } catch {
    return 0;
  }
};

const uploadFilesSequentially = async ({ demandeId, files, userId, role }) => {
  const list = Array.isArray(files) ? files : [];
  for (const file of list) {
    const payload = new FormData();
    payload.append("pieceJointe", file);
    await api.put(`/api/demande/${demandeId}`, payload, {
      params: { userId, role },
    });
  }
};

const NewOrderModal = ({ show, handleClose, clientId, entrepriseName, onSuccess }) => {
  const [formData, setFormData] = useState({
    titre: "",
    produit: "",
    action: "",
    description: "",
    pieceJointes: [],
  });

  const [produits, setProduits] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const fetchProduits = async () => {
      try {
        const res = await api.get("/api/produit");
        setProduits(res.data);
      } catch (err) {
        console.error("Erreur rÃ©cupÃ©ration produits :", err);
      }
    };
    fetchProduits();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    setFormData((prev) => ({ ...prev, pieceJointes: files }));
  };

  const notifyConcernedUsers = async ({ produitId, titre, demandeId }) => {
    const concernes = new Set();

    const produitRes = await api.get(`/api/produit/${produitId}`).catch(() => null);
    const serviceId = Number(produitRes?.data?.ServiceID || 0);

    if (serviceId) {
      const teamRes = await api.get(`/api/services/${serviceId}/equipe`).catch(() => ({ data: [] }));
      (teamRes.data || []).forEach((member) => {
        const uid = Number(member?.UtilisateurID || 0);
        if (uid) concernes.add(uid);
      });
    }

    if (!concernes.size) {
      const responsablesRes = await api.get("/api/requery/responsables").catch(() => ({ data: [] }));
      (responsablesRes.data || []).forEach((resp) => {
        const uid = Number(resp?.UtilisateurID || 0);
        if (uid) concernes.add(uid);
      });
    }

    if (!concernes.size) return;

    const produitNom =
      produits.find((p) => Number(p.ProduitID) === Number(produitId))?.Nom_P || "Produit";
    const safeEntrepriseName = (entrepriseName || "").toString().trim() || "Entreprise inconnue";
    await addNotifications(
      [...concernes].map((userId) => ({
        userId,
        message: `Nouvelle demande - ${safeEntrepriseName} | ${produitNom}: "${titre}".`,
        meta: {
          title: `Nouvelle demande - ${safeEntrepriseName}`,
          type: "info",
          demandeId: demandeId || null,
        },
      }))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedClientId = Number(clientId);
    const parsedProduitId = parseInt(formData.produit, 10);

    if (!parsedClientId) {
      showNotification("Impossible d'identifier le client connectÃ©.", "danger");
      return;
    }

    if (!parsedProduitId) {
      showNotification("Veuillez choisir un produit valide.", "warning");
      return;
    }
    const filesValidation = validateFiles(formData.pieceJointes);
    if (!filesValidation.ok) {
      showNotification(filesValidation.message, "warning");
      return;
    }

    try {
      setIsSubmitting(true);
      const userRaw = localStorage.getItem("user");
      let role = "";
      try {
        role = JSON.parse(userRaw || "{}")?.role || "";
      } catch {
        role = "";
      }

      const payload = new FormData();
      payload.append("Nom_D", formData.titre);
      payload.append("ProduitID", parsedProduitId);
      payload.append("Action_D", formData.action);
      payload.append("Commentaire_D", formData.description);
      payload.append("Client", parsedClientId);
      if (formData.pieceJointes[0]) {
        payload.append("pieceJointe", formData.pieceJointes[0]);
      }

      const createRes = await api.post("/api/demande", payload, {
        params: { userId: parsedClientId, role },
      });

      const demandeId = await resolveCreatedDemandeId({
        createRes,
        clientId: parsedClientId,
        produitId: parsedProduitId,
        titre: formData.titre,
        action: formData.action,
        description: formData.description,
        role,
      });

      if (!demandeId) {
        showNotification("Demande creee mais identifiant introuvable pour l'upload.", "warning");
        setIsSubmitting(false);
        return;
      }

      if (formData.pieceJointes.length > 1) {
        try {
          await uploadFilesSequentially({
            demandeId,
            files: formData.pieceJointes.slice(1),
            userId: parsedClientId,
            role,
          });
        } catch (uploadErr) {
          console.error("Erreur upload pieces jointes supplementaires :", uploadErr);
          showNotification(
            uploadErr?.response?.data?.error ||
            uploadErr?.response?.data?.message ||
            "Demande creee, mais certaines pieces jointes n'ont pas ete envoyees.",
            "warning"
          );
        }
      }

      try {
        await notifyConcernedUsers({
          produitId: parsedProduitId,
          titre: formData.titre,
          demandeId,
        });
      } catch (notifErr) {
        console.error("Erreur envoi notification nouvelle demande :", notifErr);
      }

      showNotification("Demande envoyÃ©e avec succÃ¨s", "success");
      onSuccess?.();
      handleClose();

      setFormData({
        titre: "",
        produit: "",
        action: "",
        description: "",
        pieceJointes: [],
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Erreur complÃ¨te :", err.response?.data || err);
      showNotification(err.response?.data?.error || "Erreur lors de l'envoi", "danger");
    } finally {
      setIsSubmitting(false);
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
            <Form.Label>PiÃ¨ces jointes (optionnel)</Form.Label>
            <Form.Control type="file" multiple ref={fileInputRef} onChange={handleFileChange} />
            {formData.pieceJointes.length > 0 && (
              <div className="small text-muted mt-2">
                {formData.pieceJointes.length} fichier(s) selectionne(s):
                {' '}
                {formData.pieceJointes.map((f) => f.name).join(", ")}
              </div>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose}>
            Annuler
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Envoi..." : "Envoyer la demande"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default NewOrderModal;


