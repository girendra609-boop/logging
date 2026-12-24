import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { getCurrentSession } from "@/lib/auth";

export default async function ForgotPasswordPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin" : "/employee");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Employee Task Management System
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Forgot your password?
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Submit a reset request to your Admin supervisor. They can issue a
            new temporary password from Employee Management.
          </p>
        </div>

        <ForgotPasswordForm />
      </div>
    </div>
  );
}
