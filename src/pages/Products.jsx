import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { Modal, Button, Form } from "react-bootstrap";
import { Plus, Pencil, Trash, BoxSeam, Layers, People } from "react-bootstrap-icons";
import { showNotification } from "../components/common/NotificationToast";

const EMPLOYEE_ROLES = ["agent", "responsable", "administrateur"];

const Products = ({ pageType = "all" }) => {
  const [services, setServices] = useState([]);
  const [produits, setProduits] = useState([]);
  const [responsables, setResponsables] = useState([]);
  const [users, setUsers] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});
  const [modalType, setModalType] = useState("service");
  const [produitServiceFilter, setProduitServiceFilter] = useState("");

  const [showTeamModal, setShowTeamModal] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamUserId, setTeamUserId] = useState("");
  const [teamRole, setTeamRole] = useState("");

  const employeeUsers = useMemo(
    () =>
      (users || []).filter((u) =>
        EMPLOYEE_ROLES.includes((u.Roles || "").toString().trim().toLowerCase())
      ),
    [users]
  );

  const fetchData = async () => {
    try {
      const [servicesRes, produitsRes, responsablesRes, usersRes] = await Promise.all([
        api.get("/api/requery/service"),
        api.get("/api/requery/produit"),
        api.get("/api/requery/responsables"),
        api.get("/api/utilisateur"),
      ]);
      setServices(servicesRes.data || []);
      setProduits(produitsRes.data || []);
      setResponsables(responsablesRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const openModal = (type, item = null) => {
    setModalType(type);
    setEditingItem(item);
    setFormData(
      item
        ? item
        : type === "service"
        ? { Nom_S: "", Responsable: "" }
        : { Nom_P: "", Description_P: "", ServiceID: "" }
    );
    setShowModal(true);
  };

  const saveItem = async () => {
    try {
      if (editingItem) {
        const id = editingItem[modalType === "service" ? "ServiceID" : "ProduitID"];
        await api.put(`/api/requery/${modalType}/${id}`, formData);
      } else {
        await api.post(`/api/requery/${modalType}`, formData);
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      showNotification(err.response?.data?.error || err.message, "danger");
    }
  };

  const deleteItem = async (id, type) => {
    if (type === "service") {
      const linkedCount = (produits || []).filter((p) => Number(p.ServiceID) === Number(id)).length;
      const confirmed = window.confirm(
        linkedCount > 0
          ? `Ce service contient ${linkedCount} produit(s). Supprimer le service et toutes ses donnees liees ?`
          : "Supprimer ce service ?"
      );
      if (!confirmed) return;

      try {
        // Utiliser la route service dediee qui supprime aussi les produits lies (backend cascade).
        await api.delete(`/api/services/${id}`);
        fetchData();
      } catch (err) {
        showNotification(err.response?.data?.error || "Suppression du service impossible.", "danger");
      }
      return;
    }

    if (!window.confirm("Supprimer ?")) return;
    try {
      await api.delete(`/api/requery/${type}/${id}`);
      fetchData();
    } catch (err) {
      showNotification(err.response?.data?.error || "Suppression impossible.", "danger");
    }
  };

  const fetchServiceTeam = async (serviceId) => {
    try {
      setTeamLoading(true);
      const res = await api.get(`/api/services/${serviceId}/equipe`);
      setTeamMembers(res.data || []);
    } catch (err) {
      console.error("Erreur chargement equipe :", err);
      setTeamMembers([]);
      showNotification(err.response?.data?.error || "Impossible de charger l'equipe du service.", "danger");
    } finally {
      setTeamLoading(false);
    }
  };

  const openTeamModal = async (service) => {
    setSelectedService(service);
    setShowTeamModal(true);
    setTeamUserId("");
    setTeamRole("");
    await fetchServiceTeam(service.ServiceID);
  };

  const handleAddTeamMember = async () => {
    if (!selectedService?.ServiceID || !teamUserId) {
      showNotification("Choisissez un employe.", "warning");
      return;
    }
    try {
      await api.post(`/api/services/${selectedService.ServiceID}/equipe`, {
        UtilisateurID: Number(teamUserId),
        RoleDansEquipe: teamRole || null,
      });
      setTeamUserId("");
      setTeamRole("");
      await fetchServiceTeam(selectedService.ServiceID);
    } catch (err) {
      showNotification(err.response?.data?.error || "Impossible d'ajouter ce membre.", "danger");
    }
  };

  const handleUpdateTeamRole = async (utilisateurId, roleDansEquipe) => {
    if (!selectedService?.ServiceID) return;
    try {
      await api.put(`/api/services/${selectedService.ServiceID}/equipe/${utilisateurId}`, {
        RoleDansEquipe: roleDansEquipe || null,
      });
      await fetchServiceTeam(selectedService.ServiceID);
    } catch (err) {
      showNotification(err.response?.data?.error || "Impossible de modifier le role.", "danger");
    }
  };

  const handleRemoveTeamMember = async (utilisateurId) => {
    if (!selectedService?.ServiceID) return;
    if (!window.confirm("Retirer ce membre du service ?")) return;
    try {
      await api.delete(`/api/services/${selectedService.ServiceID}/equipe/${utilisateurId}`);
      await fetchServiceTeam(selectedService.ServiceID);
    } catch (err) {
      showNotification(err.response?.data?.error || "Impossible de retirer ce membre.", "danger");
    }
  };

  const renderList = (items, type) =>
    items.map((item) => (
      <div
        key={item[type === "service" ? "ServiceID" : "ProduitID"]}
        className="border p-2 mb-2 d-flex justify-content-between align-items-center"
      >
        <div>
          <b>{type === "service" ? item.Nom_S : item.Nom_P}</b>
          <br />
          {type === "service" ? (
            <>Responsable : {item.ResponsableNom || "Non defini"}</>
          ) : (
            <>
              {item.Description_P}
              <br />
              Service : {item.Nom_S}
            </>
          )}
        </div>

        <div className="d-flex gap-2">
          {type === "service" && (
            <Button size="sm" variant="outline-secondary" onClick={() => openTeamModal(item)}>
              <People />
            </Button>
          )}
          <Button size="sm" variant="outline-primary" onClick={() => openModal(type, item)}>
            <Pencil />
          </Button>
          <Button
            size="sm"
            variant="outline-danger"
            onClick={() => deleteItem(item[type === "service" ? "ServiceID" : "ProduitID"], type)}
          >
            <Trash />
          </Button>
        </div>
      </div>
    ));

  const showServices = pageType === "all" || pageType === "service";
  const showProduits = pageType === "all" || pageType === "produit";
  const filteredProduits = useMemo(() => {
    if (!produitServiceFilter) return produits;
    return (produits || []).filter(
      (p) => Number(p.ServiceID) === Number(produitServiceFilter)
    );
  }, [produits, produitServiceFilter]);

  return (
    <div className="container-fluid py-4">
      <div className="row">
        {showServices && (
          <div className={showProduits ? "col-md-6" : "col-12"}>
            <div className="card shadow">
              <div className="card-header d-flex justify-content-between">
                <h5><Layers /> Services</h5>
                <Button onClick={() => openModal("service")}><Plus /> Ajouter</Button>
              </div>
              <div className="card-body">
                {services.length ? renderList(services, "service") : <div className="text-muted">Aucun service.</div>}
              </div>
            </div>
          </div>
        )}

        {showProduits && (
          <div className={showServices ? "col-md-6" : "col-12"}>
            <div className="card shadow">
              <div className="card-header d-flex justify-content-between align-items-center gap-2 flex-wrap">
                <h5><BoxSeam /> Produit</h5>
                <Form.Select
                  value={produitServiceFilter}
                  onChange={(e) => setProduitServiceFilter(e.target.value)}
                  style={{ maxWidth: 260 }}
                >
                  <option value="">Tous les services</option>
                  {services.map((s) => (
                    <option key={s.ServiceID} value={s.ServiceID}>{s.Nom_S}</option>
                  ))}
                </Form.Select>
                <Button onClick={() => openModal("produit")}><Plus /> Ajouter</Button>
              </div>
              <div className="card-body">
                {filteredProduits.length ? (
                  renderList(filteredProduits, "produit")
                ) : (
                  <div className="text-muted">Aucun produit pour ce service.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal show={showModal} onHide={() => setShowModal(false)} centered style={{ zIndex: 2000 }}>
        <Modal.Header closeButton>
          <Modal.Title>{modalType === "service" ? "Service" : "Produit"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {modalType === "service" ? (
            <>
              <Form.Control
                className="mb-2"
                placeholder="Nom"
                value={formData.Nom_S || ""}
                onChange={(e) => setFormData({ ...formData, Nom_S: e.target.value })}
              />
              <Form.Select
                value={formData.Responsable || ""}
                onChange={(e) => setFormData({ ...formData, Responsable: e.target.value })}
              >
                <option value="">Choisir responsable</option>
                {responsables.map((r) => (
                  <option key={r.UtilisateurID} value={r.UtilisateurID}>{r.Nom_U}</option>
                ))}
              </Form.Select>
            </>
          ) : (
            <>
              <Form.Control
                className="mb-2"
                placeholder="Nom"
                value={formData.Nom_P || ""}
                onChange={(e) => setFormData({ ...formData, Nom_P: e.target.value })}
              />
              <Form.Control
                className="mb-2"
                placeholder="Description"
                value={formData.Description_P || ""}
                onChange={(e) => setFormData({ ...formData, Description_P: e.target.value })}
              />
              <Form.Select
                value={formData.ServiceID || ""}
                onChange={(e) => setFormData({ ...formData, ServiceID: e.target.value })}
              >
                <option value="">Choisir service</option>
                {services.map((s) => (
                  <option key={s.ServiceID} value={s.ServiceID}>{s.Nom_S}</option>
                ))}
              </Form.Select>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button onClick={saveItem}>Sauvegarder</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showTeamModal} onHide={() => setShowTeamModal(false)} centered size="lg" style={{ zIndex: 2000 }}>
        <Modal.Header closeButton>
          <Modal.Title>Equipe du service: {selectedService?.Nom_S || ""}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="border rounded p-3 mb-3">
            <h6 className="mb-3">Ajouter un employe</h6>
            <div className="row g-2">
              <div className="col-md-6">
                <Form.Select value={teamUserId} onChange={(e) => setTeamUserId(e.target.value)}>
                  <option value="">Choisir employe</option>
                  {employeeUsers.map((u) => (
                    <option key={u.UtilisateurID} value={u.UtilisateurID}>
                      {u.Nom_U} {u.Prenom_U || ""} ({u.Roles})
                    </option>
                  ))}
                </Form.Select>
              </div>
              <div className="col-md-4">
                <Form.Control
                  placeholder="Role dans equipe (optionnel)"
                  value={teamRole}
                  onChange={(e) => setTeamRole(e.target.value)}
                />
              </div>
              <div className="col-md-2 d-grid">
                <Button onClick={handleAddTeamMember}>Ajouter</Button>
              </div>
            </div>
          </div>

          <h6>Membres actuels</h6>
          {teamLoading ? (
            <div className="text-muted">Chargement...</div>
          ) : teamMembers.length === 0 ? (
            <div className="text-muted">Aucun membre dans ce service.</div>
          ) : (
            <div className="list-group">
              {teamMembers.map((m) => (
                <div key={m.UtilisateurID} className="list-group-item">
                  <div className="row g-2 align-items-center">
                    <div className="col-md-5">
                      <div className="fw-semibold">{m.Nom_U} {m.Prenom_U || ""}</div>
                      <small className="text-muted">{m.Email_U || "-"}</small>
                    </div>
                    <div className="col-md-5">
                      <Form.Control
                        defaultValue={m.RoleDansEquipe || ""}
                        onBlur={(e) => handleUpdateTeamRole(m.UtilisateurID, e.target.value)}
                        placeholder="Role dans equipe"
                      />
                    </div>
                    <div className="col-md-2 d-grid">
                      <Button variant="outline-danger" onClick={() => handleRemoveTeamMember(m.UtilisateurID)}>
                        Retirer
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default Products;
