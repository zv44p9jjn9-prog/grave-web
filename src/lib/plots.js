// The four plot statuses. The database keeps both kinds of "reserved" in one status plus reserve_type.
export const STATUSES = [
  ['available', 'Available', '#a9eac2'],
  ['occupied', 'Occupied', '#e0524d'],
  ['reserved', 'Reserved, not yet offered', '#b6bbc6'],
  ['upcoming', 'Reserved, upcoming activity', '#f4c430'],
]

export const plotStatus = (g) => {
  const status = String(g.status || 'available').toLowerCase()
  return status === 'reserved' && g.reserve_type === 'upcoming' ? 'upcoming' : status
}

export const withPlotStatus = (graves) => graves.map((g) => ({ ...g, status: plotStatus(g) }))

export const toColumns = (status) =>
  status === 'upcoming'
    ? { status: 'reserved', reserve_type: 'upcoming' }
    : { status, reserve_type: status === 'reserved' ? 'not_offered' : null }
