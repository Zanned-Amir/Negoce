import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  createUser,
  deleteUser,
  fetchUser,
  fetchUserRoles,
  resetUserPassword,
  updateUser,
} from "./api";
import { queryClient } from "@/lib/queryClient";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { errorHandler } from "@/lib/utils/ErrorHandler";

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

export function useUserDetails(id?: number) {
  return useQuery({
    queryKey: QUERY_KEYS.users.detail(id ?? 0),
    queryFn: async () => {
      const response = await fetchUser(id as number, { include_roles: true });
      return unwrapData(response);
    },
    enabled: Number.isFinite(id),
  });
}

export function useUserRoles() {
  return useQuery({
    queryKey: ["users", "roles"],
    queryFn: fetchUserRoles,
  });
}

export function useCreateUser() {
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => createUser(payload),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.list() });
      toast.success("User created", {
        description: "New user has been created successfully.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to create user.",
        text1: "Create User Failed",
        service: "Create User",
      });
    },
  });
}

export function useUpdateUser() {
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: Record<string, unknown>;
    }) => updateUser(id, payload),
    onSuccess(_data, variables) {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.list() });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.users.detail(variables.id),
      });
      toast.success("User updated", {
        description: "User profile updated successfully.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update user.",
        text1: "User Update Failed",
        service: "Update User",
      });
    },
  });
}

export function useDeleteUser() {
  return useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.list() });
      toast.success("User deleted", {
        description: "User has been removed.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to delete user.",
        text1: "Delete User Failed",
        service: "Delete User",
      });
    },
  });
}

export function useResetUserPassword() {
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: { auto_generate_password: boolean; new_password?: string };
    }) => resetUserPassword(id, payload),
    onSuccess() {
      toast.success("Password reset", {
        description: "User password has been reset.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to reset password.",
        text1: "Reset Password Failed",
        service: "Reset User Password",
      });
    },
  });
}
