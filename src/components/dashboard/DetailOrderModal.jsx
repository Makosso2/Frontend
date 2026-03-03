import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Button, Badge, Form } from 'react-bootstrap';
import { Paperclip, Calendar3, InfoCircle, Eye, Download, XCircle, Trash } from 'react-bootstrap-icons';
import api from '../../api/client';
import { showNotification } from '../common/NotificationToast';

const EMPLOYEE_ROLE_KEYS = new Set(['agent', 'responsable', 'administrateur', 'admin']);
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx']);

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

const normalizeRole = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const isEmployeeRole = (role) => EMPLOYEE_ROLE_KEYS.has(normalizeRole(role));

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

const extractAttachments = (item, fallbackOrigin = 'client') => {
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

const resolveDemandeId = (source) =>
  Number(
    source?.DemandeID ||
    source?.demandeId ||
    source?.demandeID ||
    source?.ID ||
    source?.id ||
    0
  );

const DetailOrderModal = ({ show, handleClose, order }) => {
  const [attachments, setAttachments] = useState([]);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [downloadingAttachmentUrl, setDownloadingAttachmentUrl] = useState('');
  const [deletingAttachmentUrl, setDeletingAttachmentUrl] = useState('');
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const uploadInputRef = useRef(null);
  const currentUserRole = useMemo(() => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return user?.role || '';
    } catch {
      return '';
    }
  }, []);

  useEffect(() => {
    if (!show || !order) return;
    const fallbackOrigin = isEmployeeRole(currentUserRole) ? 'employee' : 'client';
    setAttachments(extractAttachments(order, fallbackOrigin));
    setUploadFiles([]);
  }, [show, order, currentUserRole]);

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
    const demandeId = resolveDemandeId(order);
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

    const user = (() => {
      try {
        return JSON.parse(localStorage.getItem('user') || '{}');
      } catch {
        return {};
      }
    })();
    const userId = Number(user?.id || user?.ClientID || user?.UtilisateurID || 0);
    const role = user?.role || '';

    setIsUploading(true);
    try {
      for (const file of uploadFiles) {
        const payload = new FormData();
        payload.append('pieceJointe', file);
        await api.put(`/api/demande/${demandeId}`, payload, { params: { userId, role } });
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
      setIsUploading(false);
      return;
    }

    try {
      const updated = await api.get(`/api/requery/demande/${demandeId}`, {
        params: { userId, role },
      });
      const updatedDemande = updated.data?.demande || updated.data || {};
      setAttachments(extractAttachments(updatedDemande, isEmployeeRole(role) ? 'employee' : 'client'));
    } catch {
      // If details reload fails, keep current list.
    }

    setUploadFiles([]);
    showNotification('Pieces jointes ajoutees avec succes.', 'success');
    setIsUploading(false);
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

  const reloadAttachments = async ({ demandeId, userId, role }) => {
    try {
      const updated = await api.get(`/api/requery/demande/${demandeId}`, {
        params: { userId, role },
      });
      const updatedDemande = updated.data?.demande || updated.data || {};
      const next = extractAttachments(updatedDemande, isEmployeeRole(role) ? 'employee' : 'client');
      setAttachments(next);
      return next;
    } catch {
      // Ignore refresh failures.
      return attachments;
    }
  };

  const handleDeleteAttachment = async (url) => {
    if (!url) return;
    const demandeId = resolveDemandeId(order);
    if (!demandeId) {
      showNotification('Demande invalide.', 'danger');
      return;
    }
    if (!window.confirm('Supprimer cette piece jointe ?')) return;

    const user = (() => {
      try {
        return JSON.parse(localStorage.getItem('user') || '{}');
      } catch {
        return {};
      }
    })();
    const userId = Number(user?.id || user?.ClientID || user?.UtilisateurID || 0);
    const role = user?.role || '';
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

    const attempts = [
      { url: `/api/demande/${demandeId}/piece-jointe`, params: { userId, role }, data: payload },
      { url: `/api/demande/${demandeId}/pieces-jointes`, params: { userId, role }, data: payload },
      { url: `/api/demande/${demandeId}/attachments`, params: { userId, role }, data: payload },
      { url: `/api/requery/demande/${demandeId}/piece-jointe`, params: { userId, role }, data: payload },
      { url: `/api/requery/demande/${demandeId}/pieces-jointes`, params: { userId, role }, data: payload },
      { url: `/api/requery/demande/${demandeId}/attachments`, params: { userId, role }, data: payload },
    ];

    setDeletingAttachmentUrl(url);
    let deleted = false;
    let lastError = null;

    for (const attempt of attempts) {
      try {
        await api.delete(attempt.url, {
          params: { ...attempt.params, pieceJointeUrl: url, url },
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

    const refreshed = await reloadAttachments({ demandeId, userId, role });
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

  const isEmployeeViewer = isEmployeeRole(currentUserRole);
  const sentAttachments = attachments.filter((item) =>
    isEmployeeViewer ? item.origin === 'employee' : item.origin === 'client'
  );
  const receivedAttachments = attachments.filter((item) =>
    isEmployeeViewer ? item.origin === 'client' : item.origin === 'employee'
  );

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
          <strong>Pieces jointes :</strong>
          <div className="mt-2">
            <div className="mb-2">
              <Badge bg="success">Envoyees</Badge>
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
                <span className="text-muted">Aucune piece jointe envoyee</span>
              )}
            </div>

            <div className="mt-3 mb-2">
              <Badge bg="warning" text="dark">Recues</Badge>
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
                <span className="text-muted">Aucune piece jointe recue</span>
              )}
            </div>
          </div>
        </div>

        <div className="mb-3">
          <strong>Ajouter des pieces jointes :</strong>
          <div
            className="border rounded p-3 mb-2 bg-light"
            role="button"
            onClick={() => uploadInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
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
            className="mt-2"
            type="file"
            multiple
            onChange={handleSelectUploadFiles}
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
            disabled={isUploading || !uploadFiles.length}
          >
            {isUploading ? 'Envoi...' : 'Ajouter les pieces jointes'}
          </Button>
        </div>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={handleClose}>
          Fermer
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

export default DetailOrderModal;



