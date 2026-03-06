import React, { useMemo, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, Popup, Circle } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Pie, Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js'
import { INCIDENTS } from './data/incidents'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

const IITB_CENTER = [19.132, 72.914] // approx IIT Bombay

const LOCATIONS = [
  { name: 'Main Building', coords: [19.1335, 72.913] },
  { name: 'Central Library', coords: [19.1322, 72.9138] },
  { name: 'Hostel 10', coords: [19.1315, 72.916] },
  { name: 'Hostel 11', coords: [19.131, 72.9172] },
  { name: 'Hostel 15 (Girls Hostel)', coords: [19.1299, 72.9175] },
  { name: 'Hostel 16', coords: [19.13, 72.9185] },
  { name: 'Student Activity Centre (SAC)', coords: [19.1332, 72.92] },
  { name: 'Convocation Hall', coords: [19.1339, 72.9115] },
  { name: 'Market Area', coords: [19.1325, 72.9155] },
  { name: 'Main Gate', coords: [19.1337, 72.911] },
  { name: 'Powai Lake Path', coords: [19.1292, 72.9152] },
]

const findLocationCoords = (name) => LOCATIONS.find((l) => l.name === name)?.coords

function computeWomenPresenceIndex(total, women) {
  if (!total || total === 0) return 0
  return women / total
}

function classifyWomenPresence(index) {
  if (index >= 0.5) return { label: 'High women presence', color: 'green' }
  if (index >= 0.25) return { label: 'Balanced presence', color: 'yellow' }
  return { label: 'Low women presence', color: 'red' }
}

function computeSafetyScore({
  lighting,
  pastIncidents,
  security,
  hour,
  crowd,
  occupancyLevel,
  womenPresenceIndex,
}) {
  let score = 5

  if (lighting === 'Good') score += 2
  if (lighting === 'Moderate') score += 1
  if (lighting === 'Poor') score -= 2

  if (pastIncidents > 10) score -= 3
  else if (pastIncidents > 5) score -= 2
  else if (pastIncidents > 0) score -= 1

  if (security === 'Patrol') score += 2
  else if (security === 'Visible') score += 1
  else if (security === 'None') score -= 2

  if (hour >= 20 || hour < 6) score -= 2

  if (crowd === 'High' || occupancyLevel === 'High') score += 2
  else if (crowd === 'Medium' || occupancyLevel === 'Medium') score += 1
  else score -= 1

  if (womenPresenceIndex >= 0.5) score += 2
  else if (womenPresenceIndex >= 0.25) score += 1
  else score -= 1

  const clamped = Math.max(1, Math.min(10, Math.round(score)))

  let riskLevel = 'Moderate'
  if (clamped <= 3) riskLevel = 'High Risk'
  else if (clamped >= 8) riskLevel = 'Low Risk'

  return { score: clamped, riskLevel }
}

