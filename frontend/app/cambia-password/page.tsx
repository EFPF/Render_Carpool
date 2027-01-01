"use client";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken } from "@/app/lib/api";
import { useAuthStore } from "@/app/lib/store";

export default function ChangePasswordPage() {
  const { user, loadMe, logout } = useAuthStore();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    void loadMe().then(() => {
      if (!getToken()) router.replace("/login");
    });
  }, [loadMe, router]);

  useEffect(() => {
    if (user && !user.must_change_password) router.replace("/");
  }, [router, user]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Le password non coincidono.");
      return;
    }

    setSaving(true);
    try {
      const result = await api.changePassword(currentPassword, newPassword);
      setToken(result.access_token);
      await loadMe();
      router.replace("/");
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-md">
      <form className="card space-y-4" onSubmit={handleSubmit}>
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Cambia password</h1>
          <p className="mt-1 text-sm text-gray-500">
            Per continuare, imposta una password personale. La password temporanea non sarà più valida.
          </p>
        </div>
        <div>
          <label className="label" htmlFor="current-password">Password temporanea o attuale</label>
          <input
            id="current-password"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="new-password">Nuova password</label>
          <input
            id="new-password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="confirm-password">Conferma nuova password</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full py-2.5" type="submit" disabled={saving}>
          {saving ? "Aggiornamento..." : "Imposta nuova password"}
        </button>
        <button
          className="btn-ghost w-full"
          type="button"
          onClick={() => { logout(); router.replace("/login"); }}
        >
          Esci
        </button>
      </form>
    </div>
  );
}
