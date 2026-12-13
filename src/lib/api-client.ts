import axios, { AxiosError, isAxiosError } from "axios";

export const apiClient = axios.create({
  baseURL: "",
  timeout: 30_000,
  headers: {
    "Cache-Control": "no-store",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string }>) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      if (window.location.pathname !== "/login") {
        window.dispatchEvent(new Event("warky:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(
  error: unknown,
  fallback = "Terjadi kesalahan saat menghubungi server."
): string {
  if (isAxiosError<{ error?: string }>(error)) {
    const serverMessage = error.response?.data?.error;
    if (typeof serverMessage === "string" && serverMessage.trim().length > 0) {
      return serverMessage;
    }
    if (error.code === "ECONNABORTED") {
      return "Permintaan melebihi batas waktu. Periksa koneksi lalu coba lagi.";
    }
    if (!error.response) {
      return "Koneksi ke server terputus. Periksa jaringan internet Anda.";
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function getApiErrorStatus(error: unknown): number | undefined {
  if (isAxiosError(error)) {
    return error.response?.status;
  }
  return undefined;
}

export function getApiErrorData<T = unknown>(error: unknown): T | undefined {
  if (isAxiosError<{ data?: T }>(error)) {
    return error.response?.data?.data;
  }
  return undefined;
}
