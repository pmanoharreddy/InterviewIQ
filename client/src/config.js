import axios from "axios";

const configuredUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");
export const API_URL = configuredUrl || (import.meta.env.DEV ? "http://localhost:5000" : "");

export const api = axios.create({
  baseURL: API_URL + "/api",
  withCredentials: true,
  timeout: 60000,
});

export function requestError(error, fallback) {
  if (error.code === "ECONNABORTED" || error.code === "ERR_NETWORK") {
    return "The server didn’t respond. Check your connection and try again.";
  }
  return error.response?.data?.message || fallback;
}
