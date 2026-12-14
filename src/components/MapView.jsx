import { useEffect, useMemo, useRef, useState } from 'react'
import { MdAdd, MdRemove, MdOutlineExplore, MdOutlineRefresh, MdOutlineCenterFocusWeak } from 'react-icons/md'
import { getInitials } from '../lib/format'
import './map-view.css'

export const sectionLabel = (s) => (/^[A-Za-z0-9]{1,3}$/.test(s) ? `Section ${s}` : s)

const clamp = (n) => Math.min(2.5, Math.max(0.4, n))

/* Draws every plot, grouped by section, straight from the grave records.
   interactive = scroll to zoom, drag to pan, zoom buttons and a legend. */
export default function MapView({
  graves,
  selectedId = null,
  onSelect,
  matches = () => true,
  interactive = false,
  height = 440,
}) {
  const sections = useMemo(() => {
    const groups = new Map()
    graves.forEach((g) => {
      const key = g.section || 'Unassigned'
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(g)
    })
    return [...groups.entries()].sort(([a], [b]) =>
      String(a).localeCompare(String(b), undefined, { numeric: true })
    )
  }, [graves])

  const [view, setView] = useState({ scale: 1, x: 0, y: 0 })
  const box = useRef(null)
  const drag = useRef(null)
  const moved = useRef(false)

  useEffect(() => {
    if (!interactive || !box.current) return
    const el = box.current
    const onWheel = (e) => {
      e.preventDefault()
      setView((v) => ({ ...v, scale: clamp(v.scale * (e.deltaY < 0 ? 1.1 : 0.9)) }))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [interactive])

  const zoom = (factor) => setView((v) => ({ ...v, scale: clamp(v.scale * factor) }))
  const reset = () => setView({ scale: 1, x: 0, y: 0 })

  const down = (e) => {
    if (!interactive) return
    drag.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
    moved.current = false
  }
  const move = (e) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.sx
    const dy = e.clientY - drag.current.sy
    if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true
    setView((v) => ({ ...v, x: drag.current.vx + dx, y: drag.current.vy + dy }))
  }
  const up = () => {
    drag.current = null
  }
  const pick = (g) => {
    if (moved.current) return
    onSelect?.(g)
  }

  return (
    <div
      ref={box}
      className={`mapview ${interactive ? 'is-interactive' : ''}`}
      style={{ height }}
      onMouseDown={down}
      onMouseMove={move}
      onMouseUp={up}
      onMouseLeave={up}
    >
      {interactive && (
        <>
          <div className="map-hint">
            <MdOutlineCenterFocusWeak aria-hidden="true" />
            <span>
              <b>Scroll</b> to zoom · <b>drag</b> to pan
            </span>
          </div>

          <div className="map-controls">
            <button type="button" onClick={() => zoom(1.2)} aria-label="Zoom in"><MdAdd /></button>
            <button type="button" onClick={() => zoom(1 / 1.2)} aria-label="Zoom out"><MdRemove /></button>
            <button type="button" onClick={() => setView((v) => ({ ...v, x: 0, y: 0 }))} aria-label="Center map"><MdOutlineExplore /></button>
            <button type="button" onClick={reset} aria-label="Reset view"><MdOutlineRefresh /></button>
          </div>

          <div className="map-legend">
            <span><i className="dot occupied" /> Occupied</span>
            <span><i className="dot available" /> Available</span>
            <span><i className="dot reserved" /> Not yet offered</span>
            <span><i className="dot upcoming" /> Upcoming</span>
          </div>
        </>
      )}

      {graves.length === 0 ? (
        <div className="empty">No grave plots to show yet.</div>
      ) : (
        <div
          className="map-canvas"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          <div className="map-sections">
            {sections.map(([name, list]) => (
              <div className="map-section" key={name}>
                <p className="map-section-title">{sectionLabel(name)}</p>
                <p className="map-section-sub">
                  {list.length} plots · {list.filter((g) => g.status === 'occupied').length} occupied
                </p>
                <div className="map-plots">
                  {list.map((g) => {
                    const status = String(g.status || 'available').toLowerCase()
                    return (
                      <button
                        type="button"
                        key={g.id ?? g.plot_no}
                        className={`plot ${status} ${matches(g) ? '' : 'dim'} ${selectedId === g.id ? 'selected' : ''}`}
                        title={`${g.plot_no}${g.occupant ? ' · ' + g.occupant : ''}`}
                        onClick={() => pick(g)}
                      >
                        <b>{g.occupant ? getInitials(g.occupant) : '·'}</b>
                        <small>{g.plot_no}</small>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}