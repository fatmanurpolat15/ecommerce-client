import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../api/apiErrorMessage";
import { useAuth } from "../context/useAuth";

function Profile() {
  const { user, loading, sessionError, retrySession } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12">
        <div
          role="status"
          aria-label={t("loading")}
          className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <span className="sr-only">{t("loading")}</span>
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 animate-pulse rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
              <div className="h-3 w-56 animate-pulse rounded bg-white/10" />
            </div>
          </div>
          <div className="mt-8 h-12 w-full animate-pulse rounded-lg bg-white/10" />
        </div>
      </div>
    );
  }

  if (sessionError && !user) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-12">
        <div
          role="alert"
          className="animate-fade-up rounded-2xl border border-red-500/20 bg-slate-900/70 p-8 text-center shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <h1 className="text-lg font-semibold text-white">{t("sessionVerifyError")}</h1>
          <p className="mt-2 text-sm text-slate-300">{apiErrorMessage(sessionError, t)}</p>
          <button
            type="button"
            onClick={retrySession}
            className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("retry")}
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-semibold tracking-tight text-white">{t("profile")}</h1>
        <p className="mt-1.5 text-sm text-slate-400">{t("profileSubtitle")}</p>
      </div>

      <div className="animate-fade-up mt-8 rounded-2xl border border-white/10 bg-slate-900/60 p-8 shadow-2xl shadow-black/50 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-lg font-bold uppercase text-white shadow-md shadow-blue-600/25">
            {(user.name || user.email || "?").charAt(0)}
          </span>
          <div>
            <p className="text-base font-semibold text-white">{user.name || user.email}</p>
            <p className="text-sm text-slate-400">{user.email}</p>
          </div>
        </div>

        <dl className="mt-8 space-y-3">
          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-3">
            <dt className="text-sm text-slate-400">{t("email")}</dt>
            <dd className="text-sm font-medium text-slate-100">{user.email}</dd>
          </div>
        </dl>
      </div>

      {user.role === "ADMIN" ? (
        <div className="animate-fade-up mt-6 flex flex-col gap-3">
          <Link
            to="/categories"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("category")}
          </Link>
          <Link
            to="/admin/orders"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("adminOrders")}
          </Link>
          <Link
            to="/admin/payments"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("payments")}
          </Link>
          <Link
            to="/stocks"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("stock")}
          </Link>
          <Link
            to="/users"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("users")}
          </Link>
        </div>
      ) : (
        <div className="animate-fade-up mt-6 flex flex-col gap-3">
          <Link
            to="/cart"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("cart")}
          </Link>
          <Link
            to="/orders"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("orders")}
          </Link>
          <Link
            to="/addresses"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {t("addresses")}
          </Link>
        </div>
      )}
    </div>
  );
}

export default Profile;
