import { db } from './db'

// Table names used by the added features. Change them here if yours differ.
export const TABLES = {
  announcements: 'announcement_management',
  activity: 'activity_log',
  cemetery: 'cemetery_info',
}

// Records an event. Never throws, so a missing table never blocks login/logout.
export async function logActivity(action, description) {
  try {
    const {
      data: { user },
    } = await db.auth.getUser()
    if (!user) return

    const { data: profile } = await db
      .from('user_management')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle()

    const { error } = await db.from(TABLES.activity).insert([
      {
        user_id: user.id,
        action,
        description,
        actor_name: profile?.full_name || user.email,
      },
    ])
    if (error) console.error('Activity log skipped:', error.message)
  } catch (err) {
    console.error('Activity log skipped:', err.message)
  }
}

export async function signOutAdmin() {
  await logActivity('logout', 'Signed out of the administrator portal')
  const { error } = await db.auth.signOut()
  return error || null
}