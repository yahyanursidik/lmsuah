import { z } from 'zod';

export const participantName = z.string().trim().min(2, 'Nama minimal 2 karakter.').max(150, 'Nama terlalu panjang.');
export const participantPassword = z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128, 'Kata sandi maksimal 128 karakter.')
  .refine(value => value.trim().length >= 8, 'Gunakan minimal 8 karakter selain spasi di awal dan akhir.');
export const participantPhone = z.string().trim().max(40, 'Nomor telepon terlalu panjang.');
export const newParticipant = z.object({
  name: participantName,
  email: z.string().trim().toLowerCase().email('Alamat email tidak valid.'),
  phone: participantPhone.optional().default(''),
  password: participantPassword,
});
export type NewParticipant = z.infer<typeof newParticipant>;
export const importBatchSize = 10;
export type ImportSummary = { inserted: number; failed: number; errors: { email: string; reason: string }[] };
