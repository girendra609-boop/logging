import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const session = await requireAuth();
  const backHref = session.role === "ADMIN" ? "/admin" : "/employee";

  return (
    <AppShell
      user={session}
      activeNav={session.role === "ADMIN" ? "dashboard" : "my-tasks"}
    >
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href={backHref}
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
          >
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Change Password</h1>
          <p className="mt-1 text-sm text-slate-600">
            Update the password for{" "}
            <span className="font-medium text-slate-900">{session.name}</span> (
            {session.employeeId}). Passwords are stored hashed with bcrypt.
          </p>

          <div className="mt-6">
            <ChangePasswordForm />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
