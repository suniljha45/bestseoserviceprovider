import { z } from "zod";

export const INQUIRY_STATUSES = ["new", "contacted", "in_progress", "converted", "rejected"] as const;

const phone = z
  .string()
  .trim()
  .max(25)
  .refine((v) => v === "" || /^[+\d][\d\s()-]{6,24}$/.test(v), "Please enter a valid phone number");

const website = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/.*)?$/i.test(v), "Please enter a valid website");

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email");

/** Standard contact form: name + email required, everything else optional. */
export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  email: z.string().trim().max(200).pipe(z.email("Please enter a valid email")),
  phone,
  website,
  service: z.string().trim().max(100),
  message: z.string().trim().max(5000),
  sourcePage: z.string().max(300).optional(),
});

/** Popup quick form: name + phone required (we reply on WhatsApp/phone), email optional. */
export const quickInquirySchema = inquirySchema.extend({
  email: optionalEmail,
  phone: phone.refine((v) => v.length > 0, "Please enter your phone number"),
});

/** "Let's discuss your project" form: name + phone required; email, service and message optional. */
export const projectInquirySchema = inquirySchema.extend({
  email: optionalEmail,
  phone: phone.refine((v) => v.length > 0, "Please enter your phone number"),
});

export type InquiryInput = z.infer<typeof inquirySchema>;

/** Stored message must be 10+ characters (DB constraint). */
export const ensureMessage = (m: string) => (m.trim().length >= 10 ? m.trim() : `${m.trim() ? `${m.trim()} — ` : ""}No details provided.`);
