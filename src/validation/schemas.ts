import * as yup from 'yup';

const emailRule = yup
  .string()
  .trim()
  .required('*Enter your email')
  .test(
    'no-leading-uppercase',
    "*First letter can't be uppercase",
    val => !val || val[0] === val[0].toLowerCase(),
  )
  .email('*Please enter a valid email');

export const magicSignInEmailSchema = yup.object({
  email: emailRule,
});

export const magicSignInVerifySchema = yup.object({
  email: emailRule,
  code: yup.string().trim().required('Please enter the code'),
});

export const selfHostedSignInSchema = yup.object({
  email: emailRule,
  password: yup.string().required('*Enter your password'),
});

export const signUpSchema = yup.object({
  email: emailRule,
  password: yup
    .string()
    .min(6, 'Password must be at least 6 characters')
    .required('*Enter your password'),
  confirmPassword: yup
    .string()
    .required('*Confirm your password')
    .oneOf([yup.ref('password')], '*Password does not match'),
});

export const forgotPasswordSchema = yup.object({
  email: emailRule,
});

export const resetPasswordSchema = yup.object({
  token: yup.string().trim().required('Reset token is required'),
  password: yup
    .string()
    .min(6, 'Password must be at least 6 characters')
    .required('*Enter new password'),
  confirmPassword: yup
    .string()
    .required('*Confirm your password')
    .oneOf([yup.ref('password')], '*Password does not match'),
});

export const setupProfileSchema = yup.object({
  firstName: yup.string().trim().required('*Enter your first name'),
  lastName: yup.string().trim().required('*Enter your last name'),
  role: yup.string().required('Select your role'),
});

export const profileDetailSchema = yup.object({
  firstName: yup
    .string()
    .trim()
    .required('Please enter first name')
    .min(1, "First name can't be empty.")
    .max(50, 'First name must be 50 characters or less'),
  lastName: yup
    .string()
    .max(50, 'Last name must be 50 characters or less')
    .optional(),
  displayName: yup
    .string()
    .required('Display name is required.')
    .test(
      'not-empty',
      "Display name can't be empty.",
      val => Boolean(val && val.trim().length >= 1),
    )
    .test(
      'no-double-spaces',
      "Display name can't have two consecutive spaces.",
      val => !val || !val.includes('  '),
    )
    .test(
      'max-non-space',
      'Display name must be less than 20 characters long.',
      val => !val || val.replace(/\s/g, '').length <= 20,
    ),
  email: emailRule,
  userTimezone: yup.string().required('Timezone is required'),
});

export const setupWorkspaceSchema = yup.object({
  name: yup.string().trim().required('Workspace name is required'),
  slug: yup
    .string()
    .trim()
    .matches(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers, and hyphens')
    .required('Workspace URL slug is required'),
  organizationSize: yup.string().required('Select company size'),
});

export const workspaceGeneralSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required('Workspace name is required')
    .max(80, 'Workspace name must be 80 characters or less'),
  timezone: yup.string().optional(),
});

export const inviteMembersSchema = yup.object({
  emails: yup.string().trim().required('Enter at least one email'),
  role: yup.number().required('Select a role'),
});

export const createProjectSchema = yup.object({
  name: yup.string().trim().required('Project name is required'),
  identifier: yup
    .string()
    .trim()
    .min(1, 'Identifier is required')
    .max(12, 'Max 12 characters')
    .required('Project identifier is required'),
  description: yup.string().optional(),
  network: yup.number().required(),
});

export const createIssueSchema = yup.object({
  name: yup.string().trim().required('Issue title is required'),
  description: yup.string().optional(),
  priority: yup.string().required(),
  state: yup.string().optional(),
  startDate: yup.string().nullable().optional(),
  targetDate: yup.string().nullable().optional(),
});

export const createCycleSchema = yup.object({
  name: yup.string().trim().required('Cycle name is required'),
  description: yup.string().optional(),
  startDate: yup.string().nullable().optional(),
  endDate: yup.string().nullable().optional(),
});

export const createModuleSchema = yup.object({
  name: yup.string().trim().required('Module name is required'),
  description: yup.string().optional(),
  status: yup.string().required('Status is required'),
  startDate: yup.string().nullable().optional(),
  targetDate: yup.string().nullable().optional(),
});

export const createPageSchema = yup.object({
  name: yup.string().trim().required('Page title is required'),
  access: yup.number().optional(),
});

export const pageBlockSchema = yup.object({
  name: yup.string().trim().required('Block title is required'),
  description: yup.string().optional(),
});

export const createViewSchema = yup.object({
  name: yup.string().trim().required('View name is required'),
  description: yup.string().optional(),
});

export const createStateSchema = yup.object({
  name: yup.string().trim().required('State name is required'),
  group: yup.string().required('State group is required'),
  color: yup.string().required('Color is required'),
  description: yup.string().optional(),
});

export const createLabelSchema = yup.object({
  name: yup.string().trim().required('Label name is required'),
  color: yup.string().required('Color is required'),
});

export const createEstimateSchema = yup.object({
  name: yup.string().trim().required('Estimate name is required'),
  description: yup.string().optional(),
  points: yup
    .array()
    .of(
      yup.object({
        value: yup.string().trim().required('Point value is required'),
      }),
    )
    .min(1, 'At least one estimate point is required')
    .required(),
});

export const addLinkSchema = yup.object({
  url: yup
    .string()
    .trim()
    .url('Please enter a valid URL (https://...)')
    .required('URL is required'),
  title: yup.string().trim().required('Title is required'),
});

export const createChatGroupSchema = yup.object({
  name: yup.string().trim().required('Group name is required'),
});

export const customThemeSchema = yup.object({
  primary: yup
    .string()
    .matches(/^#[0-9A-Fa-f]{6}$/, 'Valid hex color required')
    .required(),
  background: yup
    .string()
    .matches(/^#[0-9A-Fa-f]{6}$/, 'Valid hex color required')
    .required(),
  text: yup
    .string()
    .matches(/^#[0-9A-Fa-f]{6}$/, 'Valid hex color required')
    .required(),
  sidebarBackground: yup
    .string()
    .matches(/^#[0-9A-Fa-f]{6}$/, 'Valid hex color required')
    .required(),
  sidebarText: yup
    .string()
    .matches(/^#[0-9A-Fa-f]{6}$/, 'Valid hex color required')
    .required(),
});
