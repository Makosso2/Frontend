import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Cell,
} from 'recharts';
import api from '../../api/client';

const normalize = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const isClosedStatus = (status) => normalize(status).includes('clotur');
const resolveDemandeId = (item) =>
  Number(item?.DemandeID || item?.demandeId || item?.ID || item?.id || 0);

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDuration = (ms) => {
  const totalHours = Math.max(0, Math.round(Number(ms || 0) / (1000 * 60 * 60)));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (!days) return `${hours} h`;
  if (!hours) return `${days} j`;
  return `${days} j ${hours} h`;
};

const getStartDate = (item) =>
  toDate(
    item?.DateDebut_D ||
      item?.dateDebut ||
      item?.DateDebut ||
      item?.Date_D ||
      item?.DateDemande ||
      item?.date ||
      item?.createdAt
  );

const getEndDate = (item) =>
  toDate(
    item?.DateFin_D ||
      item?.dateFin ||
      item?.DateFin ||
      item?.dateFin ||
      item?.DateCloture_D ||
      item?.DateCloture ||
      item?.dateCloture ||
      item?.DateResolution ||
      item?.Date_MAJ ||
      item?.DateMaj_D ||
      item?.resolvedAt ||
      item?.updated_at ||
      item?.updatedAt
  );

const RequestDurationStats = () => {
  const [demandes, setDemandes] = useState([]);

  const [authContext] = useState(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return { userId: 0, role: '' };
    try {
      const user = JSON.parse(raw);
      return {
        userId: Number(user?.UtilisateurID || user?.id || 0),
        role: user?.role || '',
      };
    } catch {
      return { userId: 0, role: '' };
    }
  });

  useEffect(() => {
    const fetchDemandes = async () => {
      try {
        const params = { userId: authContext.userId, role: authContext.role };
        const [baseRes, entrepriseRes] = await Promise.all([
          api.get('/api/demande', { params }).catch(() => ({ data: [] })),
          api.get('/api/requery/demandes/entreprise', { params }).catch(() => ({ data: [] })),
        ]);

        const byId = new Map();
        const append = (list) => {
          (Array.isArray(list) ? list : []).forEach((item) => {
            const id = resolveDemandeId(item);
            if (!id) return;
            const current = byId.get(id) || {};
            byId.set(id, { ...current, ...item });
          });
        };

        append(baseRes.data);
        append(entrepriseRes.data);
        setDemandes(Array.from(byId.values()));
      } catch (err) {
        console.error('Erreur recuperation duree demandes :', err);
        setDemandes([]);
      }
    };

    fetchDemandes();
  }, [authContext.role, authContext.userId]);

  const stats = useMemo(() => {
    const entries = demandes
      .map((item) => {
        const start = getStartDate(item);
        const end = getEndDate(item);
        const status = item?.Statut || item?.statut;
        if (!start || !end) return null;
        if (!isClosedStatus(status) && !end) return null;
        const durationMs = end.getTime() - start.getTime();
        if (durationMs < 0) return null;
        return {
          durationMs,
          durationDays: durationMs / (1000 * 60 * 60 * 24),
          end,
        };
      })
      .filter(Boolean);

    if (!entries.length) {
      return {
        hasData: false,
        kpis: [],
        distribution: [],
        trend: [],
      };
    }

    const sortedMs = entries.map((e) => e.durationMs).sort((a, b) => a - b);
    const count = sortedMs.length;
    const sumMs = sortedMs.reduce((acc, value) => acc + value, 0);
    const mid = Math.floor(count / 2);
    const medianMs =
      count % 2 === 0
        ? Math.round((sortedMs[mid - 1] + sortedMs[mid]) / 2)
        : sortedMs[mid];
    const p90Ms = sortedMs[Math.max(0, Math.ceil(count * 0.9) - 1)];
    const within3Days = entries.filter((e) => e.durationDays <= 3).length;
    const sla3Days = Math.round((within3Days / count) * 100);

    const bucketDefs = [
      { label: '<1j', min: 0, max: 1, color: '#0d6efd' },
      { label: '1-3j', min: 1, max: 3, color: '#20c997' },
      { label: '3-7j', min: 3, max: 7, color: '#ffc107' },
      { label: '7-14j', min: 7, max: 14, color: '#fd7e14' },
      { label: '>14j', min: 14, max: Number.POSITIVE_INFINITY, color: '#dc3545' },
    ];
    const distribution = bucketDefs.map((bucket) => {
      const value = entries.filter((e) => e.durationDays >= bucket.min && e.durationDays < bucket.max).length;
      return { bucket: bucket.label, value, color: bucket.color };
    });

    const monthlyMap = new Map();
    entries.forEach((entry) => {
      const key = `${entry.end.getFullYear()}-${String(entry.end.getMonth() + 1).padStart(2, '0')}`;
      const current = monthlyMap.get(key) || { totalDays: 0, count: 0 };
      monthlyMap.set(key, { totalDays: current.totalDays + entry.durationDays, count: current.count + 1 });
    });
    const trend = [...monthlyMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, payload]) => ({
        month,
        avgDays: Number((payload.totalDays / payload.count).toFixed(1)),
        count: payload.count,
      }));

    return {
      hasData: true,
      kpis: [
        { label: 'Moyenne', value: formatDuration(Math.round(sumMs / count)) },
        { label: 'Mediane', value: formatDuration(medianMs) },
        { label: 'P90', value: formatDuration(p90Ms) },
        { label: 'SLA <= 3j', value: `${sla3Days}%` },
        { label: 'Demandes calculees', value: String(count) },
      ],
      distribution,
      trend,
    };
  }, [demandes]);

  return (
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="fw-semibold text-uppercase small">Temps de traitement des demandes</div>
          <small className="text-muted">Duree = dateFin - dateDebut</small>
        </div>

        {!stats.hasData ? (
          <div className="text-muted small border rounded p-3">Pas de donnees exploitables (dateDebut/dateFin).</div>
        ) : (
          <>
            <div className="row g-2 mb-3">
              {stats.kpis.map((item) => (
                <div className="col-6 col-md-4 col-lg" key={item.label}>
                  <div className="border rounded p-2 h-100">
                    <div className="small text-muted">{item.label}</div>
                    <div className="fw-semibold">{item.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="row g-3">
              <div className="col-lg-6">
                <div className="small text-muted mb-1">Distribution des delais</div>
                <div style={{ height: 240 }}>
                  <ResponsiveContainer>
                    <BarChart data={stats.distribution}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="bucket" />
                      <YAxis allowDecimals={false} />
                      <Tooltip formatter={(value) => [`${value}`, 'Demandes']} />
                      <Bar dataKey="value">
                        {stats.distribution.map((entry) => (
                          <Cell key={entry.bucket} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="small text-muted mb-1">Tendance mensuelle (moyenne en jours)</div>
                <div style={{ height: 240 }}>
                  <ResponsiveContainer>
                    <LineChart data={stats.trend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip formatter={(value) => [`${value} j`, 'Moyenne']} />
                      <Line type="monotone" dataKey="avgDays" stroke="#0d6efd" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RequestDurationStats;
