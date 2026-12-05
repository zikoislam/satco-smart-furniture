'use client';
export const dynamic = 'force-dynamic';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eraser,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';

interface AssignedJob {
  installationJobId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  scheduledDate: string;
  timeSlot: string;
  district: string;
  buildingNumber: string;
  status: string;
  scopeSummary?: string;
}

const OFFLINE_QUEUE_KEY = 'satco_installer_offline_queue';
const CACHED_JOBS_KEY = 'satco_cached_installer_jobs';

const DEMO_JOBS: AssignedJob[] = [
  {
    installationJobId: 'job-ryd-101',
    orderNumber: 'SAT-2026-0418',
    customerName: 'Fahad Al-Qahtani (Villa)',
    customerPhone: '+966504128890',
    scheduledDate: 'Today',
    timeSlot: '09:30 AM – 12:30 PM',
    district: 'Al Olaya, Riyadh',
    buildingNumber: 'Villa 14, King Fahd Rd',
    status: 'IN_PROGRESS',
    scopeSummary: 'Artificial Marble TV Wall + Fluted WPC Cladding (38 m²)',
  },
  {
    installationJobId: 'job-jed-102',
    orderNumber: 'SAT-2026-0421',
    customerName: 'Al-Rawdah Boutique Hotel',
    customerPhone: '+966558391024',
    scheduledDate: 'Today',
    timeSlot: '02:00 PM – 05:30 PM',
    district: 'Al Rawdah, Jeddah',
    buildingNumber: 'Suite 401–404, Prince Sultan St',
    status: 'ASSIGNED',
    scopeSummary: 'Backlit Onyx Reception Counter + Formica Wardrobe Panels',
  },
  {
    installationJobId: 'job-dmm-103',
    orderNumber: 'SAT-2026-0425',
    customerName: 'Najd Engineering Office',
    customerPhone: '+966531904412',
    scheduledDate: 'Tomorrow',
    timeSlot: '10:00 AM – 01:00 PM',
    district: 'Al Faisaliyah, Dammam',
    buildingNumber: 'Floor 3, Tower B, King Saud Rd',
    status: 'ASSIGNED',
    scopeSummary: 'Executive Acoustic Wall Cladding & Custom Conference Table',
  },
];

const CHECKLIST_ITEMS = [
  { id: 'inspect', label: 'Material & hardware inspection against BOM' },
  { id: 'align', label: 'Laser leveling & wall-cladding / cabinet alignment' },
  { id: 'finish', label: 'Edge-banding, silicone sealant & LED driver test' },
  { id: 'cleanup', label: 'Site cleanup, protective film removal & client walkthrough' },
];

