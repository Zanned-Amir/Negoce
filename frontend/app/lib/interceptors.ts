import { useAuthStore } from "@/features/auth/store";
import {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  AxiosError,
  type AxiosResponse,
} from "axios";
import { toast } from "sonner";

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: any) => void;
  reject: (reason?: any) => void;
}> = [];

const REFRESH_TRIGGER_MESSAGES = [
  "Your session has expired. Please log in again",
  "Authentication token is required",
];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

const setupRequestInterceptor = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      if (import.meta.env.DEV) {
        console.group(`🚀 [${config.method?.toUpperCase()}] ${config.url}`);
        console.log("Headers:", config.headers);
        console.log("Params: ", config.params);
        console.log("Body:   ", config.data);
        console.groupEnd();
      }

      return config;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    },
  );
};

const setupResponseInterceptor = (axiosInstance: AxiosInstance) => {
  axiosInstance.interceptors.response.use(
    (response: AxiosResponse) => {
      if (import.meta.env.DEV) {
        console.log("Response received:", {
          data: response.data,
          status: response.status,
        });
      }

      return response;
    },
    async (error: AxiosError) => {
      if (import.meta.env.DEV) {
        console.error("Error response:", {
          message: error.message,
          status: error.response?.status,
          data: error.response?.data,
          code: error.code,
          isNetworkError: !error.response,
        });
      }

      // Network errors (SSL, CORS, etc.) don't have a response
      if (!error.response) {
        if (import.meta.env.DEV) {
          console.error("Network error details:", {
            message: error.message,
            code: error.code,
            url: error.config?.url,
            method: error.config?.method,
          });
        }

        toast.error("Network Error", {
          description: "Unable to reach the server. Check your connection.",
        });

        return Promise.reject(error);
      }

      const responseData = error.response?.data as
        | { message?: string; statusCode?: number }
        | undefined;

      const originalRequest = error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

      // Only refresh on token-specific 401s — avoids triggering refresh
      // for unrelated 401s like wrong password or forbidden resources
      if (
        error.response?.status === 401 &&
        !originalRequest._retry &&
        REFRESH_TRIGGER_MESSAGES.includes(responseData?.message ?? "")
      ) {
        if (isRefreshing) {
          // Another refresh is already in flight — queue this request
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then(() => axiosInstance(originalRequest))
            .catch((err) => Promise.reject(err));
        }

        isRefreshing = true;
        originalRequest._retry = true;

        try {
          // Refresh token is sent automatically via httpOnly cookie
          await axiosInstance.post("/auth/c/refresh");

          // New access token is set in cookies by the backend
          processQueue(null, null);

          // Retry all queued requests + the original one
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);
          useAuthStore.getState().logout();

          toast.error("Session Expired", {
            description: "Please log in again to continue.",
          });

          window.location.href = "/";
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      // Generic error toast for all other non-401 errors
      // Skips validation errors (422) as forms handle those inline
      const skipToastStatuses = [422];
      if (!skipToastStatuses.includes(error.response.status)) {
        const message =
          responseData?.message ?? "Something went wrong. Please try again.";

        toast.error(`Error ${error.response.status}`, {
          description: message,
        });
      }

      return Promise.reject(error);
    },
  );
};

export const setupInterceptors = (axiosInstance: AxiosInstance) => {
  setupRequestInterceptor(axiosInstance);
  setupResponseInterceptor(axiosInstance);
};
