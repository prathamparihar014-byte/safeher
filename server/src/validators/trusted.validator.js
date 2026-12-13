import { z } from 'zod';

export const inviteTrustedSchema = z
  .object({
    email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{8,15}$/, 'Invalid phone number')
      .optional()
      .or(z.literal('')),
    nickname: z.string().trim().max(60).optional(),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: 'Provide an email or phone number to invite',
    path: ['email'],
  });

export const redeemPairingCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'Pairing code must be a 6-digit number'),
  nickname: z.string().trim().max(60).optional(),
});

export const respondPairingSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  nickname: z.string().trim().max(60).optional(),
});

export const updatePermissionsSchema = z.object({
  nickname: z.string().trim().max(60).optional(),
  permissions: z
    .object({
      viewLocation: z.boolean().optional(),
      receiveAlerts: z.boolean().optional(),
      viewMedicalOnSos: z.boolean().optional(),
    })
    .optional(),
});
