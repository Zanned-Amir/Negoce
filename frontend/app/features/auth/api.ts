import { api } from "@/lib/axios";

export const login = async (body?: any) => {
  const response = await api.post("/auth/c/login", body);
  return response.data;
};

export const register = async (body: any) => {
  const response = await api.post("/auth/c/register", body);
  return response.data;
};

export const logout = async (body?: any) => {
  const response = await api.post("/auth/c/logout", body);
  return response.data;
};

export const logoutAll = async (body?: any) => {
  const response = await api.post("/auth/c/logout-all", body);
  return response.data;
};

export const refreshToken = async (body?: any) => {
  const response = await api.post("/auth/c/refresh", body);
  return response.data;
};

export const changePassword = async (body?: any) => {
  const response = await api.post("/auth/change-password", body);
  return response.data;
};

// ───────── Email verification & password reset ─────────────────────────────────────────────

export const sendConfirmationEmailOtp = async (body?: any) => {
  const response = await api.post("/auth/send-verify-email/otp", body);
  return response.data;
};

export const confirmEmailOtp = async (body?: any) => {
  const response = await api.post("/auth/confirm-email/otp", body);
  return response.data;
};

export const sendForgotPasswordEmailOtp = async (body?: any) => {
  const response = await api.post("/auth/forget-password/otp", body);
  return response.data;
};

export const confirmPasswordResetEmailOtp = async (body?: any) => {
  const response = await api.post("/auth/reset-password/otp", body);
  return response.data;
};

export const sendForgotPasswordByLink = async (body?: any) => {
  const response = await api.post("/auth/forgot-password/link", body);
  return response.data;
};

export const confirmPasswordResetByLink = async (body?: any) => {
  const response = await api.post("/auth/reset-password/link", body);
  return response.data;
};

export const sendChangeEmail = async (body?: any) => {
  const response = await api.post("/auth/send-change-email", body);
  return response.data;
};

export const confirmChangeEmail = async (body?: any) => {
  const response = await api.post("/auth/confirm-change-email", body);
  return response.data;
};

// ───────── Multi-factor authentication (M2FA) ─────────────────────────────────────────────

export const setupM2FA = async (body?: any) => {
  const response = await api.post("/auth/m2fa/setup-m2fa", body);
  return response.data;
};

export const sendM2FAOtp = async (body?: any) => {
  const response = await api.post("/auth/m2fa/send-m2fa-otp", body);
  return response.data;
};

export const verifyM2FATotpAuthenticator = async (body?: any) => {
  const response = await api.post("/auth/m2fa/verify-m2fa-authenticator", body);
  return response.data;
};

export const verifyM2FAOtp = async (body?: any) => {
  const response = await api.post("/auth/m2fa/verify-m2fa-otp", body);
  return response.data;
};

export const enableM2FA = async (body?: any) => {
  const response = await api.post("/auth/m2fa/enable-m2fa", body);
  return response.data;
};

export const disableM2FA = async (body?: any) => {
  const response = await api.post("/auth/m2fa/disable-m2fa", body);
  return response.data;
};

// ───────── User profile ─────────────────────────────────────────────

export const getMe = async (params?: any) => {
  const response = await api.get("/auth/me", { params });
  return response.data;
};

export const updateMe = async (body?: any) => {
  const response = await api.patch("/auth/me", body);
  return response.data;
};

export const deleteMe = async (body?: any) => {
  const response = await api.delete("/auth/me/delete-account", body);
  return response.data;
};

export const restoreMe = async (body?: any) => {
  const response = await api.post("/auth/me/restore-account", body);
  return response.data;
};

// ───────── User settings ─────────────────────────────────────────────

export const updateSettingsMe = async (body?: any) => {
  const response = await api.patch("/auth/me/settings", body);
  return response.data;
};

export const getSettingsMe = async () => {
  const response = await api.get("/auth/me/settings");
  return response.data;
};
