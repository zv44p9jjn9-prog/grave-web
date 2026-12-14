import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  MdOutlineAutoAwesome,
  MdOutlinePrint,
  MdOutlineAdd,
  MdOutlineQrCode2,
  MdOutlineCheckCircle,
  MdOutlineVisibilityOff,
  MdOutlineVisibility,
  MdOutlineQrCodeScanner,
  MdOutlineDeleteOutline,
  MdOutlineContentCopy,
  MdCheck,
} from 'react-icons/md'
import { db } from '../lib/db'
import { formatDate, timeAgo } from '../lib/format'
import {
  PageHead,
  StatGrid,
  StatTile,
  Panel,
  PanelHead,
  FilterForm,
  Pill,
  IconButton,
  TableFooter,
  Modal,
  Field,
  Note,
} from '../components/ui'
import './qr-management.css'
import { logActivity } from '../lib/activity'

const PAGE_SIZE = 10

export default function QRManagement() {
  const [params] = useSearchParams()
  const [qrCodes, setQrCodes] = useState([])
  const [filters, setFilters] = useState({ q: params.get('q') || '', status: 'all' })
  const [page, setPage] = useState(1)
  const [availablePlots, setAvailablePlots] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [newPlot, setNewPlot] = useState('')
  const [selectedQR, setSelectedQR] = useState(null)
  const [printItems, setPrintItems] = useState([])
  const [copied, setCopied] = useState(null)
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const fetchQRCodes = async () => {
    const { data, error } = await db
      .from('qr_management')
      .select('*, grave_management(plot_no, occupant)')
      .order('created_at', { ascending: false })
    if (error) {
      console.error('Error fetching QR codes:', error.message)
      return
    }
    setQrCodes(data)
  }

  // Occupied plots that do not have a QR code yet
  const fetchAvailablePlots = async () => {
    const [graves, existing] = await Promise.all([
      db.from('grave_management').select('id, plot_no, occupant').eq('status', 'occupied'),
      db.from('qr_management').select('linked_plot'),
    ])
    if (graves.error || existing.error) {
      console.error('Error fetching plots:', (graves.error || existing.error).message)
      return []
    }
    const linked = existing.data.map((q) => q.linked_plot)
    const list = graves.data.filter((g) => !linked.includes(g.id))
    setAvailablePlots(list)
    return list
  }

  useEffect(() => {
    fetchQRCodes()
    fetchAvailablePlots()
  }, [])

  // Print: render the labels, then open the print dialog
  useEffect(() => {
    if (!printItems.length) return
    const timer = setTimeout(() => window.print(), 150)
    const done = () => setPrintItems([])
    window.addEventListener('afterprint', done, { once: true })
    return () => clearTimeout(timer)
  }, [printItems])

  const insertQR = (plotId) => {
    const qrId = 'QR-' + String(plotId).padStart(4, '0')
    return { qr_id: qrId, linked_plot: plotId, link: 'grave://qr/' + qrId, status: 'active' }
  }

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    const { error } = await db.from('qr_management').insert([insertQR(Number(newPlot))])
    if (error) {
      window.alert(error.message)
      return
    }
    logActivity('create', 'Created a QR code')
    setShowAdd(false)
    setNewPlot('')
    fetchQRCodes()
    fetchAvailablePlots()
  }

  const handleGenerateMissing = async () => {
    setBusy(true)
    const missing = await fetchAvailablePlots()
    if (missing.length === 0) {
      setBusy(false)
      window.alert('Every occupied plot already has a QR code.')
      return
    }
    const { error } = await db.from('qr_management').insert(missing.map((g) => insertQR(g.id)))
    setBusy(false)
    if (error) {
      window.alert(error.message)
      return
    }
    logActivity('create', `Generated ${missing.length} QR code${missing.length === 1 ? '' : 's'}`)
    fetchQRCodes()
    fetchAvailablePlots()
  }

  const toggleStatus = async (q) => {
    const status = q.status === 'active' ? 'inactive' : 'active'
    const { error } = await db.from('qr_management').update({ status }).eq('id', q.id)
    if (error) {
      window.alert(error.message)
      return
    }
    if (selectedQR?.id === q.id) setSelectedQR({ ...selectedQR, status })
    logActivity('update', `${status === 'active' ? 'Activated' : 'Deactivated'} ${q.qr_id}`)
    fetchQRCodes()
  }

  const requestDelete = (q) => {
  setDeleteError('')
  setDeleteTarget(q)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    const { error } = await db.from('qr_management').delete().eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      setDeleteError('Failed to delete QR code. ' + error.message)
      return
    }
    logActivity('delete', `Deleted QR code ${deleteTarget.qr_id}`)
    if (selectedQR?.id === deleteTarget.id) setSelectedQR(null)
    setDeleteTarget(null)
    fetchQRCodes()
    fetchAvailablePlots()
  }

  const copyLink = async (q) => {
    try {
      await navigator.clipboard.writeText(q.link)
      setCopied(q.id)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      window.alert(q.link)
    }
  }

  const total = qrCodes.length
  const active = qrCodes.filter((q) => q.status === 'active').length
  const inactive = qrCodes.filter((q) => q.status === 'inactive').length
  const hasScans = qrCodes.some((q) => q.scan_count != null)
  const scans = qrCodes.reduce((s, q) => s + (Number(q.scan_count) || 0), 0)

  const filtered = qrCodes.filter((q) => {
    const s = filters.q.trim().toLowerCase()
    const okSearch =
      !s ||
      q.qr_id?.toLowerCase().includes(s) ||
      q.grave_management?.plot_no?.toLowerCase().includes(s) ||
      q.grave_management?.occupant?.toLowerCase().includes(s)
    return okSearch && (filters.status === 'all' || q.status === filters.status)
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const pageRows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const first = filtered.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1
  const last = Math.min(current * PAGE_SIZE, filtered.length)

  return (
    <>
      <PageHead
        title="QR management"
        description="Each QR label opens the memorial page for its plot. Print a weatherproof label and attach it at the grave."
      >
        <button type="button" className="btn" onClick={handleGenerateMissing} disabled={busy}>
          <MdOutlineAutoAwesome /> Generate missing
        </button>
        <button type="button" className="btn" onClick={() => setPrintItems(qrCodes.filter((q) => q.status === 'active'))} disabled={!active}>
          <MdOutlinePrint /> Print all labels
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            fetchAvailablePlots()
            setShowAdd(true)
          }}
        >
          <MdOutlineAdd /> Add QR
        </button>
      </PageHead>

      <StatGrid>
        <StatTile tone="blue" label="Total QR codes" value={total} note="Linked to burial plots" icon={<MdOutlineQrCode2 />} />
        <StatTile tone="green" label="Active" value={active} note="Live memorial pages" icon={<MdOutlineCheckCircle />} />
        <StatTile tone="cream" label="Inactive" value={inactive} note="Temporarily disabled" icon={<MdOutlineVisibilityOff />} />
        <StatTile
          tone="lime"
          label="Total scans"
          value={hasScans ? scans.toLocaleString() : '—'}
          note="Memorial page visits"
          icon={<MdOutlineQrCodeScanner />}
        />
      </StatGrid>

      <Panel>
        <PanelHead title="QR labels" subtitle="Each code is unique to one plot">
          <FilterForm
            key={filters.q}
            placeholder="QR ID, plot, or name…"
            values={filters}
            onApply={(v) => {
              setFilters(v)
              setPage(1)
            }}
            selects={[
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'all', label: 'Any status' },
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                ],
              },
            ]}
          />
        </PanelHead>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>QR ID</th>
                <th>Linked plot</th>
                <th>Link</th>
                <th>Scans</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty">No QR codes to show.</td>
                </tr>
              ) : (
                pageRows.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <div className="cell-flex">
                        <button type="button" className="qr-thumb" onClick={() => setSelectedQR(q)} aria-label={`View ${q.qr_id}`}>
                          <QRCodeSVG value={q.link} size={44} />
                        </button>
                        <div>
                          <span className="cell-main">{q.qr_id}</span>
                          <span className="cell-sub">{formatDate(q.created_at)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="cell-main">{q.grave_management?.plot_no || q.linked_plot}</span>
                      {q.grave_management?.occupant && <span className="cell-sub">{q.grave_management.occupant}</span>}
                    </td>
                    <td>
                      <div className="cell-flex">
                        <code className="link-code">{q.link}</code>
                        <IconButton label="Copy link" onClick={() => copyLink(q)}>
                          {copied === q.id ? <MdCheck /> : <MdOutlineContentCopy />}
                        </IconButton>
                      </div>
                    </td>
                    <td>
                      <span className="cell-main">{q.scan_count != null ? Number(q.scan_count).toLocaleString() : '—'}</span>
                      {q.last_scanned_at && <span className="cell-sub">{timeAgo(q.last_scanned_at)}</span>}
                    </td>
                    <td><Pill status={q.status} /></td>
                    <td>
                      <div className="actions-cell">
                        <IconButton label="Print label" onClick={() => setPrintItems([q])}><MdOutlinePrint /></IconButton>
                        <IconButton label={q.status === 'active' ? 'Deactivate' : 'Activate'} onClick={() => toggleStatus(q)}>
                          {q.status === 'active' ? <MdOutlineVisibilityOff /> : <MdOutlineVisibility />}
                        </IconButton>
                        <IconButton label="Delete" danger onClick={() => requestDelete(q)}><MdOutlineDeleteOutline /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TableFooter
          summary={`Showing ${first}–${last} of ${filtered.length.toLocaleString()} QR codes`}
          page={current}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>

      <Note icon={<MdOutlineQrCodeScanner />}>
        <b>How it works:</b> a visitor scans the label at the grave, opens the memorial page, and can read the
        biography, see the plot on the map, and leave a tribute. Deactivating a code pauses the public page without
        deleting anything.
      </Note>

      {showAdd && (
        <Modal
          title="Add QR code"
          onClose={() => setShowAdd(false)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setShowAdd(false)}>Cancel</button>
              <button type="submit" form="qr-form" className="btn btn-primary">Generate QR code</button>
            </>
          }
        >
          <form id="qr-form" onSubmit={handleAddSubmit}>
            <Field label="Grave plot" htmlFor="qr-plot" hint={availablePlots.length === 0 ? 'Every occupied plot already has a QR code.' : undefined}>
              <select id="qr-plot" value={newPlot} onChange={(e) => setNewPlot(e.target.value)} required>
                <option value="">Select a plot</option>
                {availablePlots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.plot_no} - {p.occupant || 'No occupant'}
                  </option>
                ))}
              </select>
            </Field>
          </form>
        </Modal>
      )}

      {selectedQR && (
        <Modal
          title="QR code"
          onClose={() => setSelectedQR(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setPrintItems([selectedQR])}>
                <MdOutlinePrint /> Print
              </button>
              <button
                type="button"
                className={`btn ${selectedQR.status === 'active' ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => toggleStatus(selectedQR)}
              >
                {selectedQR.status === 'active' ? 'Deactivate' : 'Activate'}
              </button>
            </>
          }
        >
          <div className="qr-big">
            <QRCodeSVG value={selectedQR.link} size={190} />
          </div>
          <dl className="qr-info">
            <div><dt>QR ID</dt><dd>{selectedQR.qr_id}</dd></div>
            <div><dt>Plot</dt><dd>{selectedQR.grave_management?.plot_no || selectedQR.linked_plot}</dd></div>
            <div><dt>Link</dt><dd className="break">{selectedQR.link}</dd></div>
            <div><dt>Status</dt><dd><Pill status={selectedQR.status} /></dd></div>
          </dl>
        </Modal>
      )}

      {/* Only visible when printing */}
      <div className="print-sheet" aria-hidden="true">
        {printItems.map((q) => (
          <div className="print-label" key={q.id}>
            <QRCodeSVG value={q.link} size={150} />
            <p className="print-id">{q.qr_id}</p>
            <p>{q.grave_management?.plot_no}</p>
            <p>{q.grave_management?.occupant}</p>
          </div>
        ))}
      </div>

      {deleteTarget && (
        <Modal
          title="Delete QR code"
          onClose={() => !deleting && setDeleteTarget(null)}
          footer={
            <>
              <button type="button" className="btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" disabled={deleting} onClick={confirmDelete}>
                {deleting ? 'Deleting…' : 'Delete QR code'}
              </button>
            </>
          }
        >
          <div className="cell-flex">
            <div className="qr-thumb">
              <QRCodeSVG value={deleteTarget.link} size={44} />
            </div>
            <div>
              <span className="cell-main">{deleteTarget.qr_id}</span>
              <span className="cell-sub">
                Plot {deleteTarget.grave_management?.plot_no || deleteTarget.linked_plot}
                {deleteTarget.grave_management?.occupant ? ` · ${deleteTarget.grave_management.occupant}` : ''}
              </span>
            </div>
          </div>
          <p className="invite-text">
            Are you sure you want to delete this QR code? The printed label will stop working. This cannot be undone.
          </p>
          {deleteError && <p className="form-error">{deleteError}</p>}
        </Modal>
      )}
    </>
  )
}