import assert from 'node:assert/strict'
import test from 'node:test'
import {
  adminCreateMemberSchema,
  isAllowedGoogleRegistrationEmail,
  isKuEmail,
  kuRegistrationNumberSchema,
  memberFormPayloadSchema,
  memberPasswordSchema,
  normalizeKenyanMobilePhone,
  normalizeRegistrationNumber,
  usernameSchema
} from '../lib/member-intake'

test('normalizes supported Kenyan mobile phone formats', () => {
  assert.equal(normalizeKenyanMobilePhone('0712 345 678'), '+254712345678')
  assert.equal(normalizeKenyanMobilePhone('254712345678'), '+254712345678')
  assert.equal(normalizeKenyanMobilePhone('+254 (712) 345-678'), '+254712345678')
  assert.equal(normalizeKenyanMobilePhone('0112345678'), null)
  assert.equal(normalizeKenyanMobilePhone('not a phone'), null)
})

test('trims and uppercases registration numbers', () => {
  assert.equal(normalizeRegistrationNumber('  q/1234/2024 '), 'Q/1234/2024')
})

test('validates KU registration number format and normalizes case', () => {
  assert.equal(kuRegistrationNumberSchema.parse(' e35/1234/2023 '), 'E35/1234/2023')
  assert.equal(kuRegistrationNumberSchema.parse('i13s/12345/2024'), 'I13S/12345/2024')
  assert.equal(kuRegistrationNumberSchema.safeParse('Q/1234/2024').success, false)
  assert.equal(kuRegistrationNumberSchema.safeParse('E35-1234-2023').success, false)
})

test('normalizes and validates usernames', () => {
  assert.equal(usernameSchema.parse('  Rover_Scout23 '), 'rover_scout23')
  assert.equal(usernameSchema.safeParse('ab').success, false)
  assert.equal(usernameSchema.safeParse('rover-scout').success, false)
  assert.equal(usernameSchema.safeParse('a'.repeat(21)).success, false)
})

test('Google registration accepts only KU student email or configured admin email', () => {
  assert.equal(isAllowedGoogleRegistrationEmail('ROVER@students.ku.ac.ke'), true)
  assert.equal(isAllowedGoogleRegistrationEmail('admin@gmail.com', 'ADMIN@gmail.com'), true)
  assert.equal(isAllowedGoogleRegistrationEmail('other@ku.ac.ke', 'admin@gmail.com'), false)
  assert.equal(isAllowedGoogleRegistrationEmail('student@students.ku.ac.ke.evil', 'admin@gmail.com'), false)
})

test('member form payload accepts KU emails and returns normalized fields', () => {
  const parsed = memberFormPayloadSchema.safeParse({
    fullName: '  Rover Member ',
    phone: '0712345678',
    email: 'ROVER@students.ku.ac.ke',
    registrationNumber: ' e35/1234/2024 ',
    course: 'Computer Science',
    yearOfStudy: '3',
    roleInCrew: 'Crew Leader'
  })

  assert.equal(parsed.success, true)
  if (!parsed.success) return
  assert.equal(parsed.data.phone, '+254712345678')
  assert.equal(parsed.data.email, 'rover@students.ku.ac.ke')
  assert.equal(parsed.data.registrationNumber, 'E35/1234/2024')
  assert.equal(parsed.data.yearOfStudy, 3)
})

test('member form rejects non-KU domains and unsupported phone numbers', () => {
  assert.equal(isKuEmail('person@example.com'), false)
  assert.equal(memberFormPayloadSchema.safeParse({
    fullName: 'Rover Member',
    phone: '0112345678',
    email: 'person@example.com',
    registrationNumber: 'E35/1234/2024',
    course: 'Scouting',
    yearOfStudy: 1,
    roleInCrew: 'Member'
  }).success, false)
})

test('admin member creation validates and normalizes member details', () => {
  const parsed = adminCreateMemberSchema.safeParse({
    name: '  Rover Member ',
    email: 'ROVER@students.ku.ac.ke',
    phone: '0712 345 678',
    registrationNumber: ' e35/1234/2024 ',
    school: 'School of Engineering',
    course: 'Computer Science',
    yearOfStudy: '3'
  })

  assert.equal(parsed.success, true)
  if (!parsed.success) return
  assert.equal(parsed.data.name, 'Rover Member')
  assert.equal(parsed.data.email, 'rover@students.ku.ac.ke')
  assert.equal(parsed.data.phone, '+254712345678')
  assert.equal(parsed.data.registrationNumber, 'E35/1234/2024')
  assert.equal(parsed.data.yearOfStudy, 3)
})

test('admin member creation rejects invalid school and non-KU email', () => {
  assert.equal(adminCreateMemberSchema.safeParse({
    name: 'Rover Member',
    email: 'person@example.com',
    phone: '0712345678',
    registrationNumber: 'E35/1234/2024',
    school: 'An unknown school',
    course: 'Scouting',
    yearOfStudy: 1
  }).success, false)
})

test('new passwords must meet minimum length and character requirements', () => {
  assert.equal(memberPasswordSchema.safeParse('CrewPassword2026').success, true)
  assert.equal(memberPasswordSchema.safeParse('short').success, false)
  assert.equal(memberPasswordSchema.safeParse('lowercasepassword123').success, false)
})
