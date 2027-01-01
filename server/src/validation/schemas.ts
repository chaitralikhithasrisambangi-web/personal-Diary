import { z } from 'zod';
import { isValidDateStr } from '../lib/dates.js';

export const dateStrSchema = z
  .string()
  .trim()
  .refine(isValidDateStr, { message: 'Date must be a valid YYYY-MM-DD date.' });

export const optionalDateStrSchema = z
  .union([dateStrSchema, z.literal(''), z.null(), z.undefined()])
  .transform((v) => (!v ? null : v));

export const loginSchema = z.object({
  passcode: z.string().min(1, 'Please enter your passcode.').max(128),
});

export const setupPasscodeSchema = z
  .object({
    passcode: z
      .string()
      .min(4, 'Passcode must be at least 4 characters long.')
      .max(128, 'Passcode is too long.'),
    confirmPasscode: z.string().min(1, 'Please confirm your passcode.'),
  })
  .refine((data) => data.passcode === data.confirmPasscode, {
    message: 'Passcode and confirmation do not match.',
    path: ['confirmPasscode'],
  });

export const changePasscodeSchema = z.object({
  currentPasscode: z.string().min(1, 'Current passcode is required.'),
  newPasscode: z
    .string()
    .min(4, 'New passcode must be at least 4 characters long.')
    .max(128, 'New passcode is too long.'),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
});

export const wellnessSchema = z.object({
  exercised: z.boolean().default(false),
  exerciseHours: z.coerce.number().int().min(0).max(24).default(0),
  exerciseMinutes: z.coerce.number().int().min(0).max(59).default(0),
  exerciseType: z.string().max(200).default(''),
  otherActivities: z.string().max(2000).default(''),
  howWasMyDay: z.string().max(300).default(''),
  notes: z.string().max(5000).default(''),
});

export const adventureSchema = z.object({
  wentOutside: z.boolean().default(false),
  destination: z.string().max(300).default(''),
  reason: z.string().max(500).default(''),
  activities: z.string().max(2000).default(''),
  companions: z.string().max(500).default(''),
  experience: z.string().max(3000).default(''),
  memorableMoments: z.string().max(3000).default(''),
  notes: z.string().max(5000).default(''),
});

export const lifeJournalSchema = z.object({
  collegeAttendance: z.enum(['', 'YES', 'NO', 'HOLIDAY']).default(''),
  classesAttended: z.string().default(''),
  collegeActivities: z.string().default(''),
  peopleMet: z.string().default(''),
  placesVisited: z.string().default(''),
  whatIAte: z.string().default(''),
  whatIDid: z.string().default(''),
  feelings: z.string().default(''),
  feelingsNotes: z.string().default(''),
  favouriteMoment: z.string().default(''),
  littleThings: z.string().default(''),
  conversations: z.string().default(''),
  interestingIncidents: z.string().default(''),
  homeActivities: z.string().default(''),
  happyMoments: z.string().default(''),
  challenges: z.string().default(''),
  otherActivities: z.string().default(''),
  dearDiary: z.string().default(''),
});

export const learningCategories = [
  '',
  'Technology',
  'Programming',
  'Communication',
  'General Knowledge',
  'College Studies',
  'Personal Development',
  'Other',
] as const;

export const learningSchema = z.object({
  learnedNew: z.boolean().default(false),
  title: z.string().max(250).default(''),
  category: z.enum(learningCategories).default(''),
  whatLearned: z.string().max(5000).default(''),
  howLearned: z.string().max(2000).default(''),
  notes: z.string().max(5000).default(''),
});

export const upsertDailyEntrySchema = z.object({
  entryDate: dateStrSchema,
  wellness: wellnessSchema.partial().optional(),
  adventure: adventureSchema.partial().optional(),
  lifeJournal: lifeJournalSchema.partial().optional(),
  learning: learningSchema.partial().optional(),
});

export const dreamCategories = [
  'Education',
  'Career',
  'Personal Growth',
  'Skills',
  'Experiences',
  'Health and Wellness',
  'Travel',
  'Other',
] as const;

export const createDreamSchema = z.object({
  title: z.string().trim().min(1, 'Dream title is required.').max(200),
  description: z.string().max(3000).default(''),
  category: z.enum(dreamCategories),
  targetDate: optionalDateStrSchema,
  year: z.coerce.number().int().min(2000).max(2200).default(2027),
});

export const updateDreamSchema = z.object({
  title: z.string().trim().min(1, 'Dream title is required.').max(200).optional(),
  description: z.string().max(3000).optional(),
  category: z.enum(dreamCategories).optional(),
  targetDate: z
    .union([dateStrSchema, z.literal(''), z.null()])
    .transform((v) => (v === '' ? null : v))
    .optional(),
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  completed: z.boolean().optional(),
});

export const createAlbumSchema = z.object({
  name: z.string().trim().min(1, 'Album name is required.').max(100),
  description: z.string().max(1000).default(''),
});

export const updateAlbumSchema = createAlbumSchema.partial();

export const createMemorySchema = z.object({
  title: z.string().trim().max(200).optional().default(''),
  caption: z.string().max(400).default(''),
  description: z.string().max(3000).default(''),
  memoryDate: dateStrSchema,
  albumId: z
    .union([z.string().uuid(), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (!v ? null : v)),
});

export const updateMemorySchema = createMemorySchema.partial();

export const updateSettingsSchema = z.object({
  themeVariant: z.enum(['vintage-mocha', 'warm-parchment', 'espresso-evening']).optional(),
  fontScale: z.enum(['compact', 'comfortable', 'spacious']).optional(),
  autosaveEnabled: z.boolean().optional(),
  autosaveIntervalSec: z.coerce.number().int().min(2).max(60).optional(),
  defaultYear: z.coerce.number().int().min(2020).max(2100).optional(),
  showDailyPrompt: z.boolean().optional(),
  showFloralAccents: z.boolean().optional(),
  journalTitle: z.string().trim().min(1).max(80).optional(),
  journalTagline: z.string().trim().min(1).max(160).optional(),
});
