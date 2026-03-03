export const normalizeRole = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const isEmployeeRole = (role) =>
  ['agent', 'responsable', 'administrateur', 'admin'].includes(normalizeRole(role));
