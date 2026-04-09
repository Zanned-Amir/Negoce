import { AxiosError } from "axios";

interface ApiErrorResponse {
  statusCode?: number;
  error?: string | string[];
  message?: string | string[];
  timestamp?: string;
  path?: string;
}

export function formatApiError(error: unknown): string {
  if (isAxiosError(error)) {
    if (error.response) {
      const data = error.response.data as Partial<ApiErrorResponse>;
      const mainError = data.message || data.error;

      if (typeof mainError === "string") {
        return cleanMessage(mainError);
      }

      if (Array.isArray(mainError)) {
        return arrayToString(mainError);
      }

      return `Error ${error.response.status}: Something went wrong.`;
    }

    if (error.request) {
      return "No response from server. Please check your internet connection.";
    }

    return `Client Error: ${error.message}`;
  }

  return "An unexpected error occurred.";
}

function isAxiosError(error: unknown): error is AxiosError {
  return (error as AxiosError).isAxiosError === true;
}

function cleanMessage(msg: string): string {
  const trimmed = msg.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function arrayToString(arr: string[]): string {
  return arr.map(cleanMessage).join(" · ");
}

// returns raw array for rendering as list
export function formatApiErrorLines(error: unknown): string[] {
  if (isAxiosError(error) && error.response) {
    const data = error.response.data as Partial<ApiErrorResponse>;
    const mainError = data.message || data.error;

    if (Array.isArray(mainError)) return mainError.map(cleanMessage);
    if (typeof mainError === "string") return [cleanMessage(mainError)];

    return [`Error ${error.response.status}: Something went wrong.`];
  }

  if (isAxiosError(error) && error.request) {
    return ["No response from server. Please check your internet connection."];
  }

  return ["An unexpected error occurred."];
}
