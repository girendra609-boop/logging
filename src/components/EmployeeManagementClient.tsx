"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ActiveBadge } from "@/components/StatusBadge";
import type { EmployeeStatusFilter } from "@/lib/employees";
import type { EmployeeListItem, PasswordResetRequestItem } from "@/types";

interface EmployeeCounts {
  active: number;
  inactive: number;
  all: number;
}

interface EmployeeManagementClientProps {
  initialEmployees: EmployeeListItem[];
  initialCounts: EmployeeCounts;
  initialResetRequests?: PasswordResetRequestItem[];
}

interface EmployeeFormState {
  name: string;
  employeeId: string;
  email: string;
  phone: string;
  department: string;
  password: string;
}

const EMPTY_FORM: EmployeeFormState = {
  name: "",
  employeeId: "",
  email: "",
  phone: "",
  department: "",
  password: "",
};

export function EmployeeManagementClient({
  initialEmployees,
  initialCounts,
  initialResetRequests = [],
}: EmployeeManagementClientProps) {
  const [employees, setEmployees] =
    useState<EmployeeListItem[]>(initialEmployees);
  const [counts, setCounts] = useState<EmployeeCounts>(initialCounts);
  const [resetRequests, setResetRequests] =
    useState<PasswordResetRequestItem[]>(initialResetRequests);
  const [statusFilter, setStatusFilter] =
    useState<EmployeeStatusFilter>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingList, setLoadingList] = useState(false);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Add / Edit modal state
  const [formModalMode, setFormModalMode] = useState<"add" | "edit" | null>(
    null
  );
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeListItem | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingForm, setSubmittingForm] = useState(false);

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<EmployeeListItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [submittingReset, setSubmittingReset] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<EmployeeListItem | null>(
    null
  );
  const [submittingDelete, setSubmittingDelete] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const fetchEmployees = useCallback(
    async (nextStatus: EmployeeStatusFilter, nextQuery: string) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams({ status: nextStatus });
        if (nextQuery.trim()) {
          params.set("q", nextQuery.trim());
        }
        const response = await fetch(
          `/api/admin/employees?${params.toString()}`,
          { cache: "no-store" }
        );
        const data = (await response.json()) as {
          employees?: EmployeeListItem[];
          counts?: EmployeeCounts;
          resetRequests?: PasswordResetRequestItem[];
          error?: string;
        };
        if (!response.ok) {
          setBanner({
            type: "error",
            message: data.error ?? "Failed to load employees.",
          });
          return;
        }
        setEmployees(data.employees ?? []);
        if (data.counts) {
          setCounts(data.counts);
        }
        if (data.resetRequests) {
          setResetRequests(data.resetRequests);
        }
      } catch {
        setBanner({
          type: "error",
          message: "Unable to reach employee management service.",
        });
      } finally {
        setLoadingList(false);
      }
    },
    []
  );

  const isFirstRender = useRef(true);

  // Debounced server search & status filter
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchEmployees(statusFilter, searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [statusFilter, searchQuery, fetchEmployees]);

  function openAddModal() {
    setFormModalMode("add");
    setEditingEmployee(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  function openEditModal(employee: EmployeeListItem) {
    setFormModalMode("edit");
    setEditingEmployee(employee);
    setForm({
      name: employee.name,
      employeeId: employee.employeeId,
      email: employee.email,
      phone: employee.phone ?? "",
      department: employee.department ?? "",
      password: "",
    });
    setFormError(null);
  }

  function closeFormModal() {
    setFormModalMode(null);
    setEditingEmployee(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmittingForm(true);

    try {
      if (formModalMode === "add") {
        const response = await fetch("/api/admin/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = (await response.json()) as {
          employee?: EmployeeListItem;
          error?: string;
        };
        if (!response.ok) {
          setFormError(data.error ?? "Failed to create employee.");
          return;
        }
        closeFormModal();
        setBanner({
          type: "success",
          message: `Added employee ${data.employee?.name ?? ""} (${data.employee?.employeeId ?? ""}).`,
        });
        await fetchEmployees(statusFilter, searchQuery);
      } else if (formModalMode === "edit" && editingEmployee) {
        const response = await fetch(
          `/api/admin/employees/${editingEmployee.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: form.name,
              employeeId: form.employeeId,
              email: form.email,
              phone: form.phone,
              department: form.department,
            }),
          }
        );
        const data = (await response.json()) as {
          employee?: EmployeeListItem;
          error?: string;
        };
        if (!response.ok) {
          setFormError(data.error ?? "Failed to update employee.");
          return;
        }
        closeFormModal();
        setBanner({
          type: "success",
          message: `Updated ${data.employee?.name ?? "employee"}.`,
        });
        await fetchEmployees(statusFilter, searchQuery);
      }
    } catch {
      setFormError("Network error while saving employee.");
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handleToggleActive(employee: EmployeeListItem) {
    setBusyRowId(employee.id);
    setBanner(null);
    try {
      const response = await fetch(`/api/admin/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !employee.isActive }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setBanner({
          type: "error",
          message: data.error ?? "Unable to update employee status.",
        });
        return;
      }
      setBanner({
        type: "success",
        message: employee.isActive
          ? `${employee.name} deactivated and can no longer log in.`
          : `${employee.name} reactivated and can now log in.`,
      });
      await fetchEmployees(statusFilter, searchQuery);
    } catch {
      setBanner({
        type: "error",
        message: "Unable to update employee status.",
      });
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setSubmittingDelete(true);
    setBanner(null);
    try {
      const response = await fetch(
        `/api/admin/employees/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setBanner({
          type: "error",
          message: data.error ?? "Unable to delete employee.",
        });
        return;
      }
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      setBanner({
        type: "success",
        message: `Deleted ${deletedName}. Their account can no longer log in.`,
      });
      await fetchEmployees(statusFilter, searchQuery);
    } catch {
      setBanner({
        type: "error",
        message: "Network error while deleting employee.",
      });
    } finally {
      setSubmittingDelete(false);
    }
  }

  function openResetModal(employee: EmployeeListItem) {
    setResetTarget(employee);
    setNewPassword("");
    setConfirmPassword("");
    setResetError(null);
  }

  async function handleResetSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resetTarget) return;

    if (newPassword.length < 6) {
      setResetError("Temporary password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetError(null);
    setSubmittingReset(true);

    try {
      const response = await fetch(
        `/api/admin/employees/${resetTarget.id}/reset-password`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: newPassword }),
        }
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setResetError(data.error ?? "Failed to reset password.");
        return;
      }
      const targetId = resetTarget.id;
      const targetName = resetTarget.name;
      setResetTarget(null);
      setNewPassword("");
      setConfirmPassword("");
      setResetRequests((prev) => prev.filter((req) => req.userId !== targetId));
      setBanner({
        type: "success",
        message: `Password reset for ${targetName}. Passwords are hashed and cannot be viewed.`,
      });
    } catch {
      setResetError("Network error while resetting password.");
    } finally {
      setSubmittingReset(false);
    }
  }

  const filterTabs: { key: EmployeeStatusFilter; label: string; count: number }[] =
    [
      { key: "active", label: "Active Employees", count: counts.active },
      { key: "inactive", label: "Inactive", count: counts.inactive },
      { key: "all", label: "All Employees", count: counts.all },
    ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Employee Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add, edit, deactivate, delete, or reset passwords for employees.
            Passwords are hashed and never visible after creation.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Add Employee
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          <span>{banner.message}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="ml-4 text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {resetRequests.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
            Pending Password Reset Requests ({resetRequests.length})
          </p>
          <div className="mt-2 divide-y divide-amber-200/70">
            {resetRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-2 py-2 sm:flex-row sm:items-center"
              >
                <div className="text-xs text-amber-900">
                  <span className="font-semibold">{req.user.name}</span> (
                  {req.user.employeeId} · {req.user.email})
                  {req.note && (
                    <span className="ml-2 text-amber-800">— “{req.note}”</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openResetModal({
                      ...req.user,
                      taskCount: 0,
                    })
                  }
                  className="self-start rounded-md border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 sm:self-auto"
                >
                  Reset Password
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => {
            const isSelected = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-80">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or Employee ID..."
            aria-label="Search employees by name or Employee ID"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Employee ID</th>
                <th className="px-5 py-3.5">Name</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Tasks</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {employees.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {loadingList
                      ? "Loading employees..."
                      : "No employees match the current filter or search."}
                  </td>
                </tr>
              ) : (
                employees.map((employee) => {
                  const isBusy = busyRowId === employee.id;
                  return (
                    <tr key={employee.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-medium text-slate-700">
                        {employee.employeeId}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">
                        {employee.name}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {employee.email}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {employee.phone || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {employee.department || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <ActiveBadge isActive={employee.isActive} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {employee.taskCount}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2 text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => openEditModal(employee)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openResetModal(employee)}
                            className="rounded-md border border-indigo-200 px-2.5 py-1 text-indigo-700 hover:bg-indigo-50"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(employee)}
                            className={`rounded-md border px-2.5 py-1 disabled:opacity-50 ${
                              employee.isActive
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {employee.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(employee)}
                            className="rounded-md border border-rose-200 px-2.5 py-1 text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      {formModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {formModalMode === "add" ? "Add New Employee" : "Edit Employee"}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="emp-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="emp-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    placeholder="Samira Patel"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emp-id"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Employee ID
                  </label>
                  <input
                    id="emp-id"
                    type="text"
                    required
                    value={form.employeeId}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        employeeId: e.target.value,
                      }))
                    }
                    placeholder="EMP-104"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="emp-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Work Email
                </label>
                <input
                  id="emp-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="samira.patel@company.com"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="emp-phone"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Phone
                  </label>
                  <input
                    id="emp-phone"
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="+1-555-0104"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="emp-department"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Department
                  </label>
                  <input
                    id="emp-department"
                    type="text"
                    required
                    value={form.department}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        department: e.target.value,
                      }))
                    }
                    placeholder="Engineering"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {formModalMode === "add" && (
                <div>
                  <label
                    htmlFor="emp-temp-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Temporary Password
                  </label>
                  <input
                    id="emp-temp-password"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    placeholder="Minimum 6 characters"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Password is hashed with bcrypt and cannot be viewed after
                    creation.
                  </p>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submittingForm
                    ? "Saving..."
                    : formModalMode === "add"
                      ? "Create Employee"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Reset Employee Password
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Set a new temporary password for{" "}
              <span className="font-semibold">{resetTarget.name}</span> (
              {resetTarget.employeeId}). Existing passwords cannot be viewed.
            </p>

            <form onSubmit={handleResetSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="reset-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  New Temporary Password
                </label>
                <input
                  id="reset-password"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-password-confirm"
                  className="block text-xs font-medium text-slate-700"
                >
                  Confirm Temporary Password
                </label>
                <input
                  id="reset-password-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter temporary password"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {resetError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {resetError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReset}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submittingReset ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              Delete Employee
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget.name}
              </span>{" "}
              ({deleteTarget.employeeId})? They will no longer be able to log
              in, and their assigned tasks will be removed.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingDelete}
                onClick={handleDeleteConfirm}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submittingDelete ? "Deleting..." : "Delete Employee"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
