export type OnboardingAccent = {
  primary: string;
  secondary: string;
  glowDark: string;
  glowLight: string;
  badgeBgDark: string;
  badgeBgLight: string;
  badgeBorderDark: string;
  badgeBorderLight: string;
};

export type OnboardingSlideConfig = {
  id: string;
  stepNumber: string;
  eyebrow: string;
  titleLine1: string;
  titleAccent: string;
  description: string;
  accent: OnboardingAccent;
  highlights: string[];
};

export const SLIDE_COUNT = 3;
export const MAX_INDEX = SLIDE_COUNT - 1;

const SHARED_TIMELY_ACCENT: OnboardingAccent = {
  primary: '#2F5AC6',
  secondary: '#6591FF',
  glowDark: 'rgba(47, 90, 198, 0.36)',
  glowLight: 'rgba(57, 106, 230, 0.16)',
  badgeBgDark: 'rgba(50, 94, 204, 0.2)',
  badgeBgLight: 'rgba(50, 94, 204, 0.1)',
  badgeBorderDark: 'rgba(101, 145, 255, 0.38)',
  badgeBorderLight: 'rgba(50, 94, 204, 0.24)',
};

export const ONBOARDING_SLIDES: OnboardingSlideConfig[] = [
  {
    id: 'issues',
    stepNumber: '01',
    eyebrow: 'ISSUES',
    titleLine1: 'Plan with',
    titleAccent: 'Issues.',
    description: 'Plan, assign, and track every task clearly.',
    accent: SHARED_TIMELY_ACCENT,
    highlights: ['Priorities', 'Assignees', 'Labels'],
  },
  {
    id: 'cycles',
    stepNumber: '02',
    eyebrow: 'CYCLES',
    titleLine1: 'Move with',
    titleAccent: 'Cycles.',
    description: 'Run focused sprints with steady momentum.',
    accent: SHARED_TIMELY_ACCENT,
    highlights: ['Sprints', 'Velocity', 'Burndown'],
  },
  {
    id: 'modules',
    stepNumber: '03',
    eyebrow: 'MODULES',
    titleLine1: 'Break into',
    titleAccent: 'Modules.',
    description: 'Turn big launches into clear milestones.',
    accent: SHARED_TIMELY_ACCENT,
    highlights: ['Milestones', 'Progress', 'Clarity'],
  },
];

export const ONBOARDING_ACCENT_COLORS = ONBOARDING_SLIDES.map(
  s => s.accent.primary,
);

export const ONBOARDING_SECONDARY_COLORS = ONBOARDING_SLIDES.map(
  s => s.accent.secondary,
);

export const getOnboardingSurfacePalette = (isDark: boolean) => ({
  bg: isDark ? '#0A0B0F' : '#F3F6FC',
  surface: isDark ? '#141720' : '#FFFFFF',
  surfaceElevated: isDark ? '#1B1F2B' : '#FFFFFF',
  surfaceMuted: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)',
  glassBg: isDark ? 'rgba(20, 23, 32, 0.72)' : 'rgba(255, 255, 255, 0.78)',
  border: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)',
  borderStrong: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.13)',
  textPrimary: isDark ? '#F5F7FA' : '#0F172A',
  textSecondary: isDark ? '#A3ADBF' : '#475569',
  textMuted: isDark ? '#6B768B' : '#8592A6',
  gridDot: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.075)',
  ringStroke: isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(15, 23, 42, 0.08)',
  trackBg: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.1)',
});

export const SPRING_CONFIG = {
  damping: 22,
  stiffness: 180,
  mass: 0.85,
} as const;
