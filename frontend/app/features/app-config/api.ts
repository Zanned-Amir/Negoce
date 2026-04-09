import { api } from "@/lib/axios";
import type { ApiResponse } from "@/lib/types/pagination.types";
import type { AppConfigData, UpdateAppConfigPayload } from "./types";

export async function fetchAppConfig() {
  const response = await api.get<ApiResponse<AppConfigData>>("/config");
  return response.data.data;
}

export async function fetchPublicAppConfig() {
  const response = await api.get<ApiResponse<AppConfigData>>("/config/p");
  return response.data.data;
}

export async function updateAppConfig(payload: UpdateAppConfigPayload) {
  const response = await api.patch<ApiResponse<AppConfigData>>(
    "/config",
    payload,
  );
  return response.data.data;
}

export async function uploadAppLogo(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.patch<{ data: { id: number; url: string } }>(
    "/config/logo/upload",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data.data;
}

export async function deleteAppLogo() {
  await api.delete("/config/logo");
}
