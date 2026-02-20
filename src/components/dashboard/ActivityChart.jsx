import React, { useEffect, useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const PERIOD_OPTIONS = [
  { value: 'day', label: 'Par jour' },
  { value: 'week', label: 'Par semaine' },
  { value: 'month', label: 'Par mois' },
];

const normalize = (value) =>
  (value || '')
    .toString()
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const toStatusKey = (rawStatus) => {
  const status = normalize(rawStatus);
  if (status.includes('cours')) return 'enCours';
  if (status.includes('attente')) return 'enAttente';
  if (status.includes('clotur')) return 'cloturees';
  return 'Nouvelle';
};

const toKeyDate = (date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getWeekStart = (date) => {
  const start = new Date(date);
  const day = start.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + offset);
  start.setHours(0, 0, 0, 0);
  return start;
};

const getWeekNumber = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
};

const formatBucket = (date, period) => {
  if (period === 'day') {
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  }

  if (period === 'week') {
    const weekStart = getWeekStart(date);
    const weekNumber = getWeekNumber(weekStart);
    return `S${weekNumber} ${weekStart.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`;
  }

  return date.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
};

const buildBuckets = (demandes, period) => {
  const buckets = new Map();

  demandes.forEach((item) => {
    const rawDate = item.DateDebut_D || item.Date_D || item.date || item.DateDemande;
    const date = rawDate ? new Date(rawDate) : null;
    if (!date || Number.isNaN(date.getTime())) return;

    let keyDate = date;
    if (period === 'week') keyDate = getWeekStart(date);
    if (period === 'month') keyDate = new Date(date.getFullYear(), date.getMonth(), 1);

    const key = toKeyDate(keyDate);
    if (!buckets.has(key)) {
      buckets.set(key, {
        keyDate,
        mois: formatBucket(keyDate, period),
        Nouvelle: 0,
        enCours: 0,
        enAttente: 0,
        cloturees: 0,
      });
    }

    const bucket = buckets.get(key);
    const statusKey = toStatusKey(item.Statut);
    bucket[statusKey] += 1;
  });

  return [...buckets.values()]
    .sort((a, b) => a.keyDate - b.keyDate)
    .map((bucket) => {
      const { keyDate: _keyDate, ...rest } = bucket;
      return rest;
    });
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-body border rounded p-3 shadow-sm small">
      <div className="fw-semibold mb-2">{label}</div>
      <div className="text-primary">Nouvelle : <strong>{payload[0]?.value || 0}</strong></div>
      <div className="text-warning">En cours : <strong>{payload[1]?.value || 0}</strong></div>
      <div className="text-danger">En attente : <strong>{payload[2]?.value || 0}</strong></div>
      <div className="text-success">Cloturees : <strong>{payload[3]?.value || 0}</strong></div>
    </div>
  );
};

const ActivityChart = () => {
  const [demandes, setDemandes] = useState([]);
  const [period, setPeriod] = useState('month');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchDemandes = async () => {
      try {
        setLoading(true);
        const raw = localStorage.getItem('user');
        const user = raw ? JSON.parse(raw) : null;
        const userId = Number(user?.UtilisateurID || user?.id || 0);
        const role = user?.role || '';
        const query = new URLSearchParams({
          userId: String(userId),
          role: String(role),
        });
        const res = await fetch(`/api/demande/?${query.toString()}`);
        const data = await res.json();
        setDemandes(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(err);
        setDemandes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchDemandes();
  }, []);

  const data = useMemo(() => buildBuckets(demandes, period), [demandes, period]);

  const total = useMemo(
    () =>
      data.reduce(
        (acc, d) => acc + d.Nouvelle + d.enCours + d.enAttente + d.cloturees,
        0
      ),
    [data]
  );

  return (
    <div className="card h-100 shadow-sm border-0">
      <div className="card-header d-flex justify-content-between align-items-center gap-3">
        <div>
          <h5 className="mb-0">Activite des operations</h5>
          <small className="text-muted">Vue dynamique</small>
        </div>

        <div className="d-flex align-items-center gap-3">
          <select
            className="form-select form-select-sm"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            style={{ minWidth: 140 }}
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="text-end">
            <small>Total</small>
            <div className="fw-bold">{total}</div>
          </div>
        </div>
      </div>

      <div className="card-body">
        <div style={{ height: 350 }}>
          <ResponsiveContainer>
            <AreaChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mois" />
              <YAxis allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="Nouvelle" stroke="#0d6efd" fill="#0d6efd" fillOpacity={0.15} />
              <Area type="monotone" dataKey="enCours" stroke="#ffc107" fill="#ffc107" fillOpacity={0.15} />
              <Area type="monotone" dataKey="enAttente" stroke="#dc3545" fill="#dc3545" fillOpacity={0.15} />
              <Area type="monotone" dataKey="cloturees" stroke="#198754" fill="#198754" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {loading && (
          <div className="text-muted small mt-2">Chargement des donnees...</div>
        )}

        <div className="d-flex justify-content-center gap-4 mt-4 small">
          <span>
            <span className="rounded-circle bg-primary d-inline-block me-2" style={{ width: 10, height: 10 }} />
            Nouvelle
          </span>
          <span>
            <span className="rounded-circle bg-warning d-inline-block me-2" style={{ width: 10, height: 10 }} />
            En cours
          </span>
          <span>
            <span className="rounded-circle bg-danger d-inline-block me-2" style={{ width: 10, height: 10 }} />
            En attente
          </span>
          <span>
            <span className="rounded-circle bg-success d-inline-block me-2" style={{ width: 10, height: 10 }} />
            Cloturees
          </span>
        </div>
      </div>
    </div>
  );
};

export default ActivityChart;
