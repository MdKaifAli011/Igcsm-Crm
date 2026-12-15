"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/api/v1").replace(/\/$/, "");
      const response = await fetch(`${apiBase}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Sign in failed. Check your details and try again.");
      if (!result.data?.accessToken) throw new Error("The server did not return a sign-in token.");
      window.sessionStorage.setItem("igcsm_access_token", result.data.accessToken);
      router.push("/dashboard");
    } catch (submitError) {
      setError(submitError.message || "Unable to connect to the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <div className="login-field">
        <label htmlFor="email">Email address</label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="you@igcsm.org"
          autoComplete="username"
          required
          className="login-input"
        />
      </div>
      <div className="login-field">
        <div className="login-label-row">
          <label htmlFor="password">Password</label>
          <span className="login-password-hint">Keep it private</span>
        </div>
        <div className="password-input-wrap">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className="login-input password-input"
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {error ? <p className="login-error" role="alert">{error}</p> : null}

      <Button type="submit" className="login-submit" disabled={isSubmitting}>
        {isSubmitting ? <LoaderCircle className="animate-spin" size={18} /> : null}
        {isSubmitting ? "Signing in…" : "Sign in to your workspace"}
      </Button>
      <p className="login-help">Need access? Contact your workspace administrator.</p>
    </form>
  );
}
