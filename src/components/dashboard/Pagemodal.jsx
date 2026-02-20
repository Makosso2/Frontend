import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import axios from 'axios';
import { addNotifications } from '../../utils/notifications';

const normalize = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const toDbPriorite = (value) => {
  const key = normalize(value);
  if (key === 'moyenne' || key === 'moyen') return 'Moyen';
  if (key === 'haute' || key === 'urgente' || key === 'forte') return 'Forte';
  return 'Faible';
};

const toDbStatut = (value) => {
  const key = normalize(value);
  if (key === 'en cours') return 'En cours';
  if (key === 'en attente client' || key === 'en attente') return 'En attente';
  if (key === 'cloturee' || key === 'cloturee') return 'Cloturée';
  return 'Nouvelle';
};

const Pagemodale = ({ show, onClose, demande, currentUserID, currentUserRole, refresh }) => {
  const [responsables, setResponsables] = useState([]);
  const [users, setUsers] = useState([]);
  const [serviceTeamIds, setServiceTeamIds] = useState([]);
  const [isDownloadingAttachment, setIsDownloadingAttachment] = useState(false);

  const [statut, setStatut] = useState(toDbStatut(demande?.Statut || 'Nouvelle'));
  const [responsable, setResponsable] = useState(demande?.ResponsableID || '');
  const [priorite, setPriorite] = useState(toDbPriorite(demande?.Priorite || 'Moyen'));
  const [descriptionInterne, setDescriptionInterne] = useState(demande?.DescriptionInterne || '');
  const [equipe, setEquipe] = useState(
    demande?.EquipeIDs ? demande.EquipeIDs.split(',').map((id) => parseInt(id, 10)).filter(Boolean) : []
  );

  useEffect(() => {
    const loadData = async () => {
      try {
        const [respRes, usersRes] = await Promise.all([
          axios.get('/api/requery/responsables'),
          axios.get('/api/utilisateur'),
        ]);
        setResponsables(respRes.data || []);
        setUsers(usersRes.data || []);

        const produitId = Number(demande?.ProduitID || 0);
        if (produitId) {
          try {
            const produitRes = await axios.get(`/api/produit/${produitId}`);
            const serviceId = Number(produitRes.data?.ServiceID || 0);
            if (serviceId) {
              const teamRes = await axios.get(`/api/services/${serviceId}/equipe`);
              const ids = (teamRes.data || [])
                .map((m) => Number(m.UtilisateurID))
                .filter((id) => id);
              setServiceTeamIds(ids);
            } else {
              setServiceTeamIds([]);
            }
          } catch (serviceErr) {
            console.error('Erreur chargement equipe service :', serviceErr);
            setServiceTeamIds([]);
          }
        } else {
          setServiceTeamIds([]);
        }
      } catch (err) {
        console.error(err);
        alert('Erreur de chargement des utilisateurs/responsables');
      }
    };

    if (show) {
      loadData();
    }
  }, [show, demande?.ProduitID]);

  const isClosed = normalize(toDbStatut(statut)).includes('clotur');
  const isPending = normalize(toDbStatut(statut)) === 'en attente';

  const handleSave = async () => {
    if (isClosed && descriptionInterne.trim() === '') {
      alert('Vous devez ajouter une description de resolution.');
      return;
    }

    try {
      const dbStatut = toDbStatut(statut);
      const dbPriorite = toDbPriorite(priorite);
      const responsableId = responsable ? parseInt(responsable, 10) : null;

      const oldStatut = toDbStatut(demande.Statut);
      const oldPriorite = toDbPriorite(demande.Priorite);
      const oldResponsableId = Number(demande.ResponsableID || 0);
      const oldDescriptionInterne = (demande.DescriptionInterne || '').toString().trim();
      const newDescriptionInterne = (descriptionInterne || '').toString().trim();
      const oldEquipeIds = (demande.EquipeIDs || '')
        .split(',')
        .map((id) => parseInt(id, 10))
        .filter(Boolean);
      const serviceTeamSet = new Set(serviceTeamIds.map((id) => Number(id)).filter(Boolean));
      const newEquipeIds = [...new Set(equipe.map((id) => Number(id)).filter(Boolean))]
        .filter((id) => serviceTeamSet.has(id));

      await axios.put(
        `/api/requery/demande/${demande.DemandeID}`,
        {
          Statut: dbStatut,
          ResponsableID: responsableId,
          Priorite: dbPriorite,
          DescriptionInterne: descriptionInterne,
          Equipe: newEquipeIds,
          ProduitID: demande.ProduitID,
        },
        {
          params: { userId: Number(currentUserID || 0), role: currentUserRole || '' },
        }
      );

      const userNameById = new Map();
      const userRoleById = new Map();
      users.forEach((u) => {
        const uid = Number(u.UtilisateurID);
        userNameById.set(uid, `${u.Nom_U || ''} ${u.Prenom_U || ''}`.trim() || `Utilisateur ${u.UtilisateurID}`);
        userRoleById.set(uid, normalize(u.Roles));
      });
      responsables.forEach((u) => {
        const uid = Number(u.UtilisateurID);
        if (!userNameById.has(uid)) {
          userNameById.set(
            uid,
            `${u.Nom_U || ''} ${u.Prenom_U || ''}`.trim() || `Utilisateur ${u.UtilisateurID}`
          );
        }
        if (!userRoleById.has(uid)) {
          userRoleById.set(uid, 'responsable');
        }
      });

      const modifierId = Number(currentUserID || 0);
      const modifierName = modifierId
        ? userNameById.get(modifierId) || `Utilisateur ${modifierId}`
        : 'Utilisateur inconnu';

      const baseContext = `Demande #${demande.DemandeID} - ${demande.Titre}`;
      const selectedResponsableId = Number(responsableId || 0);
      const previousResponsableId = Number(oldResponsableId || 0);
      const selectedTeamIds = newEquipeIds;
      const clientId = Number(demande.ClientID || 0);

      const oldRespName = oldResponsableId
        ? userNameById.get(oldResponsableId) || `Utilisateur ${oldResponsableId}`
        : 'Aucun';
      const newRespName = selectedResponsableId
        ? userNameById.get(selectedResponsableId) || `Utilisateur ${selectedResponsableId}`
        : 'Aucun';

      const demandeChanges = [];
      if (oldStatut !== dbStatut) demandeChanges.push(`Statut: ${oldStatut} -> ${dbStatut}`);
      if (oldPriorite !== dbPriorite) demandeChanges.push(`Priorite: ${oldPriorite} -> ${dbPriorite}`);
      if (oldResponsableId !== selectedResponsableId) demandeChanges.push(`Responsable: ${oldRespName} -> ${newRespName}`);
      if (newDescriptionInterne && oldDescriptionInterne !== newDescriptionInterne) {
        demandeChanges.push(`Description interne: ${newDescriptionInterne}`);
      }

      const addedMembers = newEquipeIds.filter((id) => !oldEquipeIds.includes(id));
      const removedMembers = oldEquipeIds.filter((id) => !newEquipeIds.includes(id));
      const equipeNames = selectedTeamIds.map((id) => userNameById.get(id) || `Utilisateur ${id}`);
      const equipeInfo = `Equipe: ${equipeNames.length ? equipeNames.join(', ') : 'Aucun membre'}`;
      const demandeChangesText = demandeChanges.join(' | ') || 'Mise a jour effectuee.';

      const concernedUsers = [
        clientId,
        selectedResponsableId,
        previousResponsableId,
        ...oldEquipeIds,
        ...selectedTeamIds,
      ].filter((id) => id);

      const entries = [];
      [...new Set(concernedUsers)].forEach((userId) => {
        const role = userRoleById.get(userId) || '';
        const isEmployee = ['agent', 'responsable', 'administrateur'].includes(role);
        let message = `${baseContext}. Modifie par ${modifierName}. `;

        if (userId === clientId) {
          message += `Responsable: ${newRespName}. Modifications: ${demandeChangesText}`;
        } else if (isEmployee) {
          message += `Responsable: ${newRespName}. Modifications: ${demandeChangesText}. ${equipeInfo}`;
          if (addedMembers.includes(userId)) {
            message += ' Vous avez ete ajoute a cette equipe.';
          } else if (removedMembers.includes(userId)) {
            message += ' Vous avez ete retire de cette equipe.';
          }
        } else {
          message += `Responsable: ${newRespName}. Modifications: ${demandeChangesText}`;
        }

        entries.push({
          userId,
          message,
          meta: {
            title: `Demande #${demande.DemandeID}`,
            type: dbStatut === 'Cloturée' ? 'success' : dbStatut === 'En attente' ? 'warning' : 'info',
            demandeId: demande.DemandeID,
            statut: dbStatut,
            priorite: dbPriorite,
            modifiedBy: modifierId || null,
            modifiedByName: modifierName,
          },
        });
      });

      try {
        await addNotifications(entries);
      } catch (notifErr) {
        console.error('Erreur envoi notifications :', notifErr);
      }

      alert('Demande mise a jour.');
      onClose();
      refresh?.();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || 'Erreur lors de la mise a jour de la demande.');
    }
  };

  const nonClientUsers = users.filter((u) => normalize(u.Roles) !== 'client');
  const serviceTeamSet = new Set(serviceTeamIds.map((id) => Number(id)).filter(Boolean));
  const serviceTeamUsers = nonClientUsers.filter((u) => serviceTeamSet.has(Number(u.UtilisateurID)));

  const toggleMember = (id) => {
    if (!serviceTeamSet.has(Number(id))) return;
    if (equipe.includes(id)) {
      setEquipe(equipe.filter((u) => u !== id));
    } else {
      setEquipe([...equipe, id]);
    }
  };

  if (!demande) return null;

  const actionValue =
    demande.Action_D ||
    demande.action ||
    demande.Action ||
    demande.action_d ||
    demande.typeAction ||
    demande.TypeAction ||
    '';
  const rawPieceJointeUrl =
    demande.PieceJointeUrl ||
    demande.pieceJointeUrl ||
    demande.PieceJointe ||
    demande.PieceJointe_D ||
    demande.pieceJointe ||
    '';
  const pieceJointeUrl = (() => {
    if (!rawPieceJointeUrl) return '';

    if (/^https?:\/\//i.test(rawPieceJointeUrl)) {
      return rawPieceJointeUrl;
    }

    if (rawPieceJointeUrl.startsWith('/uploads/')) {
      if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        return `http://localhost:4000${rawPieceJointeUrl}`;
      }
      return rawPieceJointeUrl;
    }

    return rawPieceJointeUrl;
  })();
  const attachmentFileName = pieceJointeUrl
    ? decodeURIComponent(pieceJointeUrl.split('?')[0].split('#')[0].split('/').pop() || 'piece-jointe')
    : 'piece-jointe';

  const handleDownloadAttachment = async () => {
    if (!pieceJointeUrl) return;
    setIsDownloadingAttachment(true);
    try {
      const response = await axios.get(pieceJointeUrl, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = attachmentFileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Erreur telechargement piece jointe :', err);
      alert('Impossible de telecharger la piece jointe.');
    } finally {
      setIsDownloadingAttachment(false);
    }
  };

  const actionLabel = actionValue || 'Non definie';

  return (
    <Modal show={show} onHide={onClose} centered size="lg" backdrop="static" style={{ zIndex: 2000 }}>
      <Modal.Header closeButton>
        <Modal.Title>Details de la demande</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Row className="mb-3">
          <Col md={6}>
            <p><strong>Client :</strong> {demande.Entreprise}</p>
            <p><strong>Titre :</strong> {demande.Titre}</p>
            <p className="mb-0">
              <strong>Action :</strong>{' '}
              <span className={`badge bg-${normalize(actionLabel) === 'devis' ? 'info' : normalize(actionLabel) === 'intervention' ? 'dark' : 'secondary'}`}>
                {actionLabel}
              </span>
            </p>
          </Col>

          <Col md={6}>
            <Form.Group className="mb-2">
              <Form.Label>Responsable</Form.Label>
              <Form.Select
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
              >
                <option value="">Choisir responsable</option>
                {responsables.map((r) => (
                  <option key={r.UtilisateurID} value={r.UtilisateurID}>
                    {r.Nom_U}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-2">
              <Form.Label>Priorite</Form.Label>
              <Form.Select
                value={priorite}
                onChange={(e) => setPriorite(e.target.value)}
              >
                <option>Faible</option>
                <option>Moyen</option>
                <option>Forte</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        <Form.Group className="mb-3">
          <Form.Label>Statut</Form.Label>
          <Form.Select
            value={statut}
            onChange={(e) => setStatut(e.target.value)}
          >
            <option>Nouvelle</option>
            <option>En cours</option>
            <option>En attente</option>
            <option>Cloturée</option>
          </Form.Select>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Description interne (resolution)</Form.Label>
          <Form.Control
            as="textarea"
            rows={4}
            value={descriptionInterne}
            onChange={(e) => setDescriptionInterne(e.target.value)}
            disabled={!isClosed && !isPending}
            placeholder={
              isClosed || isPending
                ? 'Expliquez la mise a jour interne...'
                : 'Disponible uniquement quand la demande est en attente ou cloturee'
            }
          />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Membres de l'equipe (service concerne)</Form.Label>
          <div className="d-flex flex-wrap">
            {serviceTeamUsers.map((u) => (
              <Form.Check
                key={u.UtilisateurID}
                type="checkbox"
                label={`${u.Nom_U} ${u.Prenom_U || ''}`.trim()}
                checked={equipe.includes(u.UtilisateurID)}
                onChange={() => toggleMember(u.UtilisateurID)}
                className="me-3"
              />
            ))}
            {serviceTeamUsers.length === 0 && (
              <div className="text-muted">Aucun membre trouve dans le service concerne.</div>
            )}
          </div>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Description du client</Form.Label>
          <Form.Control as="textarea" rows={3} value={demande.CommentaireClient || ''} disabled />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Piece jointe</Form.Label>
          {pieceJointeUrl ? (
            <div>
              <Button
                variant="outline-primary"
                size="sm"
                onClick={handleDownloadAttachment}
                disabled={isDownloadingAttachment}
              >
                {isDownloadingAttachment ? 'Telechargement...' : 'Telecharger la piece jointe'}
              </Button>
            </div>
          ) : (
            <div className="text-muted">Aucune piece jointe</div>
          )}
        </Form.Group>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Fermer</Button>
        <Button variant="primary" onClick={handleSave}>Enregistrer</Button>
      </Modal.Footer>
    </Modal>
  );
};

export default Pagemodale;
