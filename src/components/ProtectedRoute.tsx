import { useEffect, useRef, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { apiErrorMessage } from "../api/apiErrorMessage";
import { useAuth } from "../context/useAuth";
import type { UserRole } from "../types/api";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3">
      <span
        className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/10 border-t-blue-500"
        aria-hidden="true"
      />
      <p role="status" className="text-sm text-slate-400">
        {label}
      </p>
    </div>
  );
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { token, user, loading, sessionError, retrySession, logout } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const forbiddenNotifiedKeyRef = useRef<string | null>(null);

  const isRoleForbidden = Boolean(
    !loading && token && user && allowedRoles && !allowedRoles.includes(user.role),
  );

  useEffect(() => {
    if (!isRoleForbidden) {
      forbiddenNotifiedKeyRef.current = null;
      return;
    }

    const navigationKey = `${location.key}:${location.pathname}${location.search}`;
    if (forbiddenNotifiedKeyRef.current !== navigationKey) {
      forbiddenNotifiedKeyRef.current = navigationKey;
      toast.error(t("errorForbidden"));
    }
    navigate("/products", { replace: true });
  }, [isRoleForbidden, location.key, location.pathname, location.search, t, navigate]);

  if (loading) {
    return <FullScreenLoader label={t("loading")} />;
  }

  const from = `${location.pathname}${location.search}`;

  if (!token) {
    return <Navigate to="/login" replace state={{ from }} />;
  }

  if (sessionError && !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-md items-center justify-center px-4 py-12">
        <div
          role="alert"
          className="animate-fade-up w-full rounded-2xl border border-red-500/20 bg-slate-900/70 p-8 text-center shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <h1 className="text-lg font-semibold text-white">{t("sessionVerifyError")}</h1>
          <p className="mt-2 text-sm text-slate-300">{apiErrorMessage(sessionError, t)}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={retrySession}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              {t("retry")}
            </button>
            <button
              type="button"
              onClick={() => {
                void logout();
              }}
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              {t("logout")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return null;
  }

  return <>{children}</>;
}