export default function InstallerPwaPage() {
  const [jobs, setJobs] = useState<AssignedJob[]>(DEMO_JOBS);
  const [selectedJobId, setSelectedJobId] = useState<string>(DEMO_JOBS[0].installationJobId);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [checkedIn, setCheckedIn] = useState<boolean>(false);
  const [checkInTime, setCheckInTime] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    inspect: true,
    align: false,
    finish: false,
    cleanup: false,
  });
  const [photos, setPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=400&auto=format&fit=crop&q=80',
  ]);
  const [notes, setNotes] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 24.7136,
    lng: 46.6753,
  });
  const [isOffline, setIsOffline] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasSignedRef = useRef(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const existingQueue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]');
    setQueuedCount(Array.isArray(existingQueue) ? existingQueue.length : 0);

    const token = localStorage.getItem('satco_access_token');
    if (token && navigator.onLine) {
      fetch('/api/v1/installations/assigned', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.data?.jobs?.length > 0) {
            setJobs(json.data.jobs);
            setIsDemoMode(false);
            localStorage.setItem(CACHED_JOBS_KEY, JSON.stringify(json.data.jobs));
            setSelectedJobId(json.data.jobs[0].installationJobId);
          }
        })
        .catch(() => {
          const cached = localStorage.getItem(CACHED_JOBS_KEY);
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setJobs(parsed);
              setSelectedJobId(parsed[0].installationJobId);
            }
          }
        });
    } else {
      const cached = localStorage.getItem(CACHED_JOBS_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setJobs(parsed);
          setSelectedJobId(parsed[0].installationJobId);
        }
      }
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const selectedJob = jobs.find((j) => j.installationJobId === selectedJobId) ?? jobs[0];
  const completedChecklistCount = Object.values(checklist).filter(Boolean).length;

  function captureGps() {
    if (!navigator.geolocation) {
      setStatusMessage('Geolocation is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatusMessage(
          `GPS locked: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
        );
      },
      () => {
        setStatusMessage('Using default Riyadh site coordinates (GPS permission denied).');
      }
    );
  }

  function handleToggleCheckIn() {
    const next = !checkedIn;
    setCheckedIn(next);
    if (next) {
      setCheckInTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      captureGps();
    } else {
      setCheckInTime(null);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = true;
    hasSignedRef.current = true;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1c1917';
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  function handlePointerUp() {
    drawingRef.current = false;
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasSignedRef.current = false;
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleSyncQueue() {
    const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]');
    if (!Array.isArray(queue) || queue.length === 0) return;
    const token = localStorage.getItem('satco_access_token') ?? '';
    if (!token) {
      setStatusMessage('Sign in as technician to sync queued handovers to server.');
      return;
    }
    let synced = 0;
    for (const item of queue) {
      const res = await fetch(`/api/v1/installations/${item.jobId}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) synced += 1;
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, '[]');
    setQueuedCount(0);
    setStatusMessage(`Synced ${synced} offline handover(s) to SATCO server.`);
  }

  async function handleCompleteHandover() {
    if (!selectedJobId) return;
    setSubmitting(true);
    setStatusMessage(null);

    const signDataUrl =
      canvasRef.current?.toDataURL('image/png') ?? 'data:image/png;base64,iVBORw0KGgo=';

    const payload = {
      customerSignDataUrl: signDataUrl,
      completionPhotos: photos.length > 0 ? photos : ['https://satco-assets.sa/installations/handover-1.jpg'],
      latitude: coords.lat,
      longitude: coords.lng,
      technicianNotes:
        notes ||
        `Installed & calibrated on site (${completedChecklistCount}/${CHECKLIST_ITEMS.length} checks).`,
    };

    const token = localStorage.getItem('satco_access_token') ?? '';

    if (!navigator.onLine || !token || isDemoMode) {
      if (!navigator.onLine) {
        const existing = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]');
        existing.push({ jobId: selectedJobId, payload });
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(existing));
        setQueuedCount(existing.length);
      }
      setJobs((prev) =>
        prev.map((j) =>
          j.installationJobId === selectedJobId ? { ...j, status: 'COMPLETED' } : j
        )
      );
      setStatusMessage(
        !navigator.onLine
          ? 'Offline: Handover queued locally and will sync when online.'
          : `Handover recorded for ${selectedJob?.orderNumber} (Demo/Field Preview). Milestone 3 unlocked.`
      );
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch(`/api/v1/installations/${selectedJobId}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (res.ok) {
        setJobs((prev) =>
          prev.map((j) =>
            j.installationJobId === selectedJobId ? { ...j, status: 'COMPLETED' } : j
          )
        );
        setStatusMessage(
          `Handover completed! Milestone 3 due: ${json.data?.finalHandoverDueSar ?? 0} SAR`
        );
      } else {
        setStatusMessage(json.message ?? 'Failed to submit handover');
      }
    } catch {
      setStatusMessage('Network error while submitting handover.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, rgba(250, 250, 249, 0.90), rgba(245, 245, 244, 0.94)), url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1600&auto=format&fit=crop&q=80')",
      }}
    >
      <main className="mx-auto max-w-3xl px-4 py-6 pb-20">
      {/* Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-amber-400">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-stone-900">SATCO Field Installer PWA</h1>
            <p className="text-xs text-stone-500">
              {isDemoMode ? 'Field Preview Mode (Sample KSA Jobs)' : 'Live Technician Dispatch'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {queuedCount > 0 && !isOffline && (
            <button
              type="button"
              onClick={handleSyncQueue}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-200"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync ({queuedCount})
            </button>
          )}
          {isOffline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
              <WifiOff className="h-3.5 w-3.5" /> Offline Mode
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Wifi className="h-3.5 w-3.5" /> Online
            </span>
          )}
        </div>
      </header>

      <div className="space-y-5">
        {/* Technician Shift Attendance */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center gap-3">
            <UserCheck className="h-5 w-5 text-stone-700" />
            <div>
              <p className="text-xs font-semibold text-stone-900">
                Technician Shift Attendance
              </p>
              <p className="text-xs text-stone-500">
                {checkedIn
                  ? `Checked in at ${checkInTime} • GPS ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                  : 'Check in upon arriving at the Riyadh / Jeddah / Dammam site'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleCheckIn}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              checkedIn
                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                : 'bg-stone-900 text-white hover:bg-stone-800'
            }`}
          >
            {checkedIn ? 'Checked In ✓' : 'Check In at Site'}
          </button>
        </section>

        {/* Assigned Job Selector + Details Card */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-stone-600">
              Assigned Installation Jobs ({jobs.length})
            </label>
            {selectedJob && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  selectedJob.status === 'COMPLETED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : selectedJob.status === 'IN_PROGRESS'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-stone-100 text-stone-700'
                }`}
              >
                {selectedJob.status}
              </span>
            )}
          </div>

          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="mb-4 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-sm font-medium text-stone-900"
          >
            {jobs.map((j) => (
              <option key={j.installationJobId} value={j.installationJobId}>
                {j.orderNumber} — {j.customerName} ({j.district})
              </option>
            ))}
          </select>

          {selectedJob && (
            <div className="rounded-xl bg-stone-50 p-3.5 text-xs text-stone-700">
              <div className="grid gap-2 sm:grid-cols-2">
                <p>
                  <span className="font-semibold text-stone-900">Location:</span>{' '}
                  {selectedJob.buildingNumber}, {selectedJob.district}
                </p>
                <p className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-stone-500" />
                  <span className="font-semibold text-stone-900">{selectedJob.scheduledDate}:</span>{' '}
                  {selectedJob.timeSlot}
                </p>
              </div>
              {selectedJob.scopeSummary && (
                <p className="mt-2 text-stone-600">
                  <span className="font-semibold text-stone-900">Scope:</span>{' '}
                  {selectedJob.scopeSummary}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={`tel:${selectedJob.customerPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-800 hover:bg-stone-100"
                >
                  <Phone className="h-3.5 w-3.5" /> Call Client
                </a>
                <a
                  href={`https://wa.me/${selectedJob.customerPhone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
                <a
                  href={`https://maps.google.com/?q=${encodeURIComponent(
                    `${selectedJob.buildingNumber}, ${selectedJob.district}, Saudi Arabia`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-medium text-stone-800 hover:bg-stone-100"
                >
                  <Navigation className="h-3.5 w-3.5" /> Navigate
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Installation & Calibration Checklist */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-stone-700" />
              <span className="text-xs font-semibold text-stone-800">
                On-Site Quality Checklist
              </span>
            </div>
            <span className="text-xs font-semibold text-stone-500">
              {completedChecklistCount}/{CHECKLIST_ITEMS.length} Done
            </span>
          </div>
          <div className="space-y-2">
            {CHECKLIST_ITEMS.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-stone-100 bg-stone-50 px-3 py-2 text-xs text-stone-800 hover:bg-stone-100"
              >
                <input
                  type="checkbox"
                  checked={!!checklist[item.id]}
                  onChange={(e) =>
                    setChecklist((prev) => ({ ...prev, [item.id]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-stone-300 text-stone-900"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Site Completion Photos */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-800">
              Completion Photos ({photos.length})
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-200">
              <Camera className="h-3.5 w-3.5" /> Add Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((src, idx) => (
              <img
                key={idx}
                src={src}
                alt={`Completion ${idx + 1}`}
                className="h-20 w-24 shrink-0 rounded-xl border border-stone-200 object-cover"
              />
            ))}
          </div>
        </section>

        {/* Customer Digital Signature + Notes */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-800">
              Customer Digital Signature
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={captureGps}
                className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-stone-900"
              >
                <MapPin className="h-3.5 w-3.5" />
                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </button>
              <button
                type="button"
                onClick={clearSignature}
                className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-900"
              >
                <Eraser className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={560}
            height={160}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full touch-none rounded-xl border border-dashed border-stone-300 bg-stone-50"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Technician handover notes (e.g., marble joints sealed, client approved)..."
            rows={2}
            className="mt-3 w-full rounded-xl border border-stone-300 p-2.5 text-sm"
          />
        </section>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!selectedJobId || submitting}
          onClick={handleCompleteHandover}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-stone-800 disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting
            ? 'Submitting Handover...'
            : 'Submit Digital Handover & Unlock Milestone 3'}
        </button>
      </div>
    </main>
    </div>
  );
}
