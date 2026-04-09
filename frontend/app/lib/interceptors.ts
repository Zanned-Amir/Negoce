import { useAuthStore } from "@/features/auth/store";
import {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  AxiosError,
  type AxiosResponse,
} from "axios";

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: any) => void;
  reject: (reason?: any) => void;
}> = [];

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
      const formatedResponse = {
        data: response.data,
        status: response.status,
      };

      console.log("Response received:", formatedResponse);

      return response;
    },
    async (error: AxiosError) => {
      const responseData = error.response?.data as
        | {
            message?: string;
            statusCode?: number;
          }
        | undefined;

      const formatedError = {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        code: error.code,
        isNetworkError: !error.response,
      };

      console.error("Error response:", formatedError);

      // Network errors (SSL, CORS, etc.) don't have a response
      if (!error.response) {
        console.error("Network error details:", {
          message: error.message,
          code: error.code,
          url: error.config?.url,
          method: error.config?.method,
        });
      }

      const originalRequest = error.config as InternalAxiosRequestConfig & {
        _retry?: boolean;
      };

      // Check if it's an authentication error and if we haven't already tried to refresh the token
      if (
        error.response?.status === 401 &&
        !originalRequest._retry &&
        responseData?.message ===
          "Your session has expired. Please log in again"
      ) {
        if (isRefreshing) {
          // If already refreshing, queue the request
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          })
            .then(() => {
              return axiosInstance(originalRequest);
            })
            .catch((err) => {
              return Promise.reject(err);
            });
        }

        isRefreshing = true;
        originalRequest._retry = true;

        try {
          // Attempt to refresh the token via cookies
          await axiosInstance.post("/auth/c/refresh");

          // New token is set in cookies automatically by backend
          // Process queued requests
          processQueue(null, null);

          // Retry original request (cookies will be sent automatically)
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);

          useAuthStore.getState().logout();

          window.location.href = "/"; // Redirect to login page
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(error);
    },
  );
};

export const setupInterceptors = (axiosInstance: AxiosInstance) => {
  setupRequestInterceptor(axiosInstance);
  setupResponseInterceptor(axiosInstance);
};
