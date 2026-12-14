import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  MdSearch,
  MdOutlinePrint,
  MdOutlineAdd,
  MdOutlineEdit,
  MdOutlineLocationOn,
  MdKeyboardArrowDown,
  MdCheck,
} from 'react-icons/md'
import { db } from '../lib/db'
import { withPlotStatus } from '../lib/plots'
import { formatDate } from '../lib/format'
import { PageHead, Pill } from '../components/ui'
import MapView from '../components/MapView'
import './cemetery-map.css'

const STATUS_CHIPS = [
  ['all', 'All'],
  ['occupied', 'Occupied'],
  ['available', 'Available'],
  ['reserved', 'Not yet offered'],
  ['upcoming', 'Upcoming'],
]

// Keeps the map frame exactly as tall as its page, so no empty space is left below it.
function fitFrame(frame) {
  if (!frame) return
  let observer
  const watch = () => {
    const page = frame.contentDocument?.body
    if (!page) return
    observer?.disconnect()
    observer = new ResizeObserver(() => { frame.style.height = `${page.offsetHeight}px` })
    observer.observe(page)
  }
  frame.addEventListener('load', watch)
  return () => {
    frame.removeEventListener('load', watch)
    observer?.disconnect()
  }
}

export default function CemeteryMap() {
  const navigate = useNavigate()
  const [graves, setGraves] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [section, setSection] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [editMode, setEditMode] = useState(false)
  const [coords, setCoords] = useState({ latitude: '', longitude: '' })
  const [message, setMessage] = useState('')
  const [view, setView] = useState('geo')

  const load = async () => {
    const { data, error } = await db
      .from('grave_management')
      .select('*')
      .order('plot_no', { ascending: true })
    if (error) {
      console.error('Error loading map:', error.message)
      return
    }
    setGraves(withPlotStatus(data))
  }

  useEffect(() => {
    load()
  }, [])

  const sections = [...new Set(graves.map((g) => g.section).filter(Boolean))]
  const count = (s) => graves.filter((g) => g.status === s).length
  const selected = graves.find((g) => g.id === selectedId) || null

  const matches = (g) => {
    const q = search.trim().toLowerCase()
    const okSearch =
      !q ||
      g.plot_no?.toLowerCase().includes(q) ||
      g.occupant?.toLowerCase().includes(q) ||
      g.section?.toLowerCase().includes(q)
    return okSearch && (status === 'all' || g.status === status) && (section === 'all' || g.section === section)
  }

  const pick = (g) => {
    setSelectedId(g.id)
    setCoords({ latitude: g.latitude ?? '', longitude: g.longitude ?? '' })
    setMessage('')
  }

  const saveCoords = async () => {
    const { error } = await db
      .from('grave_management')
      .update({
        latitude: coords.latitude === '' ? null : Number(coords.latitude),
        longitude: coords.longitude === '' ? null : Number(coords.longitude),
      })
      .eq('id', selected.id)
    if (error) {
      setMessage(error.message)
      return
    }
    setMessage('Location saved.')
    load()
  }

  return (
    <>
      <PageHead
        title="Cemetery map"
        description={view === 'geo'
          ? 'Tap a marked red plot to see its photo, then enlarge the photo for its QR code.'
          : 'Pan, zoom, and search the plot records. Turn on layout editing to set plot coordinates.'}
      >
        <Link className="btn" to="/qr">
          <MdOutlinePrint /> Print labels
        </Link>
        <Link className="btn btn-primary" to="/graves?new=1">
          <MdOutlineAdd /> Add grave plot
        </Link>
      </PageHead>

      <div className="map-tabs" role="tablist" aria-label="Map type">
        {[['geo', 'Geographical Interactive Map'], ['status', 'Status Section Map']].map(([key, label]) => (
          <button type="button" role="tab" key={key} aria-selected={view === key}
            className={`btn ${view === key ? 'btn-primary' : ''}`} onClick={() => setView(key)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'geo' ? (
        <section className="panel geo-panel">
          <iframe title="Geographical Interactive Map" src="/geo-map/?embed=1" ref={fitFrame} />
        </section>
      ) : (
      <div className="map-layout">
        <section className="panel map-panel">
          <div className="map-toolbar">
            <label className="map-search">
              <MdSearch aria-hidden="true" />
              <input
                type="text"
                placeholder="Search name, section, or plot…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>

            <div className="chip-row" role="group" aria-label="Filter by status">
              {STATUS_CHIPS.map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  className={`status-chip ${status === key ? 'on' : ''} ${key}`}
                  onClick={() => setStatus(key)}
                >
                  {key !== 'all' && <i className="dot" />}
                  {label}
                  {key === 'all' && <b>{graves.length}</b>}
                </button>
              ))}
            </div>

            <div className="filter-select map-section-select">
              <select value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section">
                <option value="all">All sections</option>
                {sections.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <MdKeyboardArrowDown aria-hidden="true" />
            </div>

            <button
              type="button"
              className={`btn btn-sm ${editMode ? 'btn-primary' : ''}`}
              onClick={() => setEditMode((v) => !v)}
              aria-pressed={editMode}
            >
              {editMode ? <MdCheck /> : <MdOutlineEdit />} {editMode ? 'Done editing' : 'Edit layout'}
            </button>
          </div>

          <div className="map-stage">
            <MapView
              interactive
              graves={graves}
              height={560}
              selectedId={selectedId}
              onSelect={pick}
              matches={matches}
            />
          </div>
        </section>

        <aside className="panel details-panel">
          <div className="details-head">
            <h2 className="panel-title">Plot details</h2>
            <span className="pill pill-lime">Live map</span>
          </div>

          {selected ? (
            <div className="details-body">
              <div className="details-top">
                <div>
                  <p className="details-plot">{selected.plot_no}</p>
                  <span className="cell-sub">{selected.section ? `Section ${selected.section}` : 'No section'}</span>
                </div>
                <Pill status={selected.status} />
              </div>

              <dl className="details-list">
                <div><dt>Occupant</dt><dd>{selected.occupant || '— No occupant —'}</dd></div>
                <div><dt>Born</dt><dd>{formatDate(selected.birth_date)}</dd></div>
                <div><dt>Died</dt><dd>{formatDate(selected.death_date)}</dd></div>
                <div><dt>Buried</dt><dd>{formatDate(selected.burial_date)}</dd></div>
              </dl>

              {selected.epitaph && <blockquote className="details-epitaph">{selected.epitaph}</blockquote>}

              {editMode && (
                <div className="coords">
                  <p className="coords-title"><MdOutlineLocationOn /> Plot coordinates</p>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="lat">Latitude</label>
                      <input
                        id="lat"
                        type="number"
                        step="any"
                        value={coords.latitude}
                        onChange={(e) => setCoords({ ...coords, latitude: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="lng">Longitude</label>
                      <input
                        id="lng"
                        type="number"
                        step="any"
                        value={coords.longitude}
                        onChange={(e) => setCoords({ ...coords, longitude: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={saveCoords}>
                    Save location
                  </button>
                  {message && <p className="coords-msg">{message}</p>}
                </div>
              )}

              <div className="details-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigate(`/graves?q=${encodeURIComponent(selected.plot_no)}`)}
                >
                  Manage record
                </button>
                {selected.status === 'occupied' && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => navigate(`/qr?q=${encodeURIComponent(selected.plot_no)}`)}
                  >
                    QR label
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="details-empty">
              <span className="details-pin"><MdOutlineLocationOn /></span>
              <h3>Select a grave plot</h3>
              <p>
                Choose any plot on the map, or search by name and plot number, to view burial details and
                management shortcuts.
              </p>
            </div>
          )}

          <dl className="counts">
            <div><dt>Total plots</dt><dd>{graves.length}</dd></div>
            <div><dt>Occupied</dt><dd>{count('occupied')}</dd></div>
            <div><dt>Available</dt><dd>{count('available')}</dd></div>
            <div><dt>Not yet offered</dt><dd>{count('reserved')}</dd></div>
            <div><dt>Upcoming</dt><dd>{count('upcoming')}</dd></div>
          </dl>
        </aside>
      </div>
      )}
    </>
  )
}