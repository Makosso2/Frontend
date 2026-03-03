import React, { useEffect, useRef, useState } from "react";
import api from "../api/client";
import { PencilSquare, Trash } from "react-bootstrap-icons";
import { showNotification } from "../components/common/NotificationToast";
import { addNotifications } from "../utils/notifications";

const isEmployeeRole = (role) => (role || "").toLowerCase() !== "client";

const Customers = () => {
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [prospects, setProspects] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [modalUser, setModalUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedProspectId, setSelectedProspectId] = useState("");
  const [formData, setFormData] = useState({
    Nom_U: "",
    Prenom_U: "",
    Email_U: "",
    Entreprise_U: "",
    MotDePasse: "",
    Roles: "Client",
    ServiceID: "",
  });
  const usersPerPage = 4;
  const disableWelcomeEmailRef = useRef(false);

  const fetchUsers = async () => {
    try {
      const res = await api.get("/api/utilisateur");
      setUsers(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchServices = async () => {
    try {
      const res = await api.get("/api/services");
      setServices(res.data || []);
    } catch (err) {
      console.error("Erreur recuperation services :", err);
    }
  };

  const fetchProspects = async () => {
    try {
      const res = await api.get("/api/prospect");
      setProspects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Erreur recuperation prospects :", err);
      setProspects([]);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
      fetchServices();
      fetchProspects();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const deleteUser = async (id) => {
    if (!window.confirm("Voulez-vous vraiment supprimer cet utilisateur ?")) return;
    try {
      await api.delete(`/api/utilisateur/${id}`);
      setUsers((prev) => prev.filter((u) => u.UtilisateurID !== id));
    } catch (err) {
      const status = err?.response?.status;
      const apiError =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Erreur inconnue";
      console.error("Erreur suppression utilisateur :", {
        id,
        status,
        apiError,
        details: err?.response?.data,
      });

      if (status === 409) {
        const candidates = users.filter((u) => Number(u.UtilisateurID) !== Number(id));
        if (!candidates.length) {
          showNotification("Reassignation impossible: aucun autre utilisateur disponible.", "warning");
          return;
        }

        const quickList = candidates
          .slice(0, 10)
          .map((u) => {
            const fullName = `${u.Nom_U || ""} ${u.Prenom_U || ""}`.trim();
            return `${u.UtilisateurID}: ${fullName || "Sans nom"} (${u.Roles || "Role inconnu"})`;
          })
          .join("\n");

        const rawReplacementId = window.prompt(
          `Cet utilisateur est encore reference.\nEntrez l'ID du remplaçant pour reassigner puis supprimer.\n\nExemples:\n${quickList}`
        );

        if (rawReplacementId === null) return;

        const replacementUserId = Number(rawReplacementId);
        if (!Number.isInteger(replacementUserId) || replacementUserId <= 0) {
          showNotification("ID de remplacement invalide.", "warning");
          return;
        }
        if (replacementUserId === Number(id)) {
          showNotification("Le remplaçant doit etre different de l'utilisateur a supprimer.", "warning");
          return;
        }
        if (!candidates.some((u) => Number(u.UtilisateurID) === replacementUserId)) {
          showNotification("ID de remplacement introuvable dans la liste actuelle.", "warning");
          return;
        }

        try {
          await api.post(`/api/utilisateur/${id}/reassign-delete`, {
            replacementUserId,
          });
          setUsers((prev) => prev.filter((u) => u.UtilisateurID !== id));
          showNotification("Utilisateur re assigne puis supprime avec succes.", "success");
        } catch (reassignErr) {
          const reassignStatus = reassignErr?.response?.status;
          const reassignApiError =
            reassignErr?.response?.data?.error ||
            reassignErr?.response?.data?.message ||
            reassignErr?.message ||
            "Erreur inconnue";
          console.error("Erreur reassign-delete :", {
            id,
            replacementUserId,
            reassignStatus,
            reassignApiError,
            details: reassignErr?.response?.data,
          });
          showNotification(`Reassignation impossible (${reassignStatus || "sans code"}): ${reassignApiError}`, "danger");
        }
        return;
      }

      showNotification(`Suppression impossible (${status || "sans code"}): ${apiError}`, "danger");
    }
  };

  const openModal = (user = null) => {
    setModalUser(user);
    setSelectedProspectId("");
    setFormData({
      Nom_U: user?.Nom_U || "",
      Prenom_U: user?.Prenom_U || "",
      Email_U: user?.Email_U || "",
      Entreprise_U: user?.Entreprise_U || "",
      MotDePasse: user?.MotDePasse || "",
      Roles: user?.Roles || "Client",
      ServiceID: user?.ServiceID ? String(user.ServiceID) : "",
    });
    setShowModal(true);
  };

  const resolveCreatedUserId = async (createRes, payload) => {
    const fromResponse = Number(
      createRes?.data?.UtilisateurID ||
      createRes?.data?.utilisateur?.UtilisateurID ||
      createRes?.data?.id ||
      0
    );
    if (fromResponse) return fromResponse;

    try {
      const listRes = await api.get("/api/utilisateur");
      const list = Array.isArray(listRes.data) ? listRes.data : [];
      const emailKey = (payload?.Email_U || "").toString().trim().toLowerCase();
      const nomKey = (payload?.Nom_U || "").toString().trim().toLowerCase();
      const prenomKey = (payload?.Prenom_U || "").toString().trim().toLowerCase();

      const match = list
        .filter((u) => {
          const uEmail = (u?.Email_U || "").toString().trim().toLowerCase();
          const uNom = (u?.Nom_U || "").toString().trim().toLowerCase();
          const uPrenom = (u?.Prenom_U || "").toString().trim().toLowerCase();
          return uEmail === emailKey && uNom === nomKey && uPrenom === prenomKey;
        })
        .sort((a, b) => Number(b.UtilisateurID || 0) - Number(a.UtilisateurID || 0))[0];

      return Number(match?.UtilisateurID || 0);
    } catch {
      return 0;
    }
  };

  const saveUser = async (userData) => {
    try {
      const selectedProspect =
        Number(userData?.ProspectID || 0) > 0
          ? prospects.find(
              (p) => Number(p.ProspectID || p.id || p.ID) === Number(userData.ProspectID)
            ) || null
          : null;
      const prospectNom = selectedProspect?.Nom_Pr || selectedProspect?.Nom_P || selectedProspect?.Nom || "";
      const prospectPrenom = selectedProspect?.Prenom_Pr || selectedProspect?.Prenom_P || selectedProspect?.Prenom || "";
      const prospectEmail = selectedProspect?.Email || selectedProspect?.Email_P || selectedProspect?.Email_U || "";
      const prospectEntreprise =
        selectedProspect?.Entreprise ||
        selectedProspect?.Entreprise_P ||
        selectedProspect?.Entreprise_Pr ||
        selectedProspect?.Entreprise_U ||
        "";
      const prospectProduitId = Number(selectedProspect?.ProduitID || selectedProspect?.ProduitId || 0) || null;
      const prospectCommentaire =
        selectedProspect?.Commentaire_Pr || selectedProspect?.Commentaire || "";
      const prospectDemandeIds = (() => {
        if (!selectedProspect) return [];
        const rawCandidates = [
          selectedProspect?.DemandeID,
          selectedProspect?.demandeId,
          selectedProspect?.Demandes,
          selectedProspect?.demandes,
          selectedProspect?.DemandeIDs,
          selectedProspect?.demandeIds,
          selectedProspect?.DemandesIDs,
        ];
        const values = rawCandidates.flatMap((value) => {
          if (!value) return [];
          if (Array.isArray(value)) return value;
          if (typeof value === "string") {
            return value
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean);
          }
          if (typeof value === "object") return [value];
          return [value];
        });
        const ids = values
          .map((entry) =>
            Number(
              entry?.DemandeID ||
              entry?.demandeId ||
              entry?.ID ||
              entry
            )
          )
          .filter((id) => Number.isFinite(id) && id > 0);
        return [...new Set(ids)];
      })();

      const payload = {
        Nom_U: selectedProspect ? prospectNom : userData.Nom_U,
        Prenom_U: selectedProspect ? prospectPrenom : userData.Prenom_U,
        Email_U: selectedProspect ? prospectEmail : userData.Email_U,
        Entreprise_U: selectedProspect ? prospectEntreprise : userData.Entreprise_U,
        MotDePasse: userData.MotDePasse,
        Roles: Number(userData?.ProspectID || 0) ? "Client" : userData.Roles,
        ServiceID: Number(userData?.ProspectID || 0) ? null : (userData.ServiceID || null),
      };

      if (userData.UtilisateurID) {
        await api.put(`/api/utilisateur/${userData.UtilisateurID}`, payload);
      } else {
        let createRes = null;
        let createdId = 0;
        const prospectId = Number(userData?.ProspectID || 0);

        if (prospectId) {
          try {
            createRes = await api.post(`/api/utilisateur/from-prospect/${prospectId}`, {
              ...payload,
              ProspectID: prospectId,
              inheritDemande: true,
              migrateDemande: true,
              copyDemande: true,
              includeDemandes: true,
              migrateNomPrenom: true,
              demandeIds: prospectDemandeIds,
              DemandeIDs: prospectDemandeIds,
              demandes: prospectDemandeIds,
              Demandes: prospectDemandeIds,
              Prospect: selectedProspect
                ? {
                    ProspectID: prospectId,
                    Nom_Pr: prospectNom,
                    Prenom_Pr: prospectPrenom,
                    Email: prospectEmail,
                    Entreprise: prospectEntreprise,
                    ProduitID: prospectProduitId,
                    Commentaire_Pr: prospectCommentaire,
                    DemandeIDs: prospectDemandeIds,
                  }
                : undefined,
            });
          } catch (err) {
            const status = Number(err?.response?.status || 0);
            if (status === 404) {
              // Backend route not available: fallback to classic create.
              createRes = await api.post("/api/utilisateur", payload);
            } else if (status === 409) {
              const conflictMessage =
                err?.response?.data?.error ||
                err?.response?.data?.message ||
                "Ce prospect est deja converti ou un utilisateur existe deja avec ces informations.";
              showNotification(conflictMessage, "warning");
              setShowModal(false);
              setModalUser(null);
              setSelectedProspectId("");
              fetchUsers();
              return;
            } else {
              throw err;
            }
          }
        } else {
          createRes = await api.post("/api/utilisateur", payload);
        }
        createdId = await resolveCreatedUserId(createRes, payload);

        if (createdId) {
          const userCode = `USR-${String(createdId).padStart(3, "0")}`;
          const fullName = `${payload.Prenom_U || ""} ${payload.Nom_U || ""}`.trim() || "Utilisateur";
          const confirmationMessage = `Bonjour ${fullName}, votre compte a ete cree avec succes. Votre identifiant est ${userCode}.`;

          try {
            await addNotifications([
              {
                userId: createdId,
                message: confirmationMessage,
                meta: {
                  title: "Confirmation de creation de compte",
                  type: "success",
                },
              },
            ]);
          } catch (notifErr) {
            console.error("Erreur notification creation utilisateur :", notifErr);
          }

          const mailPayload = {
            UtilisateurID: createdId,
            Email_U: payload.Email_U,
            Nom_U: payload.Nom_U,
            Prenom_U: payload.Prenom_U,
            Roles: payload.Roles,
            userCode,
            message: confirmationMessage,
          };

          let emailSent = false;
          if (!disableWelcomeEmailRef.current) {
            try {
              await api.post(`/api/utilisateur/${createdId}/send-welcome-email`, mailPayload);
              emailSent = true;
            } catch (mailErr) {
              if (Number(mailErr?.response?.status || 0) === 404) {
                // Disable email attempts for this session if route does not exist.
                disableWelcomeEmailRef.current = true;
              }
            }
          }

          if (!emailSent) {
            showNotification(`Utilisateur cree (${userCode}). Notification systeme envoyee.`, "success");
          } else {
            showNotification(
              `Utilisateur cree (${userCode}). Notification systeme et email de confirmation envoyes.`,
              "success"
            );
          }
        } else {
          showNotification(
            "Utilisateur cree, mais identifiant introuvable pour envoyer la confirmation.",
            "warning"
          );
        }
      }

      setShowModal(false);
      setModalUser(null);
      setSelectedProspectId("");
      fetchUsers();
    } catch (err) {
      console.error("Erreur saveUser :", err.response?.data || err.message);
      showNotification(err.response?.data?.error || "Erreur lors de l'enregistrement !", "danger");
    }
  };

  const handleProspectSelect = (prospectId) => {
    setSelectedProspectId(prospectId);
    const id = Number(prospectId || 0);
    if (!id) {
      setFormData((prev) => ({ ...prev, Roles: "Client", ServiceID: "" }));
      return;
    }
    const selected =
      prospects.find((p) => Number(p.ProspectID || p.id || p.ID) === id) || null;
    if (!selected) return;

    setFormData((prev) => ({
      ...prev,
      Nom_U: selected.Nom_Pr || selected.Nom_P || selected.Nom || prev.Nom_U,
      Prenom_U: selected.Prenom_Pr || selected.Prenom_P || selected.Prenom || prev.Prenom_U,
      Email_U: selected.Email || selected.Email_P || selected.Email_U || prev.Email_U,
      Entreprise_U:
        selected.Entreprise ||
        selected.Entreprise_P ||
        selected.Entreprise_Pr ||
        selected.Entreprise_U ||
        prev.Entreprise_U,
      Roles: "Client",
      ServiceID: "",
    }));
  };

  const selectedProspect = Number(selectedProspectId || 0)
    ? prospects.find((p) => Number(p.ProspectID || p.id || p.ID) === Number(selectedProspectId)) || null
    : null;
  const selectedProspectDisplayName = selectedProspect
    ? `${selectedProspect.Nom_Pr || selectedProspect.Nom_P || selectedProspect.Nom || ""} ${selectedProspect.Prenom_Pr || selectedProspect.Prenom_P || selectedProspect.Prenom || ""}`.trim()
    : "";

  const statusBadge = (status) =>
    status === "Actif" ? (
      <span className="badge bg-success-subtle text-success">Actif</span>
    ) : (
      <span className="badge bg-secondary-subtle text-secondary">Inactif</span>
    );

  const roleBadge = (role) => {
    switch (role) {
      case "Client":
        return <span className="badge bg-primary-subtle text-primary">{role}</span>;
      case "Agent":
        return <span className="badge bg-info-subtle text-info">{role}</span>;
      case "Responsable":
        return <span className="badge bg-warning-subtle text-warning">{role}</span>;
      case "Administrateur":
        return <span className="badge bg-danger-subtle text-danger">{role}</span>;
      default:
        return <span className="badge bg-secondary">{role}</span>;
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === "" || u.Roles === roleFilter;
    const matchStatus = statusFilter === "" || u.Statut === statusFilter;
    const matchSearch =
      (u.Nom_U || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.Email_U || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.Entreprise_U || "").toLowerCase().includes(search.toLowerCase());
    return matchRole && matchStatus && matchSearch;
  });

  const indexOfLastUser = currentPage * usersPerPage;
  const indexOfFirstUser = indexOfLastUser - usersPerPage;
  const currentUsers = filteredUsers.slice(indexOfFirstUser, indexOfLastUser);
  const totalPages = Math.ceil(filteredUsers.length / usersPerPage);

  return (
    <div className="p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Utilisateurs</h2>
          <p className="text-muted mb-0">Gestion des clients et du personnel</p>
        </div>
        <button className="btn btn-primary" onClick={() => openModal()}>
          Ajouter un utilisateur
        </button>
      </div>

      <div className="row mb-3">
        <div className="col-md-4 mb-2">
          <select
            className="form-select"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">Tous les roles</option>
            <option value="Client">Client</option>
            <option value="Agent">Agent</option>
            <option value="Responsable">Responsable</option>
            <option value="Administrateur">Administrateur</option>
          </select>
        </div>

        <div className="col-md-4 mb-2">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="">Tous les statuts</option>
            <option value="Actif">Actif</option>
            <option value="Inactif">Inactif</option>
          </select>
        </div>
      </div>

      <div className="card shadow-sm border-0">
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th className="ps-4">Utilisateur</th>
                <th>Email</th>
                <th>Entreprise</th>
                <th>Role</th>
                <th>Statut</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentUsers.map((u) => (
                <tr key={u.UtilisateurID}>
                  <td className="ps-4">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle bg-primary-subtle text-primary fw-bold d-flex align-items-center justify-content-center"
                        style={{ width: 40, height: 40 }}
                      >
                        {(u.Nom_U || "U").charAt(0)}
                      </div>
                      <div>
                        <div className="fw-semibold">{u.Nom_U} {u.Prenom_U}</div>
                        <small className="text-muted">
                          ID: USR-{String(u.UtilisateurID).padStart(3, "0")}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{u.Email_U}</td>
                  <td>{u.Entreprise_U}</td>
                  <td>{roleBadge(u.Roles)}</td>
                  <td>{statusBadge(u.Statut || "Actif")}</td>
                  <td className="text-end">
                    <button className="btn btn-sm btn-outline-primary me-2" onClick={() => openModal(u)}>
                      <PencilSquare />
                    </button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => deleteUser(u.UtilisateurID)}>
                      <Trash />
                    </button>
                  </td>
                </tr>
              ))}
              {currentUsers.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center text-muted py-4">
                    Aucun utilisateur trouve.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card-footer bg-white d-flex justify-content-between align-items-center">
          <small className="text-muted">
            Affichage de {filteredUsers.length === 0 ? 0 : indexOfFirstUser + 1} a{" "}
            {Math.min(indexOfLastUser, filteredUsers.length)} sur {filteredUsers.length} utilisateurs
          </small>
          <ul className="pagination pagination-sm mb-0">
            <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
              <button className="page-link" onClick={() => setCurrentPage((prev) => prev - 1)}>Precedent</button>
            </li>
            {Array.from({ length: totalPages }, (_, i) => (
              <li key={i} className={`page-item ${currentPage === i + 1 ? "active" : ""}`}>
                <button className="page-link" onClick={() => setCurrentPage(i + 1)}>{i + 1}</button>
              </li>
            ))}
            <li className={`page-item ${currentPage === totalPages || totalPages === 0 ? "disabled" : ""}`}>
              <button className="page-link" onClick={() => setCurrentPage((prev) => prev + 1)}>Suivant</button>
            </li>
          </ul>
        </div>
      </div>

      {showModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(0,0,0,0.5)", zIndex: 2000, paddingTop: "20px" }}
        >
          <div className="modal-dialog modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">{modalUser ? "Modifier" : "Ajouter"} un utilisateur</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <div className="modal-body">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = {
                      UtilisateurID: modalUser?.UtilisateurID,
                      Nom_U: formData.Nom_U,
                      Prenom_U: formData.Prenom_U,
                      Email_U: formData.Email_U,
                      Entreprise_U: formData.Entreprise_U,
                      MotDePasse: formData.MotDePasse,
                      Roles: formData.Roles,
                      ServiceID: isEmployeeRole(formData.Roles) ? formData.ServiceID : null,
                      ProspectID: !modalUser ? Number(selectedProspectId || 0) || null : null,
                    };
                    saveUser(data);
                  }}
                >
                  {!modalUser && (
                    <div className="mb-3">
                      <label className="form-label">Heriter d un prospect (optionnel)</label>
                      <select
                        className="form-select"
                        value={selectedProspectId}
                        onChange={(e) => handleProspectSelect(e.target.value)}
                      >
                        <option value="">Aucun prospect</option>
                        {prospects.map((p) => {
                          const id = p.ProspectID || p.id || p.ID;
                          const label = `${p.Nom_Pr || p.Nom_P || p.Nom || ""} ${p.Prenom_Pr || p.Prenom_P || p.Prenom || ""}`.trim() || `Prospect ${id}`;
                          const company = p.Entreprise || p.Entreprise_P || p.Entreprise_Pr || p.Entreprise_U || "";
                          return (
                            <option key={id} value={id}>
                              {label}{company ? ` - ${company}` : ""}
                            </option>
                          );
                        })}
                      </select>
                      {selectedProspect && (
                        <small className="text-muted d-block mt-1">
                          Prospect selectionne: {selectedProspectDisplayName || "Sans nom"}
                        </small>
                      )}
                    </div>
                  )}
                  <div className="mb-3">
                    <label className="form-label">Nom</label>
                    <input
                      className="form-control"
                      name="nom"
                      value={formData.Nom_U}
                      onChange={(e) => setFormData((prev) => ({ ...prev, Nom_U: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Prenom</label>
                    <input
                      className="form-control"
                      name="prenom"
                      value={formData.Prenom_U}
                      onChange={(e) => setFormData((prev) => ({ ...prev, Prenom_U: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input
                      className="form-control"
                      name="email"
                      type="email"
                      value={formData.Email_U}
                      onChange={(e) => setFormData((prev) => ({ ...prev, Email_U: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Entreprise</label>
                    <input
                      className="form-control"
                      name="entreprise"
                      value={formData.Entreprise_U}
                      onChange={(e) => setFormData((prev) => ({ ...prev, Entreprise_U: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Mot de passe</label>
                    <input
                      className="form-control"
                      name="motdepasse"
                      value={formData.MotDePasse}
                      onChange={(e) => setFormData((prev) => ({ ...prev, MotDePasse: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Role</label>
                    <select
                      className="form-select"
                      name="roles"
                      value={formData.Roles}
                      disabled={!modalUser && Number(selectedProspectId || 0) > 0}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          Roles: e.target.value,
                          ServiceID: isEmployeeRole(e.target.value) ? prev.ServiceID : "",
                        }))
                      }
                    >
                      <option value="Client">Client</option>
                      <option value="Agent">Agent</option>
                      <option value="Responsable">Responsable</option>
                      <option value="Administrateur">Administrateur</option>
                    </select>
                  </div>

                  {isEmployeeRole(formData.Roles) && Number(selectedProspectId || 0) === 0 && (
                    <div className="mb-3">
                      <label className="form-label">Service</label>
                      <select
                        className="form-select"
                        name="serviceid"
                        value={formData.ServiceID}
                        onChange={(e) => setFormData((prev) => ({ ...prev, ServiceID: e.target.value }))}
                        required={!modalUser}
                      >
                        <option value="">Choisir service</option>
                        {services.map((s) => (
                          <option key={s.ServiceID} value={s.ServiceID}>
                            {s.Nom_S}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="text-end">
                    <button type="submit" className="btn btn-primary">
                      {modalUser ? "Modifier" : "Ajouter"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Customers;





