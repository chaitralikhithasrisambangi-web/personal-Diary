export interface Owner {
  id: string;
  displayName: string;
  passcodeChangedAt: string | null;
  createdAt: string;
}

export type User = Owner;

export interface AppSettings {
  id: string;
  userId: string;
  themeVariant: 'vintage-mocha' | 'warm-parchment' | 'espresso-evening';
  fontScale: 'compact' | 'comfortable' | 'spacious';
  autosaveEnabled: boolean;
  autosaveIntervalSec: number;
  defaultYear: number;
  showDailyPrompt: boolean;
  showFloralAccents: boolean;
  journalTitle: string;
  journalTagline: string;
}

export interface WellnessRecord {
  id?: string;
  exercised: boolean;
  exerciseHours: number;
  exerciseMinutes: number;
  exerciseType: string;
  otherActivities: string;
  howWasMyDay: string;
  notes: string;
}

export interface AdventureRecord {
  id?: string;
  wentOutside: boolean;
  destination: string;
  reason: string;
  activities: string;
  companions: string;
  experience: string;
  memorableMoments: string;
  notes: string;
}

export interface LifeJournalRecord {
  id?: string;
  collegeAttendance: '' | 'YES' | 'NO' | 'HOLIDAY';
  classesAttended: string;
  collegeActivities: string;
  peopleMet: string;
  placesVisited: string;
  whatIAte: string;
  whatIDid: string;
  feelings: string;
  feelingsNotes: string;
  favouriteMoment: string;
  littleThings: string;
  conversations: string;
  interestingIncidents: string;
  homeActivities: string;
  happyMoments: string;
  challenges: string;
  otherActivities: string;
  dearDiary: string;
}

export interface LearningRecord {
  id?: string;
  learnedNew: boolean;
  title: string;
  category:
    | ''
    | 'Technology'
    | 'Programming'
    | 'Communication'
    | 'General Knowledge'
    | 'College Studies'
    | 'Personal Development'
    | 'Other';
  whatLearned: string;
  howLearned: string;
  notes: string;
}

export interface DailyEntry {
  id: string;
  ownerId: string;
  entryDate: string;
  year: number;
  month: number;
  day: number;
  createdAt: string;
  updatedAt: string;
  wellness: WellnessRecord | null;
  adventure: AdventureRecord | null;
  lifeJournal: LifeJournalRecord | null;
  learning: LearningRecord | null;
}

export interface Dream {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: DreamCategory;
  targetDate: string | null;
  completed: boolean;
  completedAt: string | null;
  year: number;
  createdAt: string;
  updatedAt: string;
}

export type DreamCategory =
  | 'Education'
  | 'Career'
  | 'Personal Growth'
  | 'Skills'
  | 'Experiences'
  | 'Health and Wellness'
  | 'Travel'
  | 'Other';

export const DREAM_CATEGORIES: DreamCategory[] = [
  'Education',
  'Career',
  'Personal Growth',
  'Skills',
  'Experiences',
  'Health and Wellness',
  'Travel',
  'Other',
];

export const LEARNING_CATEGORIES = [
  'Technology',
  'Programming',
  'Communication',
  'General Knowledge',
  'College Studies',
  'Personal Development',
  'Other',
] as const;

export interface Album {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  _count?: { memories: number };
}

export interface ScrapbookPhoto {
  id: string;
  memoryId: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
  createdAt: string;
}

export interface ScrapbookMemory {
  id: string;
  ownerId: string;
  albumId: string | null;
  title: string;
  caption: string;
  description: string;
  memoryDate: string;
  year: number;
  month: number;
  day: number;
  createdAt: string;
  updatedAt: string;
  album: { id: string; name: string } | null;
  photos: ScrapbookPhoto[];
}

export interface CalendarDayMarker {
  date: string;
  hasDiary: boolean;
  hasPhotos: boolean;
  photoCount: number;
  memoryCount: number;
  summary: {
    exercised: boolean;
    wentOutside: boolean;
    learnedNew: boolean;
    hasDearDiary: boolean;
  } | null;
}

export interface BackupEntry {
  name: string;
  createdAt: string;
  sizeBytes: number;
  photoCount: number;
}
