import assert from 'node:assert/strict'
import test from 'node:test'
import { canSendNotifications, getRolePermissions, hasPermission, permissionError, permissionStatus, READ_ONLY_PERMISSIONS, resolveAppRole } from '../lib/permissions'

test('legacy administrators resolve to SYSTEM_ADMIN permissions', () => {
  assert.equal(resolveAppRole('ADMIN'), 'SYSTEM_ADMIN')
  assert.equal(resolveAppRole('SYSTEM_ADMIN'), 'SYSTEM_ADMIN')
  assert.equal(hasPermission('SYSTEM_ADMIN', 'members.remove'), true)
  assert.equal(hasPermission('ADMIN', 'members.assignRole'), true)
  assert.equal(permissionStatus('SYSTEM_ADMIN', 'events.manage'), 403)
})

test('RSL and PATRON share read-only access and have no badge access', () => {
  assert.equal(getRolePermissions('RSL'), READ_ONLY_PERMISSIONS)
  assert.equal(getRolePermissions('PATRON'), READ_ONLY_PERMISSIONS)
  assert.deepEqual(getRolePermissions('PATRON'), getRolePermissions('RSL'))
  for (const role of ['RSL', 'PATRON']) {
    assert.equal(hasPermission(role, 'treasury.read'), true)
    assert.equal(hasPermission(role, 'members.read'), true)
    assert.equal(hasPermission(role, 'inventory.read'), true)
    assert.equal(hasPermission(role, 'gallery.readPublic'), true)
    assert.equal(hasPermission(role, 'badges.readAll'), false)
    assert.equal(hasPermission(role, 'badges.readOwn'), false)
    for (const permission of [
      'treasury.create', 'treasury.update', 'treasury.delete',
      'members.update', 'members.approve', 'members.remove', 'members.assignRole',
      'members.fee.markPaid', 'members.fee.markUnpaid',
      'profile.updateOwn', 'profile.updateAny',
      'badges.updateOwn', 'badges.updateAll', 'badges.readAll', 'badges.readOwn',
      'events.manage', 'gallery.manage', 'inventory.manage',
      'leadership.manage',
      'push.manageOwn', 'push.sendTest', 'registration.submit'
    ] as const) {
      assert.equal(permissionStatus(role, permission), 403, `${role} must be denied ${permission}`)
    }
  }
})

test('Treasurer can read and mark paid but cannot remove or change member roles', () => {
  assert.equal(hasPermission('TREASURER', 'treasury.read'), true)
  assert.equal(hasPermission('TREASURER', 'members.read'), true)
  assert.equal(hasPermission('TREASURER', 'members.fee.markPaid'), true)
  assert.equal(permissionStatus('TREASURER', 'members.fee.markUnpaid'), 403)
  assert.equal(permissionStatus('TREASURER', 'members.remove'), 403)
  assert.equal(permissionStatus('TREASURER', 'members.assignRole'), 403)
  assert.equal(permissionStatus('TREASURER', 'treasury.create'), 403)
  assert.equal(permissionStatus('TREASURER', 'events.manage'), 403)
})

test('only the Organising Secretary can manage events and all seven crew offices can read members', () => {
  assert.equal(hasPermission('OG', 'events.manage'), true)
  assert.equal(hasPermission('OG', 'members.read'), true)
  assert.equal(permissionStatus('SYSTEM_ADMIN', 'events.manage'), 403)
  for (const role of ['SECRETARY', 'OG', 'TREASURER', 'QUARTERMASTER', 'DISCIPLINARIAN', 'CREW_LEADER', 'ASSISTANT_CREW_LEADER']) {
    assert.equal(hasPermission(role, 'members.read'), true, `${role} should see the crew directory`)
  }
  for (const role of ['RSL', 'PATRON']) {
    assert.equal(hasPermission(role, 'members.read'), true)
    assert.equal(hasPermission(role, 'events.manage'), false)
  }
})

test('Member can view and edit their own profile and badges only', () => {
  assert.equal(permissionStatus('MEMBER', 'treasury.read'), 403)
  assert.equal(permissionStatus('MEMBER', 'members.read'), 403)
  assert.equal(hasPermission('MEMBER', 'profile.readOwn'), true)
  assert.equal(hasPermission('MEMBER', 'profile.updateOwn'), true)
  assert.equal(hasPermission('MEMBER', 'badges.readOwn'), true)
  assert.equal(hasPermission('MEMBER', 'badges.updateOwn'), true)
  assert.equal(permissionStatus('MEMBER', 'profile.readAny'), 403)
  assert.equal(permissionStatus('MEMBER', 'badges.readAll'), 403)
  assert.equal(permissionStatus('MEMBER', 'push.manageOwn'), 403)
  assert.equal(permissionStatus('MEMBER', 'push.sendTest'), 403)
  assert.equal(permissionStatus('MEMBER', 'registration.submit'), 403)
})

test('unknown legacy roles receive only member permissions, and pending users receive none', () => {
  assert.equal(resolveAppRole('UNKNOWN_ROLE'), 'MEMBER')
  assert.equal(resolveAppRole('ORGANISING_SECRETARY'), 'OG')
  assert.equal(hasPermission('SECRETARY', 'members.read'), true)
  assert.equal(permissionStatus('SECRETARY', 'treasury.read'), 403)
  assert.equal(hasPermission('PENDING', 'profile.updateOwn'), true)
  assert.equal(permissionStatus('PENDING', 'treasury.read'), 403)
  assert.equal(permissionError(null, 'members.read')?.status, 401)
})

test('unlisted permissions are denied to ordinary members by default', () => {
  assert.equal(permissionStatus('MEMBER', 'inventory.manage'), 403)
  assert.equal(permissionStatus('MEMBER', 'members.remove'), 403)
})

test('only administrators and designated crew officers can send notifications', () => {
  for (const role of ['ADMIN', 'SYSTEM_ADMIN', 'SECRETARY', 'OG', 'ORGANISING_SECRETARY', 'CREW_LEADER', 'ASSISTANT_CREW_LEADER']) {
    assert.equal(canSendNotifications(role), true, `${role} should be able to send notifications`)
  }
  for (const role of ['TREASURER', 'QUARTERMASTER', 'DISCIPLINARIAN', 'RSL', 'PATRON', 'MEMBER', 'PENDING']) {
    assert.equal(canSendNotifications(role), false, `${role} should not be able to send notifications`)
  }
  assert.equal(canSendNotifications(null), false)
})

test('public read APIs remain available without a session and pending users can finish profiles', () => {
  assert.equal(permissionStatus(null, 'events.readPublic'), null)
  assert.equal(permissionStatus(null, 'gallery.readPublic'), null)
  assert.equal(permissionStatus(null, 'leadership.readPublic'), null)
  assert.equal(permissionStatus('PENDING', 'profile.readOwn'), null)
  assert.equal(permissionStatus('PENDING', 'profile.updateOwn'), null)
})
