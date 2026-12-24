import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentSession } from "@/lib/auth";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/employee");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Employee Task Management System
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Sign in to your account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Public registration is disabled. Accounts are provisioned by an
            Admin supervisor only.
          </p>
        </div>

        <LoginForm />
      </div>
    </div>
  );
}
