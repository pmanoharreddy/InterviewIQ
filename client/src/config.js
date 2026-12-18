import axios from "axios";

const configuredUrl = import.meta.env?.VITE_API_URL?.replace(/\/+$/, "");
export const API_URL = configuredUrl || (import.meta.env?.DEV ? "http://localhost:5000" : "");

export const api = axios.create({
  baseURL: API_URL + "/api",
  withCredentials: true,
  timeout: 60000,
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
