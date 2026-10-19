// Set VITE_API_URL in frontend/.env (see .env.example); falls back to the local API
const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export async function registerUser(userData: { name: string; email: string; password: string }) {
  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(userData)
  });
const data = await response.json();
if (!response.ok) {
  throw new Error(data.error || data.message || "Error registering user");
}
  return data;
}

export async function loginUser(userData: { email: string; password: string }) {
  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    credentials: "include",
    body: JSON.stringify(userData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error logging in");
  }
  return data;
}

export async function getDashboard() {
  const response = await fetch(`${API_URL}/dashboard`, {
    method: "GET",
    credentials: "include"
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error accessing the dashboard");
  }
  return data;
}

export async function logoutUser() {
  const response = await fetch(`${API_URL}/logout`, {
    method: "POST",
    credentials: "include"
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error logging out");
  }
  return data;
}

export async function verifyEmail(token: string) {
  const response = await fetch(`${API_URL}/verify-email`, {
    method: "POST",
    credentials: "include", // the API signs the user in with a cookie
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ token })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error verifying the email");
  }
  return data;
}

export async function resendVerification(email: string) {
  const response = await fetch(`${API_URL}/resend-verification`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error sending the verification email");
  }
  return data;
}

export async function forgotPassword(email: string) {
  const response = await fetch(`${API_URL}/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error requesting the password reset");
  }
  return data;
}

export async function resetPassword(token: string, password: string) {
  const response = await fetch(`${API_URL}/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ token, password })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Error resetting the password");
  }
  return data;
}
