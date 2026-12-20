import test from 'node:test'
import assert from 'node:assert/strict'
import { canAssignRole, isSafeReportDataUrl, isSameOriginRequest, MAX_REPORT_FILE_SIZE_BYTES } from '../lib/security'
import { hasPermission } from '../lib/permissions'

test('accepts supported report data URLs', () => {
  assert.equal(isSafeReportDataUrl('data:application/pdf;base64,JVBERi0xLjQ='), true)
  assert.equal(isSafeReportDataUrl('data:image/png;base64,iVBORw0KGgo='), true)
})

test('rejects executable or malformed report URLs', () => {
  assert.equal(isSafeReportDataUrl('javascript:alert(1)'), false)
  assert.equal(isSafeReportDataUrl('data:text/html;base64,PGh0bWw+'), false)
  assert.equal(isSafeReportDataUrl('data:application/pdf,plain-text'), false)
  assert.equal(isSafeReportDataUrl('data:application/pdf;base64,not base64'), false)
})

test('allows reports up to 10 MB and rejects larger files', () => {
  const maxSizeReport = `data:application/pdf;base64,${Buffer.alloc(MAX_REPORT_FILE_SIZE_BYTES).toString('base64')}`
  const oversizedReport = `data:application/pdf;base64,${Buffer.alloc(MAX_REPORT_FILE_SIZE_BYTES + 1).toString('base64')}`
  assert.equal(isSafeReportDataUrl(maxSizeReport), true)
  assert.equal(isSafeReportDataUrl(oversizedReport), false)
})

test('only admins assign supported roles to approved members', () => {
  assert.equal(canAssignRole('SYSTEM_ADMIN', 'PATRON', 'approved'), true)
  assert.equal(canAssignRole('ADMIN', 'SYSTEM_ADMIN', 'approved'), true)
  assert.equal(canAssignRole('SYSTEM_ADMIN', 'MEMBER', 'approved'), true)
  assert.equal(canAssignRole('SYSTEM_ADMIN', 'OG', 'approved'), true)
  assert.equal(canAssignRole('RSL', 'PATRON', 'approved'), false)
  assert.equal(canAssignRole('PATRON', 'TREASURER', 'approved'), false)
  assert.equal(canAssignRole('TREASURER', 'RSL', 'approved'), false)
  assert.equal(canAssignRole('SYSTEM_ADMIN', 'ADMIN', 'approved'), false)
  assert.equal(canAssignRole('SYSTEM_ADMIN', 'TREASURER', 'pending'), false)
  assert.equal(canAssignRole('SECRETARY', 'TREASURER', 'approved'), false)
  assert.equal(canAssignRole('RSL', 'SYSTEM_ADMIN', 'approved'), false)
})

test('same-origin validation accepts same host and rejects cross-origin requests', () => {
  assert.equal(isSameOriginRequest('http://localhost:3000', 'localhost:3000'), true)
  assert.equal(isSameOriginRequest('https://attacker.example', 'localhost:3000'), false)
  assert.equal(isSameOriginRequest(undefined, 'localhost:3000'), true)
})

test('role responsibilities are explicitly covered', () => {
  assert.equal(hasPermission('ADMIN', 'events.manage'), false)
  assert.equal(hasPermission('ADMIN', 'gallery.manage'), true)
  assert.equal(hasPermission('ADMIN', 'inventory.manage'), true)
  assert.equal(hasPermission('TREASURER', 'treasury.read'), true)
  assert.equal(hasPermission('RSL', 'events.manage'), false)
  assert.equal(hasPermission('PATRON', 'inventory.manage'), false)
  assert.equal(hasPermission('MEMBER', 'events.manage'), false)
})