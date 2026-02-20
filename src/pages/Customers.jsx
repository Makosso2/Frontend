import React, { useEffect, useState } from "react";
import axios from "axios";
import { PencilSquare, Trash } from "react-bootstrap-icons";

const isEmployeeRole = (role) => (role || "").toLowerCase() !== "client";

const Customers = () => {
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [modalUser, setModalUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState("Client");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const usersPerPage = 4;

  const fetchUsers = async () => {
    try {
      const res = await axios.get("/api/utilisateur");
      setUsers(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchServices = async () => {
    try {
      const res = await axios.get("/api/services");
      setServices(res.data || []);
    } catch (err) {
      console.error("Erreur recuperation services :", err);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
      fetchServices();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const deleteUser = async (id) => {
    if (!window.confirm("Voulez-vous vraiment supprimer cet utilisateur ?")) return;
    try {
      await axios.delete(`/api/utilisateur/${id}`);
      setUsers(users.filter((u) => u.UtilisateurID !== id));
    } catch (err) {
      console.error(err);
      alert("Erreur lors de la suppression !");
    }
  };

  const openModal = (user = null) => {
    setModalUser(user);
    setSelectedRole(user?.Roles || "Client");
    setSelectedServiceId("");
    setShowModal(true);
  };

  const saveUser = async (userData) => {
    try {
      const payload = {
        Nom_U: userData.Nom_U,
        Prenom_U: userData.Prenom_U,
        Email_U: userData.Email_U,
        Entreprise_U: userData.Entreprise_U,
        MotDePasse: userData.MotDePasse,
        Roles: userData.Roles,
        ServiceID: userData.ServiceID || null,
      };

      if (userData.UtilisateurID) {
        await axios.put(`/api/utilisateur/${userData.UtilisateurID}`, payload);
      } else {
        await axios.post("/api/utilisateur", payload);
      }

      setShowModal(false);
      setModalUser(null);
      fetchUsers();
    } catch (err) {
      console.error("Erreur saveUser :", err.response?.data || err.message);
      alert(err.response?.data?.error || "Erreur lors de l'enregistrement !");
    }
  };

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
                    const form = e.target;
                    const data = {
                      UtilisateurID: modalUser?.UtilisateurID,
                      Nom_U: form.nom.value,
                      Prenom_U: form.prenom.value,
                      Email_U: form.email.value,
                      Entreprise_U: form.entreprise.value,
                      MotDePasse: form.motdepasse.value,
                      Roles: form.roles.value,
                      ServiceID: isEmployeeRole(form.roles.value) ? form.serviceid.value : null,
                    };
                    saveUser(data);
                  }}
                >
                  <div className="mb-3">
                    <label className="form-label">Nom</label>
                    <input className="form-control" name="nom" defaultValue={modalUser?.Nom_U || ""} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Prenom</label>
                    <input className="form-control" name="prenom" defaultValue={modalUser?.Prenom_U || ""} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input className="form-control" name="email" type="email" defaultValue={modalUser?.Email_U || ""} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Entreprise</label>
                    <input className="form-control" name="entreprise" defaultValue={modalUser?.Entreprise_U || ""} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Mot de passe</label>
                    <input className="form-control" name="motdepasse" defaultValue={modalUser?.MotDePasse || ""} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Role</label>
                    <select
                      className="form-select"
                      name="roles"
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                    >
                      <option value="Client">Client</option>
                      <option value="Agent">Agent</option>
                      <option value="Responsable">Responsable</option>
                      <option value="Administrateur">Administrateur</option>
                    </select>
                  </div>

                  {isEmployeeRole(selectedRole) && (
                    <div className="mb-3">
                      <label className="form-label">Service</label>
                      <select
                        className="form-select"
                        name="serviceid"
                        value={selectedServiceId}
                        onChange={(e) => setSelectedServiceId(e.target.value)}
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
