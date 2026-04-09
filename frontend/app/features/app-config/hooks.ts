import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { queryClient } from "@/lib/queryClient";
import { errorHandler } from "@/lib/utils/ErrorHandler";
import { QUERY_KEYS } from "@/lib/queryKeys";
import {
  deleteAppLogo,
  fetchAppConfig,
  fetchPublicAppConfig,
  updateAppConfig,
  uploadAppLogo,
} from "./api";
import type { UpdateAppConfigPayload } from "./types";

export function useAppConfig() {
  return useQuery({
    queryKey: QUERY_KEYS.appConfig.detail(),
    queryFn: fetchAppConfig,
  });
}

export function usePublicAppConfig() {
  return useQuery({
    queryKey: QUERY_KEYS.appConfig.public(),
    queryFn: fetchPublicAppConfig,
  });
}

export function useUpdateAppConfig() {
  return useMutation({
    mutationFn: (payload: UpdateAppConfigPayload) => updateAppConfig(payload),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.appConfig.all() });
      toast.success("Configuration updated", {
        description: "Company defaults have been saved.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update company configuration.",
        text1: "Config Update Failed",
        service: "Update App Config",
      });
    },
  });
}

export function useUploadAppLogo() {
  return useMutation({
    mutationFn: (file: File) => uploadAppLogo(file),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.appConfig.all() });
      toast.success("Logo uploaded", {
        description: "Company logo was updated successfully.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to upload company logo.",
        text1: "Logo Upload Failed",
        service: "Upload App Logo",
      });
    },
  });
}

export function useDeleteAppLogo() {
  return useMutation({
    mutationFn: deleteAppLogo,
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.appConfig.all() });
      toast.success("Logo removed", {
        description: "Company logo was removed.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to delete company logo.",
        text1: "Logo Delete Failed",
        service: "Delete App Logo",
      });
    },
  });
}
