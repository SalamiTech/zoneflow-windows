import { useState } from "react";
import { useAuthStore } from "../../stores/authStore";
import { Mail, Lock, User, LogIn, UserPlus, Brain, Sparkles } from "lucide-react";

export function AuthView({ onClose }: { onClose: () => void }) {
  const { signIn, signUp, requestPasswordReset, loading } = useAuthStore();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (mode === "signin") {
      const result = await signIn(email, password);
      if (result.error) setError(result.error);
      else onClose();
    } else {
      if (!displayName.trim()) {
        setError("Please enter a display name");
        return;
      }
      const result = await signUp(email, password, displayName);
      if (result.error) setError(result.error);
      else onClose();
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Enter your email first, then tap forgot password.");
      return;
    }
    const result = await requestPasswordReset(email.trim());
    if (result.error) {
      setError(result.error);
      return;
    }
    setNotice("Password reset link sent. Check your inbox.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-zf-surface border border-zf-divider rounded-xl p-8 w-[400px] shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-zf-surface-light border border-zf-divider flex items-center justify-center mb-3">
            <Brain size={28} className="text-zf-accent" />
          </div>
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-xl font-bold tracking-wide">ZoneFlow</span>
            <Sparkles size={14} className="text-zf-warning" />
          </div>
          <h2 className="text-lg font-bold text-center">
          {mode === "signin" ? "Welcome Back" : "Create Account"}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="flex items-center gap-3 bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5">
              <User size={16} className="text-zf-text-secondary shrink-0" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display name"
                className="flex-1 bg-transparent text-sm text-white outline-none"
              />
            </div>
          )}

          <div className="flex items-center gap-3 bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5">
            <Mail size={16} className="text-zf-text-secondary shrink-0" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="flex-1 bg-transparent text-sm text-white outline-none"
              required
            />
          </div>

          <div className="flex items-center gap-3 bg-zf-bg border border-zf-divider rounded-lg px-4 py-2.5">
            <Lock size={16} className="text-zf-text-secondary shrink-0" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="flex-1 bg-transparent text-sm text-white outline-none"
              required
              minLength={6}
            />
          </div>

          {error && (
            <p className="text-xs text-zf-danger text-center">{error}</p>
          )}
          {notice && (
            <p className="text-xs text-zf-break text-center">{notice}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-zf-accent text-zf-bg text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              "Loading..."
            ) : mode === "signin" ? (
              <>
                <LogIn size={16} /> Sign In
              </>
            ) : (
              <>
                <UserPlus size={16} /> Create Account
              </>
            )}
          </button>
        </form>

        {mode === "signin" && (
          <div className="mt-3 text-center">
            <button
              onClick={handleForgotPassword}
              className="text-xs text-zf-text-secondary hover:text-zf-accent"
            >
              Forgot password?
            </button>
          </div>
        )}

        <div className="mt-4 text-center">
          <button
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setNotice("");
            }}
            className="text-xs text-zf-text-secondary hover:text-zf-accent"
          >
            {mode === "signin"
              ? "Don't have an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full text-center text-xs text-zf-text-secondary hover:text-white"
        >
          Continue without account
        </button>
      </div>
    </div>
  );
}
