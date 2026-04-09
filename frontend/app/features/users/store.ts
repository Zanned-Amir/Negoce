import { immer } from "zustand/middleware/immer";
import { persist, createJSONStorage } from "zustand/middleware";
import { create } from "zustand";

export type UserSettings = {
  language: string;
  theme: "light" | "dark";
  notifications_enabled: boolean;
};

type SettingsState = UserSettings & {
  isLoading: boolean;
};

type SettingsActions = {
  setSettings: (settings: Partial<UserSettings>) => void;
  updateSetting: (key: keyof UserSettings, value: any) => void;
  setLanguage: (language: string) => void;
  setTheme: (theme: "light" | "dark") => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setIsLoading: (isLoading: boolean) => void;
  resetSettings: () => void;
};

const defaultSettings: UserSettings = {
  language: "fr",
  theme: "light",
  notifications_enabled: true,
};

export const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    immer((set) => ({
      // Initial state
      ...defaultSettings,
      isLoading: false,

      // Actions
      setSettings: (settings) =>
        set((state) => {
          Object.assign(state, settings);
        }),

      updateSetting: (key, value) =>
        set((state) => {
          (state as any)[key] = value;
        }),

      setLanguage: (language) =>
        set((state) => {
          state.language = language;
        }),

      setTheme: (theme) =>
        set((state) => {
          state.theme = theme;
        }),

      setNotificationsEnabled: (enabled) =>
        set((state) => {
          state.notifications_enabled = enabled;
        }),

      setIsLoading: (isLoading) =>
        set((state) => {
          state.isLoading = isLoading;
        }),

      resetSettings: () =>
        set(() => ({
          ...defaultSettings,
          isLoading: false,
        })),
    })),
    {
      name: "settings-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        language: state.language,
        theme: state.theme,
        notifications_enabled: state.notifications_enabled,
      }),
    },
  ),
);
