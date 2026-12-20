import { z } from 'zod'
import { KU_SCHOOLS } from '@/lib/ku-schools'

export function normalizeKenyanMobilePhone(value: string) {
  const compact = value.trim().replace(/[\s()-]/g, '')
  const local = compact.startsWith('+254')
    ? compact.slice(4)
    : compact.startsWith('254')
      ? compact.slice(3)
      : compact.startsWith('0')
        ? compact.slice(1)
        : compact

  return /^7\d{8}$/.test(local) ? `+254${local}` : null
}

export function normalizeRegistrationNumber(value: string) {
  return value.normalize('NFKC').trim().toUpperCase()
}

export const kuRegistrationNumberSchema = z.string()
  .trim()
  .transform(normalizeRegistrationNumber)
  .pipe(z.string().regex(
    /^[A-Z0-9]{2,5}\/\d{3,6}\/\d{4}$/,
    'Use the KU format, for example E35/1234/2023.'
  ))

export const usernameSchema = z.string()
  .trim()
  .toLowerCase()
  .pipe(z.string().regex(
    /^[a-z0-9_]{3,20}$/,
    'Username must be 3-20 characters using lowercase letters, numbers, or underscores.'
  ))

export function isKuEmail(value: string) {
  const email = value.trim().toLowerCase()
  const domain = email.split('@')[1]
  const allowedDomains = (process.env.KU_EMAIL_DOMAINS || 'students.ku.ac.ke,ku.ac.ke')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

  return !!domain && allowedDomains.includes(domain)
}

export function isAllowedGoogleRegistrationEmail(email: string, adminEmail?: string) {
  const normalizedEmail = email.trim().toLowerCase()
  return normalizedEmail.endsWith('@students.ku.ac.ke')
    || (!!adminEmail && normalizedEmail === adminEmail.trim().toLowerCase())
}

export const memberFormPayloadSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(9).max(24).transform(normalizeKenyanMobilePhone)
    .pipe(z.string().regex(/^\+2547\d{8}$/)),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase())
    .refine(isKuEmail, 'Use a valid Kenyatta University email address.'),
  registrationNumber: kuRegistrationNumberSchema,
  course: z.string().trim().min(2).max(160),
  yearOfStudy: z.coerce.number().int().min(1).max(8),
  roleInCrew: z.string().trim().min(1).max(100)
}).strict()

export const adminCreateMemberSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase())
    .refine(isKuEmail, 'Use a valid Kenyatta University email address.'),
  phone: z.string().trim().min(9).max(24).transform(normalizeKenyanMobilePhone)
    .pipe(z.string().regex(/^\+2547\d{8}$/)),
  registrationNumber: kuRegistrationNumberSchema,
  school: z.enum(KU_SCHOOLS),
  course: z.string().trim().min(2).max(160),
  yearOfStudy: z.coerce.number().int().min(1).max(5)
}).strict()

export const memberPasswordSchema = z.string()
  .min(12)
  .max(128)
  .regex(/[a-z]/, 'Password must contain a lowercase letter.')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
  .regex(/\d/, 'Password must contain a number.')
