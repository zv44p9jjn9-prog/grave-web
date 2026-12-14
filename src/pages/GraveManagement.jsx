import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  MdOutlineMap,
  MdOutlineAdd,
  MdOutlineEdit,
  MdOutlineQrCode2,
  MdOutlineDeleteOutline,
  MdOutlineGridView,
  MdOutlineCheckCircle,
  MdOutlineLayers,
} from 'react-icons/md'
import { db } from '../lib/db'
import { toColumns, withPlotStatus } from '../lib/plots'
import { formatDate } from '../lib/format'
import {
  PageHead,
  StatGrid,
  StatTile,
  Panel,
  PanelHead,
  FilterForm,
  Pill,
  Avatar,
  IconButton,
  TableFooter,
  Modal,
  Field,
} from '../components/ui'
import { sectionLabel } from '../components/MapView'
import './grave-management.css'
import { logActivity } from '../lib/activity'

const PAGE_SIZE = 10

const EMPTY = {
  plot_no: '',
  section: '',
  occupant: '',
  birth_date: '',
  death_date: '',
  burial_date: '',
  epitaph: '',
  status: 'available',
  latitude: '',
  longitude: '',
}

const yearOf = (d) => (d ? String(d).slice(0, 4) : '')

const toPayload = (v) => ({
  section: v.section.trim(),
  occupant: v.occupant.trim() || null,
  birth_date: v.birth_date || null,
  death_date: v.death_date || null,
  burial_date: v.burial_date || null,
  epitaph: v.epitaph.trim() || null,
  ...toColumns(v.status),
  latitude: v.latitude === '' ? null : Number(v.latitude),
  longitude: v.longitude === '' ? null : Number(v.longitude),
})

