import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Button, Form, Row, Col } from 'react-bootstrap';
import api from '../../api/client';
import { Paperclip, Eye, Download, XCircle, Trash } from 'react-bootstrap-icons';
import { addNotifications } from '../../utils/notifications';
import { showNotification } from '../common/NotificationToast';

const EMPLOYEE_ROLE_KEYS = new Set(['agent', 'responsable', 'administrateur', 'admin']);
const RESPONSABLE_ROLE_KEYS = new Set(['responsable']);
const ADMIN_ROLE_KEYS = new Set(['administrateur', 'admin']);
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx']);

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

const isEmployeeRole = (role) => EMPLOYEE_ROLE_KEYS.has(normalize(role));
const isResponsableRole = (role) => RESPONSABLE_ROLE_KEYS.has(normalize(role));
const isAdminRole = (role) => ADMIN_ROLE_KEYS.has(normalize(role));

const resolveAttachmentUrl = (rawUrl) => {
  if (!rawUrl) return '';
  const value = rawUrl.toString().trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/uploads/')) {
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `http://localhost:4000${value}`;
    }
    return value;
  }
  return value;
};

const parseAttachmentValue = (value, defaultOrigin = 'client') => {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap((entry) => parseAttachmentValue(entry, defaultOrigin));
  if (typeof value === 'object') {
    const objectRole = value.role || value.Role || value.uploadedByRole || value.uploaderRole || '';
    const objectOrigin = isEmployeeRole(objectRole) ? 'employee' : defaultOrigin;
    return parseAttachmentValue(
      value.url || value.path || value.PieceJointeUrl || value.pieceJointeUrl || value.file || '',
      objectOrigin
    );
  }
  if (typeof value !== 'string') return [];

  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      return parseAttachmentValue(JSON.parse(trimmed), defaultOrigin);
    } catch {
      return [];
    }
  }
  return [{ url: trimmed, origin: defaultOrigin }];
};

const extractAttachments = (item, fallbackOrigin = 'employee') => {
  const valuesByOrigin = [
    { origin: 'client', values: [item?.PieceJointes, item?.pieceJointes, item?.PieceJointeUrls, item?.pieceJointeUrls, item?.PieceJointeUrl, item?.pieceJointeUrl, item?.PieceJointe, item?.pieceJointe, item?.file] },
    { origin: 'employee', values: [item?.PieceJointe_D, item?.pieceJointeD, item?.PieceJointes_D, item?.pieceJointesD] },
    { origin: fallbackOrigin, values: [item?.attachments, item?.Attachments] },
  ];
  const byUrl = new Map();

  valuesByOrigin.forEach(({ origin, values }) => {
    values
      .flatMap((value) => parseAttachmentValue(value, origin))
      .forEach((entry) => {
        const resolvedUrl = resolveAttachmentUrl(entry.url);
        if (!resolvedUrl) return;
        const existing = byUrl.get(resolvedUrl);
        if (!existing || entry.origin === 'employee') {
          byUrl.set(resolvedUrl, { url: resolvedUrl, origin: entry.origin || origin });
        }
      });
  });

  return Array.from(byUrl.values());
};

const fileNameFromUrl = (url) => {
  try {
    return decodeURIComponent(url.split('?')[0].split('#')[0].split('/').pop() || 'piece-jointe');
  } catch {
    return 'piece-jointe';
  }
};

const getAttachmentPreviewType = (url) => {
  const fileName = fileNameFromUrl(url).toLowerCase();
  const ext = fileName.includes('.') ? fileName.split('.').pop() : '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx', 'xls', 'xlsx'].includes(ext)) return 'office';
  if (['txt', 'log', 'csv', 'json', 'xml', 'md'].includes(ext)) return 'text';
  return 'unknown';
};

const toAbsoluteUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  try {
    return new URL(url, window.location.origin).toString();
  } catch {
    return url;
  }
};

