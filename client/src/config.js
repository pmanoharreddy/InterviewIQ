import axios from "axios";

const configuredUrl = import.meta.env?.VITE_API_URL?.replace(/\/+$/, "");
export const API_URL = configuredUrl || (import.meta.env?.DEV ? "http://localhost:5000" : "");

export const api = axios.create({
  baseURL: API_URL + "/api",
  withCredentials: true,
  timeout: 60000,
});

// Retry a transient read failure once. Interview submissions and account
// changes must never be replayed automatically.
api.interceptors.response.use(undefined, async error => {
  const { config, response } = error;
  const transient = response ? [502, 503, 504].includes(response.status) : error.code === "ERR_NETWORK";
  if (!transient || config?.method !== "get" || config.retriedRead || config.signal?.aborted ||
      response?.headers?.["retry-after"] || globalThis.navigator?.onLine === false) throw error;

  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 200));
  // Axios checks the original AbortSignal before dispatching the retry.
  return api.request({ ...config, retriedRead: true });
});

const timeouts = ["ECONNABORTED", "ETIMEDOUT"];

export function serviceUnavailable(error) {
  const status = error.response?.status;
  if (status) return status === 408 || status === 429 || status >= 500;
  return timeouts.includes(error.code) || error.code === "ERR_NETWORK";
}

export function requestError(error, fallback) {
  if (error.response) {
    const { data, status } = error.response;
    if (typeof data?.message === "string" && data.message.trim()) return data.message;
    if (status >= 500) return "InterviewIQ is temporarily unavailable. Please try again in a moment.";
    return fallback;
  }
  if (timeouts.includes(error.code)) return "InterviewIQ took too long to respond. Please try again.";
  if (error.code === "ERR_NETWORK") return "Couldn’t reach InterviewIQ. Please try again in a moment.";
  return fallback;
}
