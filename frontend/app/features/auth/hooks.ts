import { useMutation, useQuery } from "@tanstack/react-query";

import { toast } from "sonner";
import { useAuthStore } from "./store";
import {
  changePassword,
  confirmChangeEmail,
  confirmEmailOtp,
  confirmPasswordResetEmailOtp,
  getMe,
  login,
  logout,
  logoutAll,
  register,
  sendChangeEmail,
  sendConfirmationEmailOtp,
  sendForgotPasswordEmailOtp,
  updateMe,
  updateSettingsMe,
} from "./api";

import { queryClient } from "@/lib/queryClient";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { AUTH_ACTION, type UserRegisterData } from "../users/types";
import { errorHandler } from "@/lib/utils/ErrorHandler";
import { useSettingsStore } from "../users/store";

const unwrapData = <T>(payload: unknown): T => {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in (payload as Record<string, unknown>)
  ) {
    return (payload as { data: T }).data;
  }

  return payload as T;
};

const notifyAuthActions = (actions?: string[]) => {
  if (!actions?.length) return;

  if (actions.includes(AUTH_ACTION.inactivate_account)) {
    toast.warning("Account reactivated", {
      description:
        "Your account was inactive for a long time and has been reactivated.",
    });
  }
};

export const useLogin = (
  onSuccessCallback?: (payload: { actions: string[]; me: any }) => void,
) => {
  const setUser = useAuthStore((state) => state.setUser);
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setEmailVerified = useAuthStore((state) => state.setEmailVerified);
  const setM2FAEnabled = useAuthStore((state) => state.setM2FAEnabled);
  return useMutation({
    mutationFn: async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }) => {
      const response = await login({
        email,
        password,
      });

      const normalized = unwrapData<{ actions?: string[]; me?: any }>(response);
      const actions = normalized?.actions ?? [];
      const loginMe = normalized?.me ?? null;

      if (!loginMe) {
        throw new Error("Invalid login response: user profile is missing.");
      }

      let me = loginMe;
      try {
        const fullProfileResponse = await getMe({ include_roles: true });
        const fullProfile = unwrapData<any>(fullProfileResponse);
        if (fullProfile) {
          me = fullProfile;
        }
      } catch {
        // Fallback to login payload when full profile fetch fails.
      }

      return { actions, me };
    },
    onSuccess({ actions, me }) {
      setUser(me);
      setAuthenticated(true);
      setEmailVerified(me.is_verified);
      setM2FAEnabled(me.is_m2fa_enabled);
      notifyAuthActions(actions);

      onSuccessCallback?.({ actions, me });
      toast.success("Logged in successfully", {
        description: "You have been logged in.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to log in.",
        text1: "Login Failed",
        service: "Login",
      });
    },
  });
};

export const useRegister = () => {
  const setUser = useAuthStore((state) => state.setUser);
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setEmailVerified = useAuthStore((state) => state.setEmailVerified);
  const setM2FAEnabled = useAuthStore((state) => state.setM2FAEnabled);

  return useMutation({
    mutationFn: async (data: UserRegisterData) => {
      const response = await register({
        email: data.email,
        password: data.password,
        full_name: data.username,
      });

      const normalized = unwrapData<{ actions?: string[]; me?: any }>(response);
      const actions = normalized?.actions ?? [];
      const me = normalized?.me ?? null;

      if (!me) {
        throw new Error("Invalid register response: user profile is missing.");
      }

      return { actions, me };
    },
    onSuccess({ actions, me }) {
      console.log("Registration successful. Actions from server:", actions);
      setUser(me);
      setAuthenticated(true);
      setEmailVerified(me.is_verified);
      setM2FAEnabled(me.is_m2fa_enabled);
      notifyAuthActions(actions);

      toast.success("Registered successfully", {
        description: "Your account has been created.",
      });
    },

    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to register.",
        text1: "Registration Failed",
        service: "Registration",
      });
    },
  });
};

export const useLogout = (onSuccessCallback?: () => void) => {
  const reset = useAuthStore((state) => state.reset);

  return useMutation({
    mutationFn: async () => {
      await logout();
    },
    onSuccess() {
      reset();
      queryClient.clear();
      toast.success("Logged out successfully", {
        description: "You have been logged out.",
      });
      onSuccessCallback?.();
    },
    onError(error) {
      reset();
      queryClient.clear();
      toast.warning("Logged out locally", {
        description: "Logout API failed, but your local session was cleared.",
      });
      onSuccessCallback?.();
    },
  });
};

export const useLogoutAll = (onSuccessCallback?: () => void) => {
  const reset = useAuthStore((state) => state.reset);

  return useMutation({
    mutationFn: async () => {
      await logoutAll();
    },
    onSuccess() {
      reset();
      queryClient.clear();
      toast.success("Logged out from all devices", {
        description: "You have been logged out from all devices.",
      });
      onSuccessCallback?.();
    },
    onError(error) {
      reset();
      queryClient.clear();
      errorHandler({
        error,
        defaultMessage: "Failed to log out from all devices.",
        text1: "Logout All Failed",
        service: "Logout All",
      });
    },
  });
};

