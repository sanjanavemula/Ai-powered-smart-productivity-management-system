import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true, // sends the httpOnly JWT cookie automatically
});

// Centralized handling for expired/invalid sessions: if any authenticated request
// comes back 401 while we're already inside the app, bounce to /login instead of
// leaving every page silently broken.
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status;
    const onAuthPage = ["/", "/login", "/register"].includes(window.location.pathname);
    if (status === 401 && !onAuthPage) {
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

/** Pulls a readable message out of an axios error, falling back sensibly. */
export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.message === "Network Error") return "Can't reach the server — is the backend running?";
  return fallback;
}

export default api;
