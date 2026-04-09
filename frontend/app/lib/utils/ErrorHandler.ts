import { AxiosError } from "axios";

import { toast } from "sonner";
import { formatApiErrorLines } from "./formatApiError";

export const errorHandler = ({
  error,
  defaultMessage = "An unexpected error occurred.",
  text1 = "Error",
  service = "Service",
}: {
  error: unknown;
  defaultMessage?: string;
  text1?: string;
  service?: string;
}) => {
  if (error instanceof AxiosError) {
    const lines = formatApiErrorLines(error);

    console.log(`Error from ${service}:`, lines);

    toast.error(text1, {
      description: lines.map((line) => `• ${line}`).join("\n"),
    });
  } else {
    console.error(`Error from ${service}:`, error);

    toast.error(text1, {
      description: defaultMessage,
    });
  }
};
