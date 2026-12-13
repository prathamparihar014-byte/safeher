import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{8,15}$/, 'Phone must be 8-15 digits')
    .optional()
    .or(z.literal('')),
  language: z.enum(['en', 'hi', 'gu']).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  silentSos: z.boolean().optional(),
  medicalInfo: z
    .object({
      bloodGroup: z.string().trim().max(16).optional(),
      allergies: z.string().trim().max(300).optional(),
      conditions: z.string().trim().max(300).optional(),
      medications: z.string().trim().max(300).optional(),
      emergencyNotes: z.string().trim().max(500).optional(),
    })
    .optional(),
});
