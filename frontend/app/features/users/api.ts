import { api } from "@/lib/axios";

export const fetchUsers = async (params: any) => {
  const response = await api.get("/users", { params });
  return response.data;
};

export const fetchUser = async (id: number, params?: any) => {
  const response = await api.get(`/users/${id}`, { params });
  return response.data;
};

export const fetchUserRoles = async () => {
  const response = await api.get("/users/roles", {
    params: { limit: 100, page: 1, sortBy: "name:ASC" },
  });
  const payload = response.data;
  return Array.isArray(payload?.data?.data)
    ? payload.data.data
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload)
        ? payload
        : [];
};

export const createUser = async (body: any) => {
  const response = await api.post("/users", body);
  return response.data;
};

export const createUserBulk = async (body: any) => {
  const response = await api.post("/users/bulk", body);
  return response.data;
};

export const updateUser = async (id: number, body: any) => {
  const response = await api.patch(`/users/${id}`, body);
  return response.data;
};

export const deleteUser = async (id: number) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};

export const softDeleteUser = async (id: number) => {
  const response = await api.delete(`/users/${id}/soft`);
  return response.data;
};

export const restoreUser = async (id: number) => {
  const response = await api.post(`/users/${id}/restore`);
  return response.data;
};

export const suspendUser = async (id: number, body: any) => {
  const response = await api.post(`/users/${id}/suspend`, body);
  return response.data;
};

export const unsuspendUser = async (id: number) => {
  const response = await api.post(`/users/${id}/unsuspend`);
  return response.data;
};

export const resetUserPassword = async (id: number, body: any) => {
  const response = await api.post(`/users/${id}/reset-password`, body);
  return response.data;
};

// ───────── session management ───────────────────────────────────────────

export const fetchUserSessions = async (
  userId: number,
  params?: {
    page?: number;
    limit?: number;
    sortBy?: string;
  },
) => {
  const response = await api.get(`/sessions/user/${userId}`, { params });
  const payload = response.data;
  const root = payload?.data ?? payload;

  if (Array.isArray(root?.data)) {
    return {
      data: root.data,
      meta: root.meta ?? null,
      links: root.links ?? null,
    };
  }

  if (Array.isArray(root)) {
    return {
      data: root,
      meta: null,
      links: null,
    };
  }

  return {
    data: [],
    meta: root?.meta ?? null,
    links: root?.links ?? null,
  };
};

export const revokeUserSessions = async (
  userId: number,
  revoke_reason = "admin_revocation",
) => {
  const response = await api.post(`/sessions/user/${userId}/revoke`, {
    revoke_reason,
  });
  return response.data;
};

export const revokeSession = async (
  sessionId: number,
  revoke_reason = "admin_revocation",
) => {
  const response = await api.post(`/sessions/${sessionId}/revoke`, {
    revoke_reason,
  });
  return response.data;
};

export const unrevokeSession = async (sessionId: number) => {
  const response = await api.post(`/sessions/${sessionId}/unrevoke`);
  return response.data;
};

export const deleteSessionById = async (sessionId: number) => {
  const response = await api.delete(`/sessions/${sessionId}`);
  return response.data;
};

// ───────── avatar management ─────────────────────────────────────────────

export const uploadUserAvatar = async (id: number, file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post(`/users/${id}/avatar/upload`, formData);
  return response.data;
};

export const deleteUserAvatar = async (id: number) => {
  const response = await api.delete(`/users/${id}/avatar`);
  return response.data;
};

export const getUserAvatar = async (id: number) => {
  const response = await api.get(`/users/${id}/avatar`);
  return response.data;
};

export const getUsersAvatars = async (ids: number[]) => {
  const response = await api.post("/users/avatars", { ids });
  return response.data;
};

export const uploadMyAvatar = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await api.post("/users/me/avatar/upload", formData);
  return response.data;
};

export const deleteMyAvatar = async () => {
  const response = await api.delete("/users/me/avatar");
  return response.data;
};

export const getMyAvatar = async () => {
  const response = await api.get("/users/me/avatar");
  return response.data;
};

// ───────── address management ─────────────────────────────────────────────

export const createUserAddressMe = async (body: any) => {
  const response = await api.post("/users/address/me", body);
  return response.data;
};

export const updateUserAddressMe = async (address_id: number, body: any) => {
  const response = await api.patch(`/users/address/${address_id}/me`, body);
  return response.data;
};

export const getUserAddressesMe = async (params?: any) => {
  const response = await api.get("/users/address/me", { params });
  return response.data;
};

export const getUserAddressMe = async (address_id: number) => {
  const response = await api.get(`/users/address/${address_id}/me`);
  return response.data;
};

export const getUserAddressesByUserId = async (
  user_id: number,
  params?: any,
) => {
  const response = await api.get(`/users/${user_id}/addresses`, { params });
  return response.data;
};

export const deleteUserAddressMe = async (address_id: number) => {
  const response = await api.delete(`/users/address/${address_id}/me`);
  return response.data;
};
