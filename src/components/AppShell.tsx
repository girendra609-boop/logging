import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { RoleBadge } from "@/components/StatusBadge";
import type { SessionUser } from "@/types";

interface AppShellProps {
  user: SessionUser;
  activeNav: "dashboard" | "employees" | "tasks" | "my-tasks";
  children: React.ReactNode;
}

export function AppShell({ user, activeNav, children }: AppShellProps) {
  const navItems =
    user.role === "ADMIN"
      ? [
          { key: "dashboard", label: "Admin Dashboard", href: "/admin" },
          {
            key: "employees",
            label: "Employees",
            href: "/admin/employees",
          },
          { key: "tasks", label: "Tasks", href: "/admin/tasks" },
        ]
      : [{ key: "my-tasks", label: "My Tasks", href: "/employee" }];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <Link
              href={user.role === "ADMIN" ? "/admin" : "/employee"}
              className="text-base font-semibold tracking-tight text-slate-900"
            >
              EMPS <span className="text-indigo-600">Tasks</span>
            </Link>
            <nav className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const isActive = item.key === activeNav;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{user.employeeId}</p>
            </div>
            <RoleBadge role={user.role} />
            <Link
              href="/account/password"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              Change Password
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
