import { SubjectCategory } from '../types/solver';

export const COLORS = {
  background: '#0B0F1A',
  surface: '#131A2A',
  card: '#1C263B',
  cardBorder: '#2A3650',
  primary: '#6366F1',
  primaryDark: '#4F46E5',
  primarySoft: 'rgba(99, 102, 241, 0.16)',
  accent: '#22D3EE',
  accentSoft: 'rgba(34, 211, 238, 0.14)',
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.14)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  error: '#F43F5E',
  errorSoft: 'rgba(244, 63, 94, 0.14)',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  overlayDark: 'rgba(6, 10, 19, 0.72)',
  overlayGlass: 'rgba(19, 26, 42, 0.78)',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const SUBJECT_COLORS: Record<
  SubjectCategory,
  { text: string; bg: string; border: string }
> = {
  math: {
    text: '#818CF8',
    bg: 'rgba(99, 102, 241, 0.16)',
    border: 'rgba(99, 102, 241, 0.4)',
  },
  physics: {
    text: '#22D3EE',
    bg: 'rgba(34, 211, 238, 0.14)',
    border: 'rgba(34, 211, 238, 0.4)',
  },
  chemistry: {
    text: '#34D399',
    bg: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.4)',
  },
  biology: {
    text: '#FBBF24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.4)',
  },
  'general-stem': {
    text: '#C084FC',
    bg: 'rgba(192, 132, 252, 0.14)',
    border: 'rgba(192, 132, 252, 0.4)',
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;
