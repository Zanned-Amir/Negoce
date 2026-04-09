import type { NumericTimestamped } from "@/lib/types/types";

// Account Status
export const ACCOUNT_STATUS = {
  active: "active",
  suspended: "suspended",
  inactive: "inactive",
  deactivated: "deactivated",
  soft_deleted: "soft_deleted",
} as const;

export type AccountStatusType =
  (typeof ACCOUNT_STATUS)[keyof typeof ACCOUNT_STATUS];

// Theme and Language Settings
export const SETTINGS_THEME = {
  light: "light",
  dark: "dark",
} as const;

export const SETTINGS_LANGUAGE = {
  en: "en",
  fr: "fr",
  tn: "tn",
} as const;

export type ThemeType = (typeof SETTINGS_THEME)[keyof typeof SETTINGS_THEME];
export type LanguageType =
  (typeof SETTINGS_LANGUAGE)[keyof typeof SETTINGS_LANGUAGE];

// Role Type
export type Role = NumericTimestamped & {
  name: string;
  permissions: string[] | null;
};

// User Settings Type
export type UserSettings = NumericTimestamped & {
  user_id: number;
  theme: ThemeType;
  language: LanguageType;
  notifications_enabled: boolean;
};

// Main User Type
export type User = NumericTimestamped & {
  email: string;
  phone_number: string | null;
  full_name: string;
  status: AccountStatusType;
  is_verified: boolean;
  is_m2fa_enabled: boolean;
  last_login_at: string | null;
  password_reset_required: boolean;
  suspended_at: string | null;
  suspension_ends_at: string | null;
  suspension_reason: string | null;
  settings?: UserSettings;
  roles?: Role[];
  sessions?: unknown[];
  oauth_accounts?: unknown[];
};

// User Register/Login Data
export type UserRegisterData = {
  email: string;
  password: string;
  username?: string;
};

export type UserLoginData = {
  email: string;
  password: string;
};

export type UserProfile = Omit<User, "deleted_at">;

// Auth Actions
export const AUTH_ACTION = {
  banned: "banned",
  reset_password: "reset_password",
  verify_email: "verify_email",
  inactivate_account: "inactivate_account",
  reactivate_account: "reactivate_account",
  m2fa_setup: "m2fa_setup",
};
export type AuthAction = (typeof AUTH_ACTION)[keyof typeof AUTH_ACTION];

export type updateSettingsData = {
  theme?: ThemeType;
  language?: LanguageType;
  notifications_enabled?: boolean;
};