const getOfficePreviewUrl = (url) => {
  const absoluteUrl = toAbsoluteUrl(url);
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`;
};

const toRelativeUploadPath = (url) => {
  const absolute = toAbsoluteUrl(url);
  const marker = '/uploads/';
  const idx = absolute.toLowerCase().indexOf(marker);
  if (idx >= 0) return absolute.slice(idx);
  return url || '';
};

const normalizeAttachmentKey = (url) =>
  (toRelativeUploadPath(url) || '')
    .toString()
    .trim()
    .replace(/\\/g, '/')
    .toLowerCase();

const formatFileSize = (size) => {
  const value = Number(size || 0);
  if (!value) return '';
  if (value < 1024) return `${value} o`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} Ko`;
  return `${(value / (1024 * 1024)).toFixed(1)} Mo`;
};

const validateFiles = (files) => {
  const list = Array.isArray(files) ? files : [];
  for (const file of list) {
    const size = Number(file?.size || 0);
    if (size > MAX_FILE_SIZE) {
      return { ok: false, message: 'Fichier trop volumineux (max 10MB).' };
    }
    const name = (file?.name || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return { ok: false, message: 'Type de fichier non autorise.' };
    }
  }
  return { ok: true };
};

const Pagemodale = ({ show, onClose, demande, currentUserID, currentUserRole, refresh }) => {
  const [responsables, setResponsables] = useState([]);
  const [users, setUsers] = useState([]);
  const [serviceTeamIds, setServiceTeamIds] = useState([]);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const [downloadingAttachmentUrl, setDownloadingAttachmentUrl] = useState('');
  const [deletingAttachmentUrl, setDeletingAttachmentUrl] = useState('');
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const uploadInputRef = useRef(null);

  const [statut, setStatut] = useState(toDbStatut(demande?.Statut || 'Nouvelle'));
  const [responsable, setResponsable] = useState(demande?.ResponsableID || '');
  const [priorite, setPriorite] = useState(toDbPriorite(demande?.Priorite || 'Moyen'));
  const [descriptionInterne, setDescriptionInterne] = useState(demande?.DescriptionInterne || '');
  const [equipe, setEquipe] = useState(
    demande?.EquipeIDs ? demande.EquipeIDs.split(',').map((id) => parseInt(id, 10)).filter(Boolean) : []
  );

  useEffect(() => {
    if (!show || !demande) return;
    setUploadFiles([]);
    setAttachments(extractAttachments(demande, isEmployeeRole(currentUserRole) ? 'employee' : 'client'));
    setStatut(toDbStatut(demande?.Statut || 'Nouvelle'));
    setResponsable(demande?.ResponsableID || '');
    setPriorite(toDbPriorite(demande?.Priorite || 'Moyen'));
    setDescriptionInterne(demande?.DescriptionInterne || '');
    setEquipe(
      demande?.EquipeIDs ? demande.EquipeIDs.split(',').map((id) => parseInt(id, 10)).filter(Boolean) : []
    );
  }, [show, demande, currentUserRole]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [respRes, usersRes] = await Promise.all([
          api.get('/api/requery/responsables'),
          api.get('/api/utilisateur'),
        ]);
        setResponsables(respRes.data || []);
        setUsers(usersRes.data || []);

        const produitId = Number(demande?.ProduitID || 0);
        if (produitId) {
          try {
            const produitRes = await api.get(`/api/produit/${produitId}`);
            const serviceId = Number(produitRes.data?.ServiceID || 0);
            if (serviceId) {
              const teamRes = await api.get(`/api/services/${serviceId}/equipe`);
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
        showNotification('Erreur de chargement des utilisateurs/responsables', 'danger');
      }
    };

    if (show) {
      loadData();
    }
  }, [show, demande?.ProduitID]);

  const initialStatut = toDbStatut(demande?.Statut || 'Nouvelle');
  const isClosed = normalize(toDbStatut(statut)).includes('clotur');
  const isInitialClosed = normalize(initialStatut).includes('clotur');
  const isInitialEnCours = normalize(initialStatut) === 'en cours';
  const isCurrentEnCours = normalize(toDbStatut(statut)) === 'en cours';
  const isPending = normalize(toDbStatut(statut)) === 'en attente';
  const currentUserIdNum = Number(currentUserID || 0);
  const isCurrentUserAdmin = isAdminRole(currentUserRole);

  const handleSave = async () => {
    if (!canInteractDemande) {
      showNotification(
        "Seuls l'administrateur, le responsable du service, le responsable assigne et les membres d'equipe selectionnes peuvent modifier cette demande.",
        'warning'
      );
      return;
    }

    if (isInitialClosed) {
      showNotification('La demande est cloturee. Le statut ne peut plus etre modifie.', 'warning');
      return;
    }

    if (isInitialEnCours && normalize(toDbStatut(statut)) === 'nouvelle') {
      showNotification("Impossible de revenir a 'Nouvelle' apres passage en cours.", 'warning');
      return;
    }

    if (isCurrentEnCours && normalize(toDbStatut(statut)) === 'nouvelle') {
      showNotification("Impossible de revenir a 'Nouvelle' apres passage en cours.", 'warning');
      return;
    }

    if (responsable && !serviceResponsables.some((r) => Number(r.UtilisateurID) === Number(responsable))) {
      showNotification('Le responsable doit appartenir au service concerne.', 'warning');
      return;
    }

    if (isClosed && descriptionInterne.trim() === '') {
      showNotification('Vous devez ajouter une description de resolution.', 'warning');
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

      await api.put(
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

      showNotification('Demande mise a jour.', 'success');
      onClose();
      refresh?.();
    } catch (err) {
      console.error(err);
      showNotification(err.response?.data?.error || 'Erreur lors de la mise a jour de la demande.', 'danger');
    }
  };

  const nonClientUsers = users.filter((u) => normalize(u.Roles) !== 'client');
  const serviceTeamSet = useMemo(
    () => new Set(serviceTeamIds.map((id) => Number(id)).filter(Boolean)),
    [serviceTeamIds]
  );
  const serviceTeamUsers = useMemo(
    () => nonClientUsers.filter((u) => serviceTeamSet.has(Number(u.UtilisateurID))),
    [nonClientUsers, serviceTeamSet]
  );
  const serviceResponsables = useMemo(
    () =>
      responsables.filter((r) => {
        const uid = Number(r.UtilisateurID || 0);
        if (!serviceTeamSet.has(uid)) return false;
        const roleValue =
          users.find((u) => Number(u.UtilisateurID) === uid)?.Roles ||
          r.Roles ||
          'responsable';
        return isResponsableRole(roleValue);
      }),
    [responsables, serviceTeamSet, users]
  );
  const serviceTeamEmployees = useMemo(
    () => serviceTeamUsers.filter((u) => !isResponsableRole(u.Roles)),
    [serviceTeamUsers]
  );
  const isCurrentUserServiceResponsable = useMemo(
    () =>
      serviceResponsables.some(
        (r) => Number(r.UtilisateurID) === Number(currentUserIdNum || 0)
      ),
    [serviceResponsables, currentUserIdNum]
  );
  const selectedResponsableIdNum = Number(responsable || 0);
  const selectedEquipeIds = [...new Set(equipe.map((id) => Number(id)).filter(Boolean))];
  const authorizedUsers = new Set(
    [selectedResponsableIdNum, ...selectedEquipeIds].filter((id) => id)
  );
  const canInteractDemande =
    isCurrentUserAdmin ||
    isCurrentUserServiceResponsable ||
    authorizedUsers.has(currentUserIdNum);

  useEffect(() => {
    if (!show) return;
    const isValidResponsable = serviceResponsables.some(
      (r) => Number(r.UtilisateurID) === Number(responsable || 0)
    );
    if (!isValidResponsable) {
      setResponsable('');
    }
  }, [show, serviceResponsables, responsable]);

  const toggleMember = (id) => {
    if (!serviceTeamSet.has(Number(id))) return;
    if (equipe.includes(id)) {
      setEquipe(equipe.filter((u) => u !== id));
    } else {
      setEquipe([...equipe, id]);
    }
  };

  const handleDownloadAttachment = async (url) => {
    if (!url) return;
    setDownloadingAttachmentUrl(url);
    try {
      const response = await api.get(url, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileNameFromUrl(url);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback: open direct URL when XHR is blocked by CORS/proxy.
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingAttachmentUrl('');
    }
  };

  const handleUploadAttachments = async () => {
    if (!canInteractDemande) {
      showNotification(
        "Seuls l'administrateur, le responsable du service, le responsable assigne et les membres d'equipe selectionnes peuvent modifier cette demande.",
        'warning'
      );
      return;
    }
    const demandeId = Number(demande?.DemandeID || 0);
    if (!demandeId) {
      showNotification('Demande invalide.', 'danger');
      return;
    }
    if (!uploadFiles.length) {
      showNotification('Selectionnez au moins un fichier.', 'warning');
      return;
    }
    const filesValidation = validateFiles(uploadFiles);
    if (!filesValidation.ok) {
      showNotification(filesValidation.message, 'warning');
      return;
    }

    setIsUploadingAttachments(true);
    try {
      for (const file of uploadFiles) {
        const payload = new FormData();
        payload.append('pieceJointe', file);
        await api.put(`/api/demande/${demandeId}`, payload, {
          params: { userId: Number(currentUserID || 0), role: currentUserRole || '' },
        });
      }
    } catch (lastError) {
      console.error('Erreur upload pieces jointes :', lastError);
      showNotification(
        lastError?.response?.data?.error ||
        lastError?.response?.data?.message ||
        lastError?.message ||
        'Impossible d ajouter les pieces jointes sur cette demande.',
        'danger'
      );
      setIsUploadingAttachments(false);
      return;
    }

    try {
      const updated = await api.get(`/api/requery/demande/${demandeId}`, {
        params: { userId: Number(currentUserID || 0), role: currentUserRole || '' },
      });
      const updatedDemande = updated.data?.demande || updated.data || {};
      setAttachments(extractAttachments(updatedDemande, isEmployeeRole(currentUserRole) ? 'employee' : 'client'));
    } catch {
      // If details reload fails, keep existing list and rely on page refresh.
    }

    setUploadFiles([]);
    showNotification('Pieces jointes ajoutees avec succes.', 'success');
    refresh?.();
    setIsUploadingAttachments(false);
  };

  const reloadAttachments = async (demandeId) => {
    try {
      const updated = await api.get(`/api/requery/demande/${demandeId}`, {
        params: { userId: Number(currentUserID || 0), role: currentUserRole || '' },
      });
      const updatedDemande = updated.data?.demande || updated.data || {};
      const next = extractAttachments(updatedDemande, isEmployeeRole(currentUserRole) ? 'employee' : 'client');
      setAttachments(next);
      return next;
    } catch {
      // Ignore refresh failures.
      return attachments;
    }
  };

  const handleDeleteAttachment = async (url) => {
    if (!canInteractDemande) {
      showNotification(
        "Seuls l'administrateur, le responsable du service, le responsable assigne et les membres d'equipe selectionnes peuvent modifier cette demande.",
        'warning'
      );
      return;
    }
    if (!url) return;
    const demandeId = Number(demande?.DemandeID || 0);
    if (!demandeId) {
      showNotification('Demande invalide.', 'danger');
      return;
    }
    if (!window.confirm('Supprimer cette piece jointe ?')) return;

    const relativePath = toRelativeUploadPath(url);
    const fileName = fileNameFromUrl(url);
    const payload = {
      pieceJointeUrl: url,
      PieceJointeUrl: url,
      url,
      pieceJointePath: relativePath,
      PieceJointePath: relativePath,
      path: relativePath,
      file: fileName,
      fileName,
    };
    const baseParams = { userId: Number(currentUserID || 0), role: currentUserRole || '' };
    const attempts = [
      { url: `/api/demande/${demandeId}/piece-jointe`, params: baseParams, data: payload },
      { url: `/api/demande/${demandeId}/pieces-jointes`, params: baseParams, data: payload },
      { url: `/api/demande/${demandeId}/attachments`, params: baseParams, data: payload },
      { url: `/api/requery/demande/${demandeId}/piece-jointe`, params: baseParams, data: payload },
      { url: `/api/requery/demande/${demandeId}/pieces-jointes`, params: baseParams, data: payload },
      { url: `/api/requery/demande/${demandeId}/attachments`, params: baseParams, data: payload },
    ];

    setDeletingAttachmentUrl(url);
    let deleted = false;
    let lastError = null;

    for (const attempt of attempts) {
      try {
        await api.delete(attempt.url, {
          params: {
            ...attempt.params,
            pieceJointeUrl: url,
            PieceJointeUrl: url,
            pieceJointePath: relativePath,
            PieceJointePath: relativePath,
            path: relativePath,
            url,
            file: fileName,
            fileName,
          },
          data: attempt.data,
        });
        deleted = true;
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!deleted) {
      showNotification(
        lastError?.response?.data?.error ||
        lastError?.response?.data?.message ||
        "Impossible de supprimer cette piece jointe.",
        'danger'
      );
      setDeletingAttachmentUrl('');
      return;
    }

    const refreshed = await reloadAttachments(demandeId);
    const deletedKey = normalizeAttachmentKey(url);
    const stillExists = (refreshed || []).some(
      (item) => normalizeAttachmentKey(item?.url) === deletedKey
    );
    if (stillExists) {
      showNotification(
        "La suppression a ete acceptee par le serveur, mais la piece jointe est encore presente. Verifiez la logique backend (comparaison URL absolue/relative).",
        'danger'
      );
      setDeletingAttachmentUrl('');
      return;
    }
    showNotification('Piece jointe supprimee.', 'success');
    setDeletingAttachmentUrl('');
    refresh?.();
  };

  const handleSelectUploadFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    if (!selected.length) return;
    setUploadFiles((prev) => {
      const existing = [...prev];
      const keySet = new Set(prev.map((f) => `${f.name}-${f.size}-${f.lastModified}`));
      selected.forEach((file) => {
        const key = `${file.name}-${file.size}-${file.lastModified}`;
        if (!keySet.has(key)) {
          keySet.add(key);
          existing.push(file);
        }
      });
      return existing;
    });
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  const removeUploadFile = (indexToRemove) => {
    setUploadFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const previewUploadFile = (file) => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const previewType = getAttachmentPreviewType(file.name);
    if (previewType === 'text') {
      file.text().then((content) => {
        setPreviewAttachment({
          url: objectUrl,
          name: file.name,
          previewType,
          content: content || '',
          loading: false,
          isTempObjectUrl: true,
        });
      }).catch(() => {
        setPreviewAttachment({
          url: objectUrl,
          name: file.name,
          previewType,
          content: 'Impossible de charger l apercu du fichier local.',
          loading: false,
          isTempObjectUrl: true,
        });
      });
      return;
    }
    const localPreviewType = previewType === 'office' ? 'file' : previewType;
    setPreviewAttachment({
      url: objectUrl,
      name: file.name,
      previewType: localPreviewType,
      content: '',
      loading: false,
      isTempObjectUrl: true,
    });
  };

  const closePreview = () => {
    if (previewAttachment?.isTempObjectUrl && previewAttachment?.url) {
      URL.revokeObjectURL(previewAttachment.url);
    }
    setPreviewAttachment(null);
  };

  const handleOpenPreview = async (attachment) => {
    if (!attachment?.url) return;
    if (previewAttachment?.isTempObjectUrl && previewAttachment?.url) {
      URL.revokeObjectURL(previewAttachment.url);
    }
    const previewType = getAttachmentPreviewType(attachment.url);
    const basePreview = {
      ...attachment,
      name: fileNameFromUrl(attachment.url),
      previewType: previewType === 'unknown' ? 'file' : previewType,
      content: '',
      loading: false,
      isTempObjectUrl: false,
    };
    setPreviewAttachment(basePreview);

    if (previewType !== 'text') return;

    try {
      const response = await api.get(attachment.url, { responseType: 'text' });
      setPreviewAttachment((prev) => {
        if (!prev || prev.url !== attachment.url) return prev;
        return { ...prev, previewType: 'text', content: response.data || '', loading: false };
      });
    } catch {
      // Keep generic preview if text fetch is blocked.
      setPreviewAttachment((prev) => {
        if (!prev || prev.url !== attachment.url) return prev;
        return { ...prev, previewType: 'file', content: '' };
      });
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

  const actionLabel = actionValue || 'Non definie';
  const isEmployeeViewer = isEmployeeRole(currentUserRole);
  const sentAttachments = attachments.filter((item) =>
    isEmployeeViewer ? item.origin === 'employee' : item.origin === 'client'
  );
  const receivedAttachments = attachments.filter((item) =>
    isEmployeeViewer ? item.origin === 'client' : item.origin === 'employee'
  );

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
                disabled={!canInteractDemande}
              >
                <option value="">Choisir responsable</option>
                {serviceResponsables.map((r) => (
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
                disabled={!canInteractDemande}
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
            disabled={!canInteractDemande}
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
            disabled={!canInteractDemande || (!isClosed && !isPending)}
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
            {serviceTeamEmployees.map((u) => (
              <Form.Check
                key={u.UtilisateurID}
                type="checkbox"
                label={`${u.Nom_U} ${u.Prenom_U || ''}`.trim()}
                checked={equipe.includes(u.UtilisateurID)}
                onChange={() => toggleMember(u.UtilisateurID)}
                className="me-3"
                disabled={!canInteractDemande}
              />
            ))}
            {serviceTeamEmployees.length === 0 && (
              <div className="text-muted">Aucun membre trouve dans le service concerne.</div>
            )}
          </div>
        </Form.Group>

        {!canInteractDemande && (
          <div className="alert alert-warning py-2">
            Seuls l'administrateur, le responsable du service, le responsable assigne et les membres d'equipe selectionnes peuvent modifier cette demande.
          </div>
        )}

        <Form.Group className="mb-3">
          <Form.Label>Description du client</Form.Label>
          <Form.Control as="textarea" rows={3} value={demande.CommentaireClient || ''} disabled />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Pieces jointes</Form.Label>
          <div>
            <div className="mb-2">
              <span className="badge bg-success">Envoyees</span>
            </div>
            <div className="d-flex flex-column gap-2">
              {sentAttachments.length ? (
                sentAttachments.map((item) => (
                  <div key={item.url} className="border rounded p-2 d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-2 text-truncate">
                      <Paperclip />
                      <span className="text-truncate">{fileNameFromUrl(item.url)}</span>
                    </div>
                    <div className="d-flex gap-2">
                      <Button variant="outline-secondary" size="sm" onClick={() => handleOpenPreview(item)} title="Apercu">
                        <Eye />
                      </Button>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleDownloadAttachment(item.url)}
                        disabled={downloadingAttachmentUrl === item.url}
                        title="Telecharger"
                      >
                        {downloadingAttachmentUrl === item.url ? '...' : <Download />}
                      </Button>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => handleDeleteAttachment(item.url)}
                        disabled={deletingAttachmentUrl === item.url}
                        title="Supprimer"
                      >
                        {deletingAttachmentUrl === item.url ? '...' : <Trash />}
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-muted">Aucune piece jointe envoyee</div>
              )}
            </div>

            <div className="mt-3 mb-2">
              <span className="badge bg-warning text-dark">Recues</span>
            </div>
            <div className="d-flex flex-column gap-2">
              {receivedAttachments.length ? (
                receivedAttachments.map((item) => (
                  <div key={item.url} className="border rounded p-2 d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-2 text-truncate">
                      <Paperclip />
                      <span className="text-truncate">{fileNameFromUrl(item.url)}</span>
                    </div>
                    <div className="d-flex gap-2">
                      <Button variant="outline-secondary" size="sm" onClick={() => handleOpenPreview(item)} title="Apercu">
                        <Eye />
                      </Button>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleDownloadAttachment(item.url)}
                        disabled={downloadingAttachmentUrl === item.url}
                        title="Telecharger"
                      >
                        {downloadingAttachmentUrl === item.url ? '...' : <Download />}
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-muted">Aucune piece jointe recue</div>
              )}
            </div>
          </div>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>Ajouter des pieces jointes</Form.Label>
          <div
            className={`border rounded p-3 mb-2 ${canInteractDemande ? 'bg-light' : 'bg-body-secondary'}`}
            role="button"
            onClick={() => canInteractDemande && uploadInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (!canInteractDemande) return;
              const selected = Array.from(e.dataTransfer?.files || []);
              if (!selected.length) return;
              setUploadFiles((prev) => {
                const existing = [...prev];
                const keySet = new Set(prev.map((f) => `${f.name}-${f.size}-${f.lastModified}`));
                selected.forEach((file) => {
                  const key = `${file.name}-${file.size}-${file.lastModified}`;
                  if (!keySet.has(key)) {
                    keySet.add(key);
                    existing.push(file);
                  }
                });
                return existing;
              });
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <Paperclip />
              <span className="small">
                Glissez-deposez vos fichiers ici ou cliquez pour selectionner (comme Gmail)
              </span>
            </div>
          </div>
          <Form.Control
            ref={uploadInputRef}
            type="file"
            multiple
            onChange={handleSelectUploadFiles}
            disabled={!canInteractDemande}
            style={{ display: 'none' }}
          />
          {uploadFiles.length > 0 && (
            <div className="d-flex flex-column gap-2 mt-2">
              {uploadFiles.map((file, index) => (
                <div key={`${file.name}-${file.size}-${file.lastModified}`} className="border rounded p-2 d-flex justify-content-between align-items-center">
                  <div className="d-flex align-items-center gap-2 text-truncate">
                    <Paperclip />
                    <span className="text-truncate">{file.name}</span>
                    <small className="text-muted">{formatFileSize(file.size)}</small>
                  </div>
                  <div className="d-flex gap-2">
                    <Button variant="outline-secondary" size="sm" onClick={() => previewUploadFile(file)} title="Apercu local">
                      <Eye />
                    </Button>
                    <Button variant="outline-danger" size="sm" onClick={() => removeUploadFile(index)} title="Retirer">
                      <XCircle />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button
            className="mt-2"
            variant="outline-success"
            size="sm"
            onClick={handleUploadAttachments}
            disabled={!canInteractDemande || isUploadingAttachments || !uploadFiles.length}
          >
            {isUploadingAttachments ? 'Envoi...' : 'Ajouter les pieces jointes'}
          </Button>
        </Form.Group>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>Fermer</Button>
        <Button variant="primary" onClick={handleSave} disabled={!canInteractDemande}>
          Enregistrer
        </Button>
      </Modal.Footer>

      <Modal
        show={Boolean(previewAttachment)}
        onHide={closePreview}
        size="lg"
        centered
        style={{ zIndex: 2100 }}
      >
        <Modal.Header closeButton>
          <Modal.Title>Apercu: {previewAttachment?.name || ''}</Modal.Title>
        </Modal.Header>
        <Modal.Body>          {previewAttachment?.previewType === 'image' && (
            <img
              src={previewAttachment.url}
              alt={previewAttachment.name}
              className="img-fluid rounded border"
            />
          )}
          {previewAttachment?.previewType === 'pdf' && (
            <iframe
              title={previewAttachment.name}
              src={previewAttachment.url}
              style={{ width: '100%', minHeight: '65vh', border: 0 }}
            />
          )}
          {previewAttachment?.previewType === 'text' && (
            <pre className="p-3 border rounded bg-light mb-0" style={{ maxHeight: '65vh', overflow: 'auto' }}>
              {previewAttachment.loading ? 'Chargement...' : previewAttachment.content}
            </pre>
          )}
          {previewAttachment?.previewType === 'office' && (
            <iframe
              title={previewAttachment.name}
              src={getOfficePreviewUrl(previewAttachment.url)}
              style={{ width: '100%', minHeight: '65vh', border: 0 }}
            />
          )}
          {previewAttachment?.previewType === 'file' && (
            <iframe
              title={previewAttachment.name}
              src={previewAttachment.url || ''}
              style={{ width: '100%', minHeight: '65vh', border: 0 }}
            />
          )}
          {previewAttachment?.previewType === 'unknown' && (
            <div className="text-muted">
              Apercu non disponible pour ce type de fichier. Vous pouvez le telecharger.
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="outline-primary"
            onClick={() => previewAttachment?.url && handleDownloadAttachment(previewAttachment.url)}
            disabled={!previewAttachment?.url || previewAttachment?.isTempObjectUrl || downloadingAttachmentUrl === previewAttachment?.url}
          >
            {previewAttachment?.isTempObjectUrl ? 'Fichier local' : downloadingAttachmentUrl === previewAttachment?.url ? 'Telechargement...' : 'Telecharger'}
          </Button>
          <Button variant="secondary" onClick={closePreview}>
            Fermer
          </Button>
        </Modal.Footer>
      </Modal>
    </Modal>
  );
};

export default Pagemodale;



