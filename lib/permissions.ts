export type AppRole =
  | 'SYSTEM_ADMIN'
  | 'OG'
  | 'TREASURER'
  | 'RSL'
  | 'PATRON'
  | 'SECRETARY'
  | 'QUARTERMASTER'
  | 'DISCIPLINARIAN'
  | 'CREW_LEADER'
  | 'ASSISTANT_CREW_LEADER'
  | 'MEMBER'

export const APP_ROLES: readonly AppRole[] = [
  'SYSTEM_ADMIN',
  'OG',
  'TREASURER',
  'RSL',
  'PATRON',
  'SECRETARY',
  'QUARTERMASTER',
  'DISCIPLINARIAN',
  'CREW_LEADER',
  'ASSISTANT_CREW_LEADER',
  'MEMBER'
]

export const CREW_DIRECTORY_ROLES: readonly Exclude<AppRole, 'MEMBER'>[] = [
  'SYSTEM_ADMIN',
  'OG',
  'TREASURER',
  'RSL',
  'PATRON',
  'SECRETARY',
  'QUARTERMASTER',
  'DISCIPLINARIAN',
  'CREW_LEADER',
  'ASSISTANT_CREW_LEADER'
]

export type Permission =
  | 'treasury.read'
  | 'treasury.create'
  | 'treasury.update'
  | 'treasury.delete'
  | 'members.read'
  | 'members.update'
  | 'members.approve'
  | 'members.remove'
  | 'members.assignRole'
  | 'members.fee.markPaid'
  | 'members.fee.markUnpaid'
  | 'profile.readOwn'
  | 'profile.updateOwn'
  | 'profile.readAny'
  | 'profile.updateAny'
  | 'badges.readOwn'
  | 'badges.updateOwn'
  | 'badges.readAll'
  | 'badges.updateAll'
  | 'events.readPublic'
  | 'events.manage'
  | 'gallery.readPublic'
  | 'gallery.manage'
  | 'inventory.read'
  | 'inventory.manage'
  | 'leadership.readPublic'
  | 'leadership.manage'
  | 'push.readPublicKey'
  | 'push.manageOwn'
  | 'push.sendTest'
  | 'registration.submit'

const SYSTEM_ADMIN_PERMISSIONS: readonly Permission[] = [
  'treasury.read',
  'treasury.create',
  'treasury.update',
  'treasury.delete',
  'members.read',
  'members.update',
  'members.approve',
  'members.remove',
  'members.assignRole',
  'members.fee.markPaid',
  'members.fee.markUnpaid',
  'profile.readOwn',
  'profile.updateOwn',
  'profile.readAny',
  'profile.updateAny',
  'badges.readOwn',
  'badges.updateOwn',
  'badges.readAll',
  'badges.updateAll',
  'events.readPublic',
  'gallery.readPublic',
  'gallery.manage',
  'inventory.read',
  'inventory.manage',
  'leadership.readPublic',
  'leadership.manage',
  'push.readPublicKey',
  'push.manageOwn',
  'push.sendTest',
  'registration.submit'
]

export const READ_ONLY_PERMISSIONS: readonly Permission[] = [
  'treasury.read',
  'members.read',
  'profile.readOwn',
  'events.readPublic',
  'gallery.readPublic',
  'inventory.read',
  'leadership.readPublic',
  'push.readPublicKey'
]

const LEADERSHIP_DIRECTORY_PERMISSIONS: readonly Permission[] = [
  'members.read',
  'profile.readOwn',
  'profile.updateOwn',
  'events.readPublic',
  'gallery.readPublic',
  'leadership.readPublic',
  'push.readPublicKey',
  'registration.submit'
]

const ROLE_PERMISSIONS: Record<AppRole, readonly Permission[]> = {
  SYSTEM_ADMIN: SYSTEM_ADMIN_PERMISSIONS,
  OG: [
    'members.read',
    'profile.readOwn',
    'profile.updateOwn',
    'events.readPublic',
    'events.manage',
    'gallery.readPublic',
    'leadership.readPublic',
    'push.readPublicKey',
    'registration.submit'
  ],
  TREASURER: [
    'treasury.read',
    'members.read',
    'members.fee.markPaid',
    'profile.readOwn',
    'profile.updateOwn',
    'events.readPublic',
    'gallery.readPublic',
    'leadership.readPublic',
    'push.readPublicKey',
    'registration.submit'
  ],
  RSL: READ_ONLY_PERMISSIONS,
  PATRON: READ_ONLY_PERMISSIONS,
  SECRETARY: LEADERSHIP_DIRECTORY_PERMISSIONS,
  QUARTERMASTER: LEADERSHIP_DIRECTORY_PERMISSIONS,
  DISCIPLINARIAN: LEADERSHIP_DIRECTORY_PERMISSIONS,
  CREW_LEADER: LEADERSHIP_DIRECTORY_PERMISSIONS,
  ASSISTANT_CREW_LEADER: LEADERSHIP_DIRECTORY_PERMISSIONS,
  MEMBER: [
    'profile.readOwn',
    'profile.updateOwn',
    'badges.readOwn',
    'badges.updateOwn'
  ]
}

const PUBLIC_PERMISSIONS: readonly Permission[] = [
  'events.readPublic',
  'gallery.readPublic',
  'leadership.readPublic',
  'push.readPublicKey'
]

const PENDING_PERMISSIONS: readonly Permission[] = [
  'profile.readOwn',
  'profile.updateOwn',
  'registration.submit'
]

export function resolveAppRole(role: string | null | undefined): AppRole | null {
  if (!role || role === 'PENDING') return null
  if (role === 'ADMIN' || role === 'SYSTEM_ADMIN') return 'SYSTEM_ADMIN'
  if (role === 'ORGANISING_SECRETARY') return 'OG'
  if (role === 'OG' || role === 'TREASURER' || role === 'RSL' || role === 'PATRON'
    || role === 'SECRETARY' || role === 'QUARTERMASTER' || role === 'DISCIPLINARIAN'
    || role === 'CREW_LEADER' || role === 'ASSISTANT_CREW_LEADER' || role === 'MEMBER') return role
  return 'MEMBER'
}

export function hasPermission(role: string | null | undefined, permission: Permission) {
  if (PUBLIC_PERMISSIONS.includes(permission)) return true
  if (role === 'PENDING') return PENDING_PERMISSIONS.includes(permission)
  const resolvedRole = resolveAppRole(role)
  return resolvedRole !== null && ROLE_PERMISSIONS[resolvedRole].includes(permission)
}

export function canSendNotifications(role: string | null | undefined) {
  const resolvedRole = resolveAppRole(role)
  return resolvedRole === 'SYSTEM_ADMIN'
    || resolvedRole === 'SECRETARY'
    || resolvedRole === 'OG'
    || resolvedRole === 'CREW_LEADER'
    || resolvedRole === 'ASSISTANT_CREW_LEADER'
}

export function permissionStatus(role: string | null | undefined, permission: Permission) {
  if (PUBLIC_PERMISSIONS.includes(permission)) return null
  if (!role) return 401
  return hasPermission(role, permission) ? null : 403
}

export function permissionError(role: string | null | undefined, permission: Permission) {
  const status = permissionStatus(role, permission)
  if (status === null) return null
  return {
    status,
    message: status === 401 ? 'Unauthorized' : 'Forbidden'
  }
}

export function getRolePermissions(role: string | null | undefined) {
  const resolvedRole = resolveAppRole(role)
  return resolvedRole ? ROLE_PERMISSIONS[resolvedRole] : []
}
