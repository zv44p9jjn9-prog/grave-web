import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MdOutlineChatBubbleOutline,
  MdOutlineAdd,
  MdOutlinePeopleAlt,
  MdOutlineCheckCircle,
  MdOutlineAccessTime,
  MdOutlineLock,
  MdOutlineEdit,
  MdCheck,
  MdOutlineDeleteOutline,
  MdOutlineNotificationsNone,
  MdOutlineContentCopy,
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
  Avatar,
  IconButton,
  TableFooter,
  Modal,
  Note,
} from '../components/ui'
import './user-management.css'
import { logActivity } from '../lib/activity'

const PAGE_SIZE = 10

export default function UserManagement() {
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState({ total: 0, active: 0, pending: 0, suspended: 0, admins: 0 })
  const [totalCount, setTotalCount] = useState(0)
  const [filters, setFilters] = useState({ q: '', role: 'all', status: 'all' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [meId, setMeId] = useState(null)

  const [selectedUser, setSelectedUser] = useState(null)
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')
  const [showInvite, setShowInvite] = useState(false)
  const [copied, setCopied] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    db.auth.getUser().then(({ data }) => setMeId(data?.user?.id ?? null))
  }, [])

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const { data: all, error: statsError } = await db
        .from('user_management')
        .select('status, role')
      if (statsError) throw statsError

      setStats({
        total: all.length,
        active: all.filter((u) => u.status === 'active').length,
        pending: all.filter((u) => u.status === 'pending').length,
        suspended: all.filter((u) => u.status === 'suspended').length,
        admins: all.filter((u) => u.role === 'admin').length,
      })

      const from = (page - 1) * PAGE_SIZE
      let query = db.from('user_management').select('*', { count: 'exact' })

      const q = filters.q.trim()
      if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
      if (filters.role !== 'all') query = query.eq('role', filters.role)
      if (filters.status !== 'all') query = query.eq('status', filters.status)

      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1)
      if (error) throw error

      setUsers(data || [])
      setTotalCount(count || 0)
    } catch (err) {
      console.error('Error fetching users:', err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [filters, page])

  const canApprove = (u) => u?.is_admin_applicant && u?.email_verified && u?.status === 'pending'

  const handleApprove = async (u) => {
    if (!canApprove(u)) return
    setSaving(true)
    setModalError('')
    try {
      const { data, error } = await db
        .from('user_management')
        .update({ role: 'admin', status: 'active' })
        .eq('id', u.id)
        .eq('role', 'user')
        .eq('is_admin_applicant', true)
        .eq('email_verified', true)
        .eq('status', 'pending')
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) {
        throw new Error('No account was updated. Check the account status and permissions.')
      }
      logActivity('approve', `Approved ${u.email} as administrator`)
      setSelectedUser(null)
      fetchUsers()
    } catch (err) {
      console.error('Error approving admin applicant:', err.message)
      setModalError('Failed to approve admin applicant. ' + err.message)
      if (!selectedUser) window.alert('Failed to approve admin applicant. ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  const updateStatus = async (u, newStatus) => {
    setSaving(true)
    setModalError('')
    try {
      const { data, error } = await db
        .from('user_management')
        .update({ status: newStatus })
        .eq('id', u.id)
        .select('id')
      if (error) throw error
      if (!data || data.length === 0) throw new Error('No account was updated. Check the RLS policies.')
      logActivity('update', `Changed ${u.email} to ${newStatus}`)
      setSelectedUser(null)
      fetchUsers()
    } catch (err) {
      console.error('Error updating user:', err.message)
      setModalError('Failed to update user. ' + err.message)
    } finally {
      setSaving(false)
    }
  }

 const requestDelete = (u) => {
  setDeleteError('')
  setSelectedUser(null) // close the Manage modal if it's open
  setDeleteTarget(u)
}

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setSaving(true)
    setDeleteError('')
    try {
      const { error } = await db.rpc('admin_delete_user', {
        target_id: deleteTarget.id,
      })
      if (error) throw error
      logActivity('delete', `Deleted account ${deleteTarget.email}`)
      setDeleteTarget(null)
      fetchUsers()
    } catch (err) {
      console.error('Error deleting user:', err.message)
      setDeleteError('Failed to delete user. ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  const copySignupLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/signup`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      window.alert(`${window.location.origin}/signup`)
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const first = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, totalCount)
  const isSelf = (u) => u?.id === meId

  return (
    <>
      <PageHead
        title="User management"
        description="Review administrator requests, adjust account roles, and control who can sign in to the portal."
      >
        <Link className="btn" to="/feedback">
          <MdOutlineChatBubbleOutline /> Feedback inbox
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => setShowInvite(true)}>
          <MdOutlineAdd /> Add user
        </button>
      </PageHead>

      <StatGrid>
        <StatTile
          tone="blue"
          label="Registered users"
          value={stats.total}
          note={`${stats.admins} administrator${stats.admins === 1 ? '' : 's'}`}
          icon={<MdOutlinePeopleAlt />}
        />
        <StatTile tone="green" label="Active" value={stats.active} note="Can sign in today" icon={<MdOutlineCheckCircle />} />
        <StatTile tone="cream" label="Pending approval" value={stats.pending} note="Awaiting a decision" icon={<MdOutlineAccessTime />} />
        <StatTile tone="lime" label="Suspended" value={stats.suspended} note="Access is paused" icon={<MdOutlineLock />} />
      </StatGrid>

      <Panel>
        <PanelHead title="All accounts" subtitle="Search by name or email address">
          <FilterForm
            placeholder="Name or email…"
            values={filters}
            onApply={(v) => {
              setFilters(v)
              setPage(1)
            }}
            selects={[
              {
                key: 'role',
                label: 'Role',
                options: [
                  { value: 'all', label: 'Any role' },
                  { value: 'admin', label: 'Administrator' },
                  { value: 'user', label: 'Visitor / applicant' },
                ],
              },
              {
                key: 'status',
                label: 'Status',
                options: [
                  { value: 'all', label: 'Any status' },
                  { value: 'active', label: 'Active' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'suspended', label: 'Suspended' },
                ],
              },
            ]}
          />
        </PanelHead>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Account type</th>
                <th>Last active</th>
                <th>Email verification</th>
                <th>Status</th>
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="empty">Loading users…</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="empty">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="cell-flex">
                        <Avatar name={u.full_name || u.email} color={u.avatar_color || undefined} size={42} />
                        <div>
                          <span className="cell-main">{u.full_name || 'No name provided'}</span>
                          <span className="cell-sub">{u.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      {u.role === 'admin' ? (
                        <>
                          <Pill tone="blue">Administrator</Pill>
                          {u.phone && <span className="cell-sub">{u.phone}</span>}
                        </>
                      ) : (
                        <span className="cell-main">{u.is_admin_applicant ? 'Admin applicant' : 'Visitor'}</span>
                      )}
                    </td>
                    <td>
                      <span className="cell-main normal">
                        {u.last_active ? timeAgo(u.last_active) : u.status === 'pending' ? 'Pending' : 'Not yet signed in'}
                      </span>
                      <span className="cell-sub">Joined {formatDate(u.created_at)}</span>
                    </td>
                    <td>
                      {u.email_verified ? (
                        <Pill tone="green" plain><MdCheck /> Verified</Pill>
                      ) : (
                        <Pill tone="cream"><MdOutlineAccessTime /> Unverified</Pill>
                      )}
                    </td>
                    <td><Pill status={u.status} /></td>
                    <td>
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setModalError('')
                            setSelectedUser(u)
                          }}
                        >
                          <MdOutlineEdit /> Manage
                        </button>
                        {!u.is_admin_applicant && u.status === 'pending' && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => updateStatus(u, 'active')} disabled={saving}>
                            <MdCheck /> Approve
                          </button>
                        )}
                        {canApprove(u) && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApprove(u)} disabled={saving}>
                            <MdCheck /> Approve
                          </button>
                        )}
                        {!isSelf(u) && (
                          <IconButton label="Delete account" danger onClick={() => requestDelete(u)}>
                            <MdOutlineDeleteOutline />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TableFooter
          summary={`Showing ${first}–${last} of ${totalCount.toLocaleString()} accounts`}
          page={page}
          totalPages={totalPages}
          onChange={setPage}
        />
      </Panel>

      {stats.pending > 0 && (
        <Note tone="cream" icon={<MdOutlineNotificationsNone />}>
          <b>
            {stats.pending} account{stats.pending === 1 ? '' : 's'} awaiting review.
          </b>{' '}
          Approving an admin applicant grants full access to burial records. Approving a visitor only lets them use the mobile app.
        </Note>
      )}

      {selectedUser && (
        <Modal
          title="Manage account"
          onClose={() => setSelectedUser(null)}
          footer={<button type="button" className="btn" onClick={() => setSelectedUser(null)}>Close</button>}
        >
          <div className="cell-flex manage-who">
            <Avatar name={selectedUser.full_name || selectedUser.email} color={selectedUser.avatar_color || undefined} size={46} />
            <div>
              <span className="cell-main">{selectedUser.full_name || 'No name provided'}</span>
              <span className="cell-sub">{selectedUser.email}</span>
            </div>
          </div>
          <p className="manage-status">
            Current status: <Pill status={selectedUser.status} />
          </p>

          {modalError && <p className="form-error">{modalError}</p>}

          <div className="manage-actions">
            {canApprove(selectedUser) && (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={() => handleApprove(selectedUser)}>
                Approve as administrator
              </button>
            )}
            {!canApprove(selectedUser) && selectedUser.status === 'pending' && (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={() => updateStatus(selectedUser, 'active')}>
                Activate account
              </button>
            )}
            {!isSelf(selectedUser) && selectedUser.status === 'active' && (
              <button type="button" className="btn" disabled={saving} onClick={() => updateStatus(selectedUser, 'suspended')}>
                Suspend account
              </button>
            )}
            {selectedUser.status === 'suspended' && (
              <button type="button" className="btn btn-primary" disabled={saving} onClick={() => updateStatus(selectedUser, 'active')}>
                Reactivate account
              </button>
            )}
            {!isSelf(selectedUser) && (
              <button type="button" className="btn btn-danger" disabled={saving} onClick={() => requestDelete(selectedUser)}>
                Delete account
              </button>
            )}
          </div>
        </Modal>
      )}

      {showInvite && (
        <Modal
          title="Add a user"
          onClose={() => setShowInvite(false)}
          footer={<button type="button" className="btn" onClick={() => setShowInvite(false)}>Done</button>}
        >
          <p className="invite-text">
            New accounts are created from the sign-up page. Share this link, then review the request here —
            verified administrator applicants show an <b>Approve</b> button.
          </p>
          <div className="invite-link">
            <code>{`${window.location.origin}/signup`}</code>
            <IconButton label="Copy sign-up link" onClick={copySignupLink}>
              {copied ? <MdCheck /> : <MdOutlineContentCopy />}
            </IconButton>
          </div>
        </Modal>
      )}

      {deleteTarget && (
    <Modal
      title="Delete account"
      onClose={() => !saving && setDeleteTarget(null)}
      footer={
        <>
          <button type="button" className="btn" disabled={saving} onClick={() => setDeleteTarget(null)}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" disabled={saving} onClick={confirmDelete}>
            {saving ? 'Deleting…' : 'Delete account'}
          </button>
        </>
      }
    >
      <div className="cell-flex manage-who">
        <Avatar
          name={deleteTarget.full_name || deleteTarget.email}
          color={deleteTarget.avatar_color || undefined}
          size={46}
        />
        <div>
          <span className="cell-main">{deleteTarget.full_name || 'No name provided'}</span>
          <span className="cell-sub">{deleteTarget.email}</span>
        </div>
      </div>
      <p className="invite-text">
        Are you sure you want to delete this account? This cannot be undone.
      </p>
      {deleteError && <p className="form-error">{deleteError}</p>}
    </Modal>
  )}
    </>
  )
}