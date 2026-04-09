import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { persist, createJSONStorage } from "zustand/middleware";
import type { User } from "../users/types";

type AuthState = {
  is_authenticated: boolean;
  is_email_verified: boolean;
  is_m2fa_enabled: boolean;
  m2fa_authorized: boolean;
  user: (User & Record<string, any>) | null;

  link_token?: string | null;
  otp_token?: string | null;
};

type AuthActions = {
  logout: () => void;
  reset: () => void;
  setUser: (user: (User & Record<string, any>) | null) => void;
  setAuthenticated: (isAuthenticated: boolean) => void;
  setEmailVerified: (isEmailVerified: boolean) => void;
  setM2FAEnabled: (isM2FAEnabled: boolean) => void;
  setM2FAAuthorized: (isM2FAAuthorized: boolean) => void;
};

export const useAuthStore = create<AuthState & AuthActions>()(
  immer(
    persist(
      (set, get) => ({
        // Initial state
        is_authenticated: false,
        is_email_verified: false,
        is_m2fa_enabled: false,
        m2fa_authorized: false,
        user: null,

        // Actions

        logout: () =>
          set((state) => {
            state.is_authenticated = false;
            state.is_email_verified = false;
            state.is_m2fa_enabled = false;
            state.m2fa_authorized = false;
            state.user = null;
          }),

        reset: () =>
          set(() => ({
            is_authenticated: false,
            is_email_verified: false,
            is_m2fa_enabled: false,
            m2fa_authorized: false,
            user: null,
            link_token: null,
            otp_token: null,
          })),

        setUser: (user) =>
          set((state) => {
            state.user = user;
          }),

        setAuthenticated: (isAuthenticated) =>
          set((state) => {
            state.is_authenticated = isAuthenticated;
          }),

        setEmailVerified: (isEmailVerified) =>
          set((state) => {
            state.is_email_verified = isEmailVerified;
          }),

        setM2FAEnabled: (isM2FAEnabled) =>
          set((state) => {
            state.is_m2fa_enabled = isM2FAEnabled;
          }),

        setM2FAAuthorized: (isM2FAAuthorized) =>
          set((state) => {
            state.m2fa_authorized = isM2FAAuthorized;
          }),
      }),
      {
        name: "auth-store",
        storage: createJSONStorage(() => localStorage),
        partialize: (state) => ({
          is_authenticated: state.is_authenticated,
          is_email_verified: state.is_email_verified,
          is_m2fa_enabled: state.is_m2fa_enabled,
          m2fa_authorized: state.m2fa_authorized,
          user: state.user,
        }),
      },
    ),
  ),
);