export default function GraveManagement() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [graves, setGraves] = useState([])
  const [filters, setFilters] = useState({ q: params.get('q') || '', section: 'all', status: 'all' })
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null) // { mode: 'add' | 'edit', values }
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const fetchGraves = async () => {
    const { data, error: err } = await db
      .from('grave_management')
      .select('*')
      .order('plot_no', { ascending: true })
    if (err) {
      console.error('Error fetching graves:', err.message)
      return
    }
    setGraves(withPlotStatus(data))
  }

  useEffect(() => {
    fetchGraves()
  }, [])

  // ?new=1 opens the Add form (used by shortcuts on other pages)
  useEffect(() => {
    if (params.get('new')) {
      setEditing({ mode: 'add', values: EMPTY })
      const next = new URLSearchParams(params)
      next.delete('new')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  // Creates a QR code for a plot, unless it already has one
  const createQRForPlot = async (plotId) => {
    const { data: existing, error: findError } = await db
      .from('qr_management')
      .select('id')
      .eq('linked_plot', plotId)
      .limit(1)
    if (findError) {
      console.error('Error checking QR code:', findError.message)
      return
    }
    if (existing.length > 0) return

    const qrId = 'QR-' + String(plotId).padStart(4, '0')
    const { error: insertError } = await db.from('qr_management').insert([
      { qr_id: qrId, linked_plot: plotId, link: 'grave://qr/' + qrId, status: 'active' },
    ])
    if (insertError) console.error('Error creating QR code:', insertError.message)
  }

  const count = (s) => graves.filter((g) => g.status === s).length
  const total = graves.length
  const sections = [...new Set(graves.map((g) => g.section).filter(Boolean))]

  const filtered = graves.filter((g) => {
    const q = filters.q.trim().toLowerCase()
    const okSearch =
      !q ||
      g.plot_no?.toLowerCase().includes(q) ||
      g.occupant?.toLowerCase().includes(q) ||
      g.epitaph?.toLowerCase().includes(q)
    return (
      okSearch &&
      (filters.section === 'all' || g.section === filters.section) &&
      (filters.status === 'all' || g.status === filters.status)
    )
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const first = filtered.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1
  const last = Math.min(current * PAGE_SIZE, filtered.length)

  const openEdit = (g) =>
    setEditing({
      mode: 'edit',
      values: {
        ...g,
        occupant: g.occupant ?? '',
        birth_date: g.birth_date ?? '',
        death_date: g.death_date ?? '',
        burial_date: g.burial_date ?? '',
        epitaph: g.epitaph ?? '',
        latitude: g.latitude ?? '',
        longitude: g.longitude ?? '',
      },
    })

  const setValue = (field) => (e) =>
    setEditing({ ...editing, values: { ...editing.values, [field]: e.target.value } })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const v = editing.values

    if (editing.mode === 'add') {
      const { data, error: err } = await db
        .from('grave_management')
        .insert([{ plot_no: v.plot_no.trim(), ...toPayload(v) }])
        .select('id, status')
        .single()
      if (err) {
        setError(err.message)
        return
      }
      if (data.status === 'occupied') await createQRForPlot(data.id)
    } else {
      const { error: err } = await db
        .from('grave_management')
        .update(toPayload(v))
        .eq('id', v.id)
      if (err) {
        setError(err.message)
        return
      }
      if (v.status === 'occupied') await createQRForPlot(v.id)
    }

    logActivity(
      editing.mode === 'add' ? 'create' : 'update',
      `${editing.mode === 'add' ? 'Added' : 'Edited'} grave plot ${v.plot_no}`
    )

    setEditing(null)
    fetchGraves()
  }

  const requestDelete = (g) => {
  setDeleteError('')
  setDeleteTarget(g)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    const { error: err } = await db
      .from('grave_management')
      .delete()
      .eq('id', deleteTarget.id)
    setDeleting(false)
    if (err) {
      setDeleteError('Failed to delete plot. ' + err.message)
      return
    }

    logActivity('delete', `Deleted grave plot ${deleteTarget.plot_no}`)
    setDeleteTarget(null)
    fetchGraves()
  }

  const handleQR = async (g) => {
    await createQRForPlot(g.id)
    navigate(`/qr?q=${encodeURIComponent(g.plot_no)}`)
  }

  const formId = 'grave-form'

  return (
    <>
      <PageHead
        title="Grave management"
        description="Every plot in the park, with the occupant, burial dates, and memorial details attached to it."
      >
        <Link className="btn" to="/map">
          <MdOutlineMap /> Open map
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ mode: 'add', values: EMPTY })}>
          <MdOutlineAdd /> Add grave plot
        </button>
      </PageHead>

      <StatGrid>
        <StatTile tone="blue" label="Total graves" value={total} note={`Across ${sections.length} sections`} icon={<MdOutlineGridView />} />
        <StatTile
          tone="green"
          label="Occupied"
          value={count('occupied')}
          note={`${total ? Math.round((count('occupied') / total) * 100) : 0}% of all plots`}
          icon={<MdOutlineCheckCircle />}
        />
        <StatTile tone="lime" label="Available" value={count('available')} note="Ready for a new record" icon={<MdOutlineLayers />} />
        <StatTile tone="cream" label="Not yet offered" value={count('reserved')} note="Reserved" icon={<MdOutlineLayers />} />
        <StatTile tone="white" label="Upcoming activity" value={count('upcoming')} note="Reserved" icon={<MdOutlineLayers />} />
      </StatGrid>

      <Panel>
        <PanelHead title="All grave plots" subtitle="Search and filter the burial register">
          <FilterForm
            key={filters.q}
            placeholder="Name, plot no., or epitaph…"
            values={filters}
            onApply={(v) => {
              setFilters(v)
              setPage(1)
            }}
            selects={[
              {
                key: 'section',
                label: 'Section',
                options: [{ value: 'all', label: 'All sections' }, ...sections.map((s) => ({ value: s, label: s }))],
              },
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'all', label: 'Any status' },
                  { value: 'occupied', label: 'Occupied' },
                  { value: 'available', label: 'Available' },
                  { value: 'reserved', label: 'Reserved, not yet offered' },
                  { value: 'upcoming', label: 'Reserved, upcoming activity' },
                ],
              },
            ]}
          />
        </PanelHead>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Plot no.</th>
                <th>Section</th>
                <th>Occupant</th>
                <th>Birth date</th>
                <th>Death date</th>
                <th>Burial date</th>
                <th>Epitaph</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty">No grave plots to show.</td>
                </tr>
              ) : (
                pageRows.map((g) => (
                  <tr key={g.id}>
                    <td><span className="plot-no">{g.plot_no}</span></td>
                    <td>
                      <div className="section-cell">
                        <span className="section-letter">{String(g.section || '?').charAt(0).toUpperCase()}</span>
                        <span>{g.section ? sectionLabel(g.section) : '—'}</span>
                      </div>
                    </td>
                    <td>
                      {g.occupant ? (
                        <div className="cell-flex">
                          <Avatar name={g.occupant} color="#7a9445" size={34} />
                          <div>
                            <span className="cell-main">{g.occupant}</span>
                            {(g.birth_date || g.death_date) && (
                              <span className="cell-sub">
                                {yearOf(g.birth_date) || '?'} — {yearOf(g.death_date) || '?'}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="muted">— No occupant —</span>
                      )}
                    </td>
                    <td className="date-cell">{formatDate(g.birth_date)}</td>
                    <td className="date-cell">{formatDate(g.death_date)}</td>
                    <td className="date-cell">{formatDate(g.burial_date)}</td>
                    <td className="epitaph-cell" title={g.epitaph || ''}>{g.epitaph || '—'}</td>
                    <td><Pill status={g.status} /></td>
                    <td>
                      <div className="actions-cell">
                        <IconButton label="Edit plot" onClick={() => openEdit(g)}><MdOutlineEdit /></IconButton>
                        {g.status === 'occupied' && (
                          <IconButton label="QR label" onClick={() => handleQR(g)}><MdOutlineQrCode2 /></IconButton>
                        )}
                        <IconButton label="Delete plot" danger onClick={() => requestDelete(g)}>
                          <MdOutlineDeleteOutline />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TableFooter
          summary={`Showing ${first}–${last} of ${filtered.length.toLocaleString()} plots`}
          page={current}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>

      {editing && (
        <Modal
          wide
          title={editing.mode === 'add' ? 'Add grave plot' : `Edit plot ${editing.values.plot_no}`}
          onClose={() => setEditing(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" form={formId} className="btn btn-primary">
                {editing.mode === 'add' ? 'Save grave plot' : 'Save changes'}
              </button>
            </>
          }
        >
          <form id={formId} onSubmit={handleSubmit} className="form-grid">
            <Field label="Plot number" htmlFor="g-plot">
              <input id="g-plot" type="text" value={editing.values.plot_no} onChange={setValue('plot_no')} disabled={editing.mode === 'edit'} required />
            </Field>
            <Field label="Section" htmlFor="g-section">
              <input id="g-section" type="text" value={editing.values.section} onChange={setValue('section')} required />
            </Field>
            <Field label="Occupant" htmlFor="g-occupant" full>
              <input id="g-occupant" type="text" value={editing.values.occupant} onChange={setValue('occupant')} />
            </Field>
            <Field label="Birth date" htmlFor="g-birth">
              <input id="g-birth" type="date" value={editing.values.birth_date} onChange={setValue('birth_date')} />
            </Field>
            <Field label="Death date" htmlFor="g-death">
              <input id="g-death" type="date" value={editing.values.death_date} onChange={setValue('death_date')} />
            </Field>
            <Field label="Burial date" htmlFor="g-burial">
              <input id="g-burial" type="date" value={editing.values.burial_date} onChange={setValue('burial_date')} />
            </Field>
            <Field label="Status" htmlFor="g-status">
              <select id="g-status" value={editing.values.status} onChange={setValue('status')}>
                <option value="available">Available</option>
                <option value="occupied">Occupied</option>
                <option value="reserved">Reserved, not yet offered</option>
                <option value="upcoming">Reserved, upcoming activity</option>
              </select>
            </Field>
            <Field label="Epitaph" htmlFor="g-epitaph" full>
              <textarea id="g-epitaph" rows={3} value={editing.values.epitaph} onChange={setValue('epitaph')} />
            </Field>
            <Field label="Latitude" htmlFor="g-lat">
              <input id="g-lat" type="number" step="any" value={editing.values.latitude} onChange={setValue('latitude')} />
            </Field>
            <Field label="Longitude" htmlFor="g-lng">
              <input id="g-lng" type="number" step="any" value={editing.values.longitude} onChange={setValue('longitude')} />
            </Field>
          </form>
          {error && <p className="form-error">{error}</p>}
        </Modal>
      )}

      {deleteTarget && (
      <Modal
        title="Delete grave plot"
        onClose={() => !deleting && setDeleteTarget(null)}
        footer={
          <>
            <button type="button" className="btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirmDelete}>
              {deleting ? 'Deleting…' : 'Delete plot'}
            </button>
          </>
        }
      >
        <div className="cell-flex">
          <span className="section-letter">
            {String(deleteTarget.section || '?').charAt(0).toUpperCase()}
          </span>
          <div>
            <span className="cell-main">Plot {deleteTarget.plot_no}</span>
            <span className="cell-sub">
              {deleteTarget.occupant || 'No occupant'}
              {deleteTarget.section ? ` · ${sectionLabel(deleteTarget.section)}` : ''}
            </span>
          </div>
        </div>
        <p className="invite-text">
          Are you sure you want to delete this plot? This cannot be undone.
        </p>
        {deleteError && <p className="form-error">{deleteError}</p>}
      </Modal>
    )}
    </>
  )
}