// email confirmation
export const useSendConfirmationEmailByOtp = () => {
  return useMutation({
    mutationFn: sendConfirmationEmailOtp,
    onSuccess() {
      toast.success("Confirmation email sent", {
        description: "A confirmation email has been sent to your inbox.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to send confirmation email.",
        text1: "Send Confirmation Email Failed",
        service: "Send Confirmation Email",
      });
    },
  });
};

export const useConfirmEmailOtp = () => {
  return useMutation({
    mutationFn: async ({
      token,
      otp_code,
    }: {
      token: string;
      otp_code: string;
    }) => {
      const response = await confirmEmailOtp({
        token,
        otp_code,
      });
      return response.data;
    },
    onSuccess() {
      toast.success("Email confirmed successfully", {
        description: "Your email has been confirmed.",
      });
    },

    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to confirm email.",
        text1: "Email Confirmation Failed",
        service: "Email Confirmation",
      });
    },
  });
};

// password reset by otp
export const useForgotPasswordByOtp = () => {
  return useMutation({
    mutationFn: sendForgotPasswordEmailOtp,
    onSuccess() {
      toast.success("Password reset email sent", {
        description: "A password reset email has been sent to your inbox.",
      });
    },

    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to send password reset email.",
        text1: "Send Password Reset Email Failed",
        service: "Send Password Reset Email",
      });
    },
  });
};

export const useResetPasswordByOtp = () => {
  return useMutation({
    mutationFn: async ({
      token,
      otp_code,
      new_password,
    }: {
      token: string;
      otp_code: string;
      new_password: string;
    }) => {
      const response = await confirmPasswordResetEmailOtp({
        token,
        otp_code,
        new_password,
      });
      return response.data;
    },
    onSuccess() {
      toast.success("Password reset successfully", {
        description: "Your password has been reset.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to reset password.",
        text1: "Password Reset Failed",
        service: "Password Reset",
      });
    },
  });
};

// change password
export const useChangePassword = () => {
  return useMutation({
    mutationFn: async ({
      current_password,
      new_password,
    }: {
      current_password: string;
      new_password: string;
    }) => {
      const response = await changePassword({
        current_password,
        new_password,
      });
      return response.data;
    },
    onSuccess() {
      toast.success("Password changed successfully", {
        description: "Your password has been changed.",
      });
    },

    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to change password.",
        text1: "Change Password Failed",
        service: "Change Password",
      });
    },
  });
};

// change email by link
export const useSendChangeEmailByLink = () => {
  return useMutation({
    mutationFn: async ({
      new_email,
      password,
    }: {
      new_email: string;
      password: string;
    }) => {
      const response = await sendChangeEmail({
        new_email,
        password,
      });
      return response.data;
    },
    onSuccess() {
      toast.success("Change email link sent", {
        description:
          "A change email link has been sent to your new email inbox.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to send change email link.",
        text1: "Send Change Email Link Failed",
        service: "Send Change Email Link",
      });
    },
  });
};

export const useChangeEmailByLink = () => {
  return useMutation({
    mutationFn: async ({ token }: { token: string }) => {
      const response = await confirmChangeEmail({ token });
      return response.data;
    },
    onSuccess() {
      toast.success("Email changed successfully", {
        description: "Your email has been changed.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to change email.",
        text1: "Change Email Failed",
        service: "Change Email",
      });
    },
  });
};

export const useMe = (options?: {
  include_roles?: boolean;
  include_settings?: boolean;
  include_sessions?: boolean;
}) => {
  const setUser = useAuthStore((state) => state.setUser);
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setEmailVerified = useAuthStore((state) => state.setEmailVerified);
  const setSettings = useSettingsStore((state) => state.setSettings);

  return useQuery({
    queryKey: QUERY_KEYS.auth.me(options || {}),
    queryFn: async () => {
      const response = await getMe(options);
      const user = unwrapData<any>(response);

      if (!user) {
        throw new Error("Invalid me response: user profile is missing.");
      }

      setUser(user);
      setAuthenticated(true);
      setEmailVerified(user.is_verified);

      // Sync settings to store if included in response
      if (options?.include_settings && user.settings) {
        setSettings({
          language: user.settings.language,
          theme: user.settings.theme,
          notifications_enabled: user.settings.notifications_enabled,
        });
      }

      return user;
    },
  });
};

export const useUpdateMe = () => {
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const response = await updateMe(data);
      return response.data;
    },
    onSuccess(sett) {
      toast.success("Profile updated successfully", {
        description: "Your profile has been updated.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update profile.",
        text1: "Update Profile Failed",
        service: "Update Profile",
      });
    },
  });
};

export const useUpdateMySettings = () => {
  const setSettings = useSettingsStore((state) => state.setSettings);

  return useMutation({
    mutationFn: async (data: any) => {
      const response = await updateSettingsMe(data);
      return { ...data, response: response.data };
    },
    onSuccess({ language, theme, notifications_enabled }) {
      setSettings({
        language,
        theme,
        notifications_enabled,
      });

      // Invalidate ALL 'me' queries (with any options)
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.auth.me({}).slice(0, 1), // Use just the first part as prefix
      });

      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.auth.me({ include_settings: true }),
      });

      toast.success("Settings updated successfully", {
        description: "Your settings have been updated.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update settings.",
        text1: "Update Settings Failed",
        service: "Update Settings",
      });
    },
  });
};
