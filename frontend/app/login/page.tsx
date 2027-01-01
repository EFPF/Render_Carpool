"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@carpool.it");
  const [password, setPassword] = useState("admin1234");
  const { login, loading, error, user } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace(user.must_change_password ? "/cambia-password" : "/");
  }, [user, router]);

  const DEMO_ACCOUNTS = [
    { email: "admin@carpool.it",   password: "admin1234", name: "Admin"   },
    { email: "anna@example.com",   password: "demo1234",  name: "Anna B." },
    { email: "marco@example.com",  password: "demo1234",  name: "Marco R."},
    { email: "luca@example.com",   password: "demo1234",  name: "Luca M." },
    { email: "sara@example.com",   password: "demo1234",  name: "Sara G." },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h11a2 2 0 012 2v3m-4 9h8a2 2 0 002-2v-5a2 2 0 00-2-2h-8a2 2 0 00-2 2v5a2 2 0 002 2z" />
              <circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">CarPool Manager</h1>
          <p className="text-gray-500 text-sm mt-1">Gestione equipaggi intelligente</p>
        </div>

        {/* Form */}
        <div className="card space-y-4">
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label">Password</label>
            <input className="input" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && login(email, password)} />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button className="btn-primary w-full py-2.5" onClick={() => login(email, password)} disabled={loading}>
            {loading ? "Accesso in corso..." : "Accedi"}
          </button>
        </div>

        {/* Demo accounts */}
        <div className="card">
          <p className="section-title">Account demo</p>
          <div className="space-y-1">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                onClick={() => { setEmail(a.email); setPassword(a.password); }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-50 text-sm flex justify-between"
              >
                <span className="font-medium text-gray-800">{a.name}</span>
                <span className="text-gray-400">{a.email}</span>
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-gray-400">Credit: EF e GPT-5 Plus</p>
      </div>
    </div>
  );
}