function App() {
  const [isVerified, setIsVerified] = useState(false)
  const [loginForm, setLoginForm] = useState({
    campusId: '',
    email: '',
    password: '',
  })

  const [routeInput, setRouteInput] = useState({
    from: 'Hostel 15 (Girls Hostel)',
    to: 'Central Library',
    time: '21:00',
  })

  const [routeAnalysis, setRouteAnalysis] = useState(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [crowdStats, setCrowdStats] = useState({
    total: 0,
    men: 0,
    women: 0,
  })

  const [selectedLocation, setSelectedLocation] = useState('Powai Lake Path')
  const [hasJoinedSafeWalk, setHasJoinedSafeWalk] = useState(false)
  const [lastEmergencyAction, setLastEmergencyAction] = useState('')

  const incidentsByLocation = useMemo(() => {
    const grouped = {}
    INCIDENTS.forEach((inc) => {
      grouped[inc.location] = grouped[inc.location] || []
      grouped[inc.location].push(inc)
    })
    return grouped
  }, [])

  const peakHoursForSelected = useMemo(() => {
    const hours = Array(24).fill(0)
    const list = incidentsByLocation[selectedLocation] || []
    list.forEach((inc) => {
      const hour = new Date(inc.timestamp).getHours()
      hours[hour] += 1
    })
    return hours
  }, [incidentsByLocation, selectedLocation])

  const handleVerify = (event) => {
    event.preventDefault()
    if (loginForm.campusId && loginForm.email && loginForm.password) {
      setIsVerified(true)
    }
  }

  const handleAnalyzeRoute = () => {
    const fromCoords = findLocationCoords(routeInput.from)
    const toCoords = findLocationCoords(routeInput.to)
    if (!fromCoords || !toCoords) return

    const matchingIncidents = INCIDENTS.filter(
      (inc) => inc.location === routeInput.from || inc.location === routeInput.to,
    )

    const sample = matchingIncidents[0] || {
      lighting_condition: 'Moderate',
      crowd_level: 'Medium',
      security_presence: 'Occasional',
    }

    const [hourStr] = routeInput.time.split(':')
    const hour = Number(hourStr)

    const occupancyOptions = ['Low', 'Medium', 'High']
    const occupancyLevel = occupancyOptions[Math.floor(Math.random() * occupancyOptions.length)]
    const estimatedPeople = occupancyLevel === 'High' ? 80 : occupancyLevel === 'Medium' ? 40 : 15

    const total = estimatedPeople
    const women = Math.round(total * (0.2 + Math.random() * 0.6))
    const men = total - women
    const womenIndex = computeWomenPresenceIndex(total, women)

    const { score, riskLevel } = computeSafetyScore({
      lighting: sample.lighting_condition,
      pastIncidents: matchingIncidents.length,
      security: sample.security_presence,
      hour,
      crowd: sample.crowd_level,
      occupancyLevel,
      womenPresenceIndex: womenIndex,
    })

    setRouteAnalysis({
      from: routeInput.from,
      to: routeInput.to,
      time: routeInput.time,
      occupancyLevel,
      estimatedPeople,
      womenPresenceIndex: womenIndex,
      safetyScore: score,
      riskLevel,
      baseIncidentCount: matchingIncidents.length,
      sample,
      men,
      women,
    })
  }

  const startCamera = async () => {
    setCameraError('')
    try {
      await navigator.mediaDevices.getUserMedia({ video: true })
      setCameraActive(true)
      const total = 30 + Math.floor(Math.random() * 40)
      const women = Math.round(total * (0.3 + Math.random() * 0.4))
      const men = total - women
      setCrowdStats({ total, men, women })
    } catch (error) {
      setCameraError('Unable to access camera. Please check permissions.')
      setCameraActive(false)
    }
  }

  const womenIndex = computeWomenPresenceIndex(crowdStats.total, crowdStats.women)
  const womenPresenceClass = classifyWomenPresence(womenIndex)

  const pieData = {
    labels: ['Men', 'Women'],
    datasets: [
      {
        data: [crowdStats.men, crowdStats.women],
        backgroundColor: ['rgba(129, 140, 248, 0.8)', 'rgba(251, 113, 133, 0.9)'],
        borderColor: ['rgba(99, 102, 241, 1)', 'rgba(248, 113, 133, 1)'],
        borderWidth: 1,
      },
    ],
  }

  const barData = {
    labels: Array.from({ length: 24 }).map((_, h) => `${h}:00`),
    datasets: [
      {
        label: 'Incidents',
        data: peakHoursForSelected,
        backgroundColor: 'rgba(251, 113, 133, 0.7)',
      },
    ],
  }

  const now = new Date()
  const currentHour = now.getHours()
  const nightModeActive = currentHour >= 20 || currentHour < 6

  const safetyAuraColor =
    routeAnalysis?.safetyScore != null
      ? routeAnalysis.safetyScore >= 8
        ? 'rgba(74, 222, 128, 0.25)'
        : routeAnalysis.safetyScore >= 5
          ? 'rgba(250, 204, 21, 0.25)'
          : 'rgba(248, 113, 113, 0.35)'
      : 'rgba(74, 222, 128, 0.2)'

  if (!isVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-rose-100 via-purple-100 to-indigo-100 px-4">
        <div className="max-w-4xl w-full grid md:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center rounded-full bg-white/80 border border-purple-100 px-3 py-1 text-xs font-medium text-purple-700 shadow-sm backdrop-blur">
              SafeRoute · Women&apos;s Campus Safety Intelligence
            </div>
            <h1 className="text-3xl md:text-4xl font-semibold text-slate-900 leading-tight">
              SafeRoute –{' '}
              <span className="text-rose-500">Women&apos;s Campus Safety Intelligence</span>
            </h1>
            <p className="text-slate-600 text-sm md:text-base">
              Built for Women&apos;s Day, inspired by the campus of IIT Bombay. Verified campus
              members can explore real-time safety insights, safer routes, and supportive features.
            </p>
            <div className="flex flex-wrap gap-2 text-xs text-slate-600">
              <span className="px-3 py-1 rounded-full bg-white/80 border border-rose-100">
                🌸 Women&apos;s Day Edition
              </span>
              <span className="px-3 py-1 rounded-full bg-white/80 border border-purple-100">
                🔒 Privacy aware
              </span>
              <span className="px-3 py-1 rounded-full bg-white/80 border border-pink-100">
                🗺️ Campus intelligence
              </span>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl shadow-purple-200 border border-white/70 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Verify your campus identity
            </h2>
            <p className="text-xs text-slate-500">
              Only IIT Bombay community members can access SafeRoute insights.
            </p>
            <form
              className="space-y-3"
              onSubmit={handleVerify}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700" htmlFor="campusId">
                  Campus ID
                </label>
                <input
                  id="campusId"
                  type="text"
                  className="w-full rounded-xl border border-purple-100 bg-white/70 px-3 py-2 text-sm text-slate-900 shadow-sm outline-none ring-1 ring-transparent focus:ring-rose-300 focus:border-rose-300"
                  placeholder="Eg. 21D070001"
                  value={loginForm.campusId}
                  onChange={(e) =>
                    setLoginForm((prev) => ({ ...prev, campusId: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700" htmlFor="email">
                  Campus Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="w-full rounded-xl border border-purple-100 bg-white/70 px-3 py-2 text-sm text-slate-900 shadow-sm outline-none ring-1 ring-transparent focus:ring-rose-300 focus:border-rose-300"
                  placeholder="you@iitb.ac.in"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm((prev) => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  className="w-full rounded-xl border border-purple-100 bg-white/70 px-3 py-2 text-sm text-slate-900 shadow-sm outline-none ring-1 ring-transparent focus:ring-rose-300 focus:border-rose-300"
                  placeholder="Campus SSO password (simulated)"
                  value={loginForm.password}
                  onChange={(e) =>
                    setLoginForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-rose-500 via-purple-500 to-indigo-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-rose-200 hover:shadow-xl transition"
                >
                  Verify Identity
                </button>
                <button
                  type="button"
                  className="w-full inline-flex items-center justify-center rounded-xl border border-rose-200/70 bg-white/70 px-4 py-2 text-xs font-medium text-rose-500 hover:bg-white"
                  onClick={() => setIsVerified(true)}
                >
                  Skip verification (demo view)
                </button>
              </div>
              <p className="text-[11px] text-slate-500 text-center mt-1">
                This is a demo. Authentication is simulated; your details are not stored.
              </p>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-slate-950 to-rose-900 text-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-4 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center rounded-full bg-white/10 border border-rose-300/40 px-3 py-1 text-[11px] font-medium text-rose-100 shadow-sm backdrop-blur">
              🌸 SafeRoute · Women&apos;s Day Edition · IIT Bombay
            </div>
            <h1 className="text-xl md:text-2xl font-semibold">
              SafeRoute –{' '}
              <span className="bg-gradient-to-r from-rose-200 via-fuchsia-300 to-indigo-200 bg-clip-text text-transparent">
                Women&apos;s Campus Safety Intelligence Platform
              </span>
            </h1>
            <p className="text-[12px] md:text-[13px] text-slate-300 max-w-2xl">
              Navigate IIT Bombay with confidence using live safety heatmaps, route analysis,
              community reports, and AI-inspired insights designed for women&apos;s safety.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-400/60 px-3 py-1 text-[11px] font-medium text-emerald-100 shadow">
              <span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Verified Campus User
            </span>
            {nightModeActive && (
              <span className="inline-flex items-center rounded-full bg-indigo-500/20 border border-indigo-300/60 px-2.5 py-1 text-[10px] text-indigo-100">
                🌙 Night Safety Mode active · Highlighting well-lit routes & patrol zones
              </span>
            )}
          </div>
        </header>

        <main className="grid lg:grid-cols-[1.6fr,2fr] gap-4">
          <section className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-4 space-y-3 shadow-xl shadow-fuchsia-950/40">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-500/20 text-xs">
                  🧭
                </span>
                Route Safety Analyzer
              </h2>
              <p className="text-xs text-slate-300">
                Choose your path across campus and let SafeRoute estimate safety, occupancy, and
                women presence.
              </p>
              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div className="space-y-1.5">
                  <label className="font-medium text-slate-200">From</label>
                  <select
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-2 focus:ring-rose-400/70"
                    value={routeInput.from}
                    onChange={(e) =>
                      setRouteInput((prev) => ({ ...prev, from: e.target.value }))
                    }
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium text-slate-200">To</label>
                  <select
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-2 focus:ring-rose-400/70"
                    value={routeInput.to}
                    onChange={(e) => setRouteInput((prev) => ({ ...prev, to: e.target.value }))}
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc.name} value={loc.name}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="font-medium text-slate-200">Travel time</label>
                  <input
                    type="time"
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-2 focus:ring-rose-400/70"
                    value={routeInput.time}
                    onChange={(e) => setRouteInput((prev) => ({ ...prev, time: e.target.value }))}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleAnalyzeRoute}
                className="mt-1 inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-4 py-2 text-[11px] font-medium text-white shadow-lg shadow-rose-900/60 hover:shadow-xl transition"
              >
                Analyze Route Safety
              </button>

              {routeAnalysis && (
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-2xl bg-slate-950/40 border border-rose-400/40 p-2.5 space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">
                      Safety score
                    </p>
                    <p className="text-lg font-semibold text-rose-200">
                      {routeAnalysis.safetyScore} / 10
                    </p>
                    <p className="text-[11px] text-rose-100">{routeAnalysis.riskLevel}</p>
                    <p className="text-[10px] text-slate-400">
                      Lighting: {routeAnalysis.sample.lighting_condition} · Incidents:{' '}
                      {routeAnalysis.baseIncidentCount || 0}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/30 border border-white/10 p-2.5 space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">
                      Route occupancy
                    </p>
                    <p className="text-[11px] text-slate-200">
                      Level:{' '}
                      <span
                        className={
                          routeAnalysis.occupancyLevel === 'High'
                            ? 'text-emerald-300'
                            : routeAnalysis.occupancyLevel === 'Medium'
                              ? 'text-yellow-300'
                              : 'text-rose-300'
                        }
                      >
                        {routeAnalysis.occupancyLevel}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-200">
                      Estimated people: {routeAnalysis.estimatedPeople}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Women Presence Index:{' '}
                      {(routeAnalysis.womenPresenceIndex * 100).toFixed(0)}%
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-pink-500/20 text-xs">
                    📷
                  </span>
                  Camera Crowd & Women Presence
                </h2>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center justify-center rounded-full border border-rose-400/60 bg-rose-500/10 px-3 py-1 text-[11px] text-rose-100 hover:bg-rose-500/20"
                >
                  {cameraActive ? 'Re-estimate crowd' : 'Estimate from camera'}
                </button>
              </div>
              <p className="text-[11px] text-slate-300">
                We simulate AI-based crowd detection to approximate people count and gender ratio.
              </p>

              {cameraError && <p className="text-[11px] text-rose-300">{cameraError}</p>}

              <div className="grid grid-cols-2 gap-3 items-center">
                <div className="space-y-1.5 text-[11px]">
                  <p className="text-slate-200">
                    People detected:{' '}
                    <span className="font-semibold text-rose-100">
                      {crowdStats.total || '—'}
                    </span>
                  </p>
                  <p className="text-slate-300">
                    Men:{' '}
                    <span className="font-semibold text-indigo-100">
                      {crowdStats.men || '—'}
                    </span>
                  </p>
                  <p className="text-slate-300">
                    Women:{' '}
                    <span className="font-semibold text-rose-100">
                      {crowdStats.women || '—'}
                    </span>
                  </p>
                  <p className="text-slate-300">
                    Women Presence Index:{' '}
                    <span
                      className={
                        womenPresenceClass.color === 'green'
                          ? 'text-emerald-300'
                          : womenPresenceClass.color === 'yellow'
                            ? 'text-yellow-300'
                            : 'text-rose-300'
                      }
                    >
                      {(womenIndex * 100).toFixed(0)}% · {womenPresenceClass.label}
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Higher women presence and higher crowd generally increase perceived safety.
                  </p>
                </div>
                <div className="h-32">
                  <Pie data={pieData} options={{ plugins: { legend: { display: false } } }} />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-yellow-400/20 text-xs">
                    🔥
                  </span>
                  Incident Transparency & Safer Alternatives
                </h2>
                <select
                  className="rounded-full border border-white/15 bg-slate-950/40 px-3 py-1 text-[11px] text-slate-50 outline-none"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                >
                  {LOCATIONS.map((l) => (
                    <option key={l.name} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div className="space-y-1 rounded-2xl bg-slate-950/40 border border-rose-400/40 p-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Incident story
                  </p>
                  <p className="font-semibold text-slate-100">
                    Example: Phone snatching near Hostel 11 walkway
                  </p>
                  <p className="text-slate-300">
                    <span className="font-medium">Actions:</span> CCTV installed, lighting
                    upgraded, security patrol increased.
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Safety Score improved from{' '}
                    <span className="text-rose-200 font-semibold">3/10</span> to{' '}
                    <span className="text-emerald-200 font-semibold">7/10</span>.
                  </p>
                </div>
                <div className="space-y-1 rounded-2xl bg-slate-950/40 border border-emerald-400/40 p-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Safer alternative
                  </p>
                  <p className="font-semibold text-emerald-100">
                    Main Campus Road via SAC
                  </p>
                  <p className="text-slate-300">
                    Safety Score:{' '}
                    <span className="text-emerald-200 font-semibold">8 / 10</span> · Well lit ·
                    Security nearby · High student movement.
                  </p>
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center justify-center rounded-full border border-emerald-300/70 bg-emerald-500/15 px-3 py-1 text-[11px] text-emerald-100"
                    onClick={() =>
                      setRouteInput({
                        from: 'Hostel 15 (Girls Hostel)',
                        to: 'Student Activity Centre (SAC)',
                        time: '21:00',
                      })
                    }
                  >
                    View Route on Map
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-4 space-y-2">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-purple-500/20 text-xs">
                  🌷
                </span>
                Women&apos;s Safety Tips
              </h2>
              <ul className="grid grid-cols-2 gap-2 text-[11px] text-slate-200">
                <li className="rounded-2xl bg-slate-950/40 border border-white/10 p-2">
                  Walk on well-lit main roads; avoid isolated shortcuts, especially after 8 PM.
                </li>
                <li className="rounded-2xl bg-slate-950/40 border border-white/10 p-2">
                  Share your route and ETA with a trusted friend when heading to distant hostels.
                </li>
                <li className="rounded-2xl bg-slate-950/40 border border-white/10 p-2">
                  Prefer paths with visible security posts or CCTV cameras where possible.
                </li>
                <li className="rounded-2xl bg-slate-950/40 border border-white/10 p-2">
                  If something feels unsafe, trust your instinct and move towards crowds or light.
                </li>
              </ul>
            </div>
          </section>

          <section className="space-y-4">
            <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-slate-950/60 backdrop-blur-3xl shadow-2xl shadow-black/60">
              <div className="absolute inset-x-0 top-0 z-10 flex justify-between items-center px-4 py-2 text-[11px] text-slate-200 bg-gradient-to-r from-slate-950/70 via-fuchsia-900/40 to-slate-950/70 backdrop-blur">
                <span>Interactive Safety Map · IIT Bombay</span>
                <span className="flex items-center gap-1 text-[10px]">
                  <span className="inline-flex items-center gap-0.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" /> Safe
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <span className="h-2 w-2 rounded-full bg-yellow-300" /> Moderate
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <span className="h-2 w-2 rounded-full bg-rose-400" /> Hotspot
                  </span>
                </span>
              </div>
              <div className="h-[360px] mt-7">
                <MapContainer
                  center={IITB_CENTER}
                  zoom={16}
                  scrollWheelZoom={false}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url={
                      nightModeActive
                        ? 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png'
                        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                    }
                  />

                  {LOCATIONS.map((loc) => {
                    const incidentsHere = incidentsByLocation[loc.name]?.length || 0
                    let color = 'green'
                    if (incidentsHere > 15) color = 'red'
                    else if (incidentsHere > 7) color = 'yellow'

                    return (
                      <CircleMarker
                        key={loc.name}
                        center={loc.coords}
                        radius={8}
                        pathOptions={{
                          color: color === 'green' ? '#4ade80' : color === 'yellow' ? '#facc15' : '#fb7185',
                          fillOpacity: 0.9,
                        }}
                      >
                        <Popup>
                          <div className="space-y-1 text-xs">
                            <p className="font-semibold">{loc.name}</p>
                            <p className="text-slate-600">
                              Incidents recorded: {incidentsHere} (simulated)
                            </p>
                            {loc.name === 'Powai Lake Path' && (
                              <>
                                <p className="font-medium text-rose-500">
                                  Example incident: Harassment complaint
                                </p>
                                <p className="text-slate-600">Date: Sept 2024</p>
                                <p className="text-slate-600">
                                  Improvements: Additional lighting, CCTV cameras, increased
                                  security patrols.
                                </p>
                              </>
                            )}
                          </div>
                        </Popup>
                      </CircleMarker>
                    )
                  })}

                  {routeAnalysis && (
                    <Circle
                      center={findLocationCoords(routeAnalysis.to) || IITB_CENTER}
                      radius={120}
                      pathOptions={{ color: safetyAuraColor, fillColor: safetyAuraColor }}
                    />
                  )}
                </MapContainer>
              </div>
            </div>

            <div className="grid md:grid-cols-[1.4fr,1fr] gap-4">
              <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-500/20 text-xs">
                      🌡️
                    </span>
                    Live Safety Heatmap & AI Prediction
                  </h2>
                  <select
                    className="rounded-full border border-white/15 bg-slate-950/40 px-3 py-1 text-[11px] text-slate-50 outline-none"
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                  >
                    {LOCATIONS.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-[11px] text-slate-300">
                  Using simulated past incidents, lighting and crowd patterns to estimate when an
                  area is most sensitive.
                </p>

                <div className="h-32">
                  <Bar
                    data={barData}
                    options={{
                      responsive: true,
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { ticks: { display: false } },
                        y: { ticks: { stepSize: 1 }, suggestedMax: 5 },
                      },
                    }}
                  />
                </div>

                <div className="text-[11px] grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-slate-950/40 border border-white/10 p-2.5 space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">
                      AI risk prediction
                    </p>
                    <p className="font-semibold text-slate-100">
                      Area: {selectedLocation} · Time: 9 PM – 11 PM
                    </p>
                    <p className="text-rose-200 font-medium">
                      Predicted Risk Level: High during late evening
                    </p>
                    <p className="text-slate-300">
                      Reason: Lower lighting, lower footfall, multiple past incidents recorded in
                      this time window (simulated).
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/40 border border-white/10 p-2.5 space-y-1">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">
                      Community safety reports
                    </p>
                    <p className="text-slate-200">
                      Students can anonymously tag issues like poor lighting, suspicious activity,
                      or broken streetlights. These reports raise local risk until resolved.
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Example: &quot;Poor lighting&quot; reported near Powai Lake Path triggers
                      higher risk until lighting is fixed.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-rose-500/25 via-fuchsia-500/25 to-indigo-500/25 backdrop-blur-2xl p-3.5 space-y-2 text-[11px]">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-xs">
                      👫
                    </span>
                    Safe Group Walk
                  </h2>
                  <p className="text-slate-50">
                    Heading to the Library at 9 PM? Join a Safe Walk cluster.
                  </p>
                  <p className="text-slate-100">
                    <span className="font-semibold">3 students</span> are planning to walk from
                    Hostel 15 to Central Library around <span className="font-semibold">9:00 PM</span>.
                  </p>
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center justify-center rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-medium text-rose-600 shadow hover:bg-rose-50"
                    onClick={() => setHasJoinedSafeWalk(true)}
                  >
                    {hasJoinedSafeWalk ? 'Joined · You are in this Safe Walk' : 'Join Safe Walk'}
                  </button>
                  {hasJoinedSafeWalk && (
                    <p className="text-[10px] text-rose-50/90">
                      You have joined this Safe Walk cluster. In a real deployment, your name and ETA
                      would be shared only with the group.
                    </p>
                  )}
                </div>

                <div className="rounded-3xl border border-white/10 bg-slate-950/60 backdrop-blur-2xl p-3.5 space-y-2 text-[11px]">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-500/20 text-xs">
                      🚨
                    </span>
                    Emergency Safety Panel
                  </h2>
                  <p className="text-slate-300">
                    Large, single-tap actions when you feel unsafe.
                  </p>
                  <div className="grid grid-cols-1 gap-2 mt-1.5">
                    <button
                      className="w-full rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-rose-900 hover:brightness-110"
                      onClick={() => setLastEmergencyAction('Campus Security would be called.')}
                    >
                      Call Campus Security
                    </button>
                    <button
                      className="w-full rounded-2xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-slate-900"
                      onClick={() =>
                        setLastEmergencyAction('Live location would be shared with your trusted contact.')
                      }
                    >
                      Share Live Location with Trusted Contact
                    </button>
                    <button
                      className="w-full rounded-2xl bg-amber-500/20 border border-amber-300/60 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/30"
                      onClick={() =>
                        setLastEmergencyAction(
                          'An alert would be sent to Hostel / ICC with your approximate location.',
                        )
                      }
                    >
                      Send Emergency Alert to Hostel / ICC
                    </button>
                  </div>
                  {lastEmergencyAction && (
                    <p className="mt-1 text-[10px] text-rose-100">
                      Demo action: {lastEmergencyAction}
                    </p>
                  )}
                  <p className="text-[10px] text-slate-400">
                    In a real deployment, these would integrate with campus security systems and
                    verified contacts.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="pt-1 text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <p>
            SafeRoute is a conceptual Women&apos;s Day project using simulated data for IIT Bombay.
          </p>
          <p>
            Designed to inspire real, data-informed safety tools across campuses in India.
          </p>
        </footer>
      </div>
    </div>
  )
}

export default App
