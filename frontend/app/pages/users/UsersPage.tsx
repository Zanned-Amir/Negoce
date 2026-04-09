import { useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/common/DataTable";
import {
  type FilterConfig,
  DataTableFilters,
} from "@/components/common/DataTableFilters";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateUser,
  useDeleteUser,
  useResetUserPassword,
  useUpdateUser,
  useUserDetails,
  useUserRoles,
} from "@/features/users/hooks";
import { useAuthStore } from "@/features/auth/store";
import type { AccountStatusType, User } from "@/features/users/types";
import { useDataTableFilters } from "@/lib/hooks/useDataTableFilters";
import { usePaginatedQuery } from "@/lib/hooks/usePaginatedQuery";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { Pencil, Plus, RefreshCw, Trash2, UserCog, Users } from "lucide-react";

type ViewMode = "details" | "edit";

const statusTheme: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  suspended: "bg-amber-100 text-amber-700",
  inactive: "bg-slate-200 text-slate-700",
  deactivated: "bg-rose-100 text-rose-700",
  soft_deleted: "bg-red-100 text-red-700",
};

const accountStatusOptions: AccountStatusType[] = [
  "active",
  "suspended",
  "inactive",
  "deactivated",
  "soft_deleted",
];

const buildFilterParamKey = (key: string): `filter.${string}` =>
  `filter.${key}`;

export default function UsersPage() {
  const currentUser = useAuthStore((state) => state.user);
  const currentUserId = currentUser?.id ?? null;

  const {
    activeFilters,
    handleFilterChange,
    handleClearAll: resetActiveFilters,
  } = useDataTableFilters();

  const {
    items,
    meta,
    isLoading,
    refetch,
    goToPage,
    setLimit,
    setSort,
    setSearch,
    setFilter,
    clearFilter,
    clearAllFilters,
  } = usePaginatedQuery<User>({
    queryKey: QUERY_KEYS.users.all()[0],
    endpoint: "/users",
    initialParams: { sortBy: "created_at:DESC", include_roles: true },
  });

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("details");
  const [editForm, setEditForm] = useState({
    full_name: "",
    email: "",
    phone_number: "",
    status: "active" as AccountStatusType,
  });
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    full_name: "",
    email: "",
    phone_number: "",
    role_id: "",
  });
  const [resetPasswordForm, setResetPasswordForm] = useState({
    auto_generate_password: true,
    new_password: "",
  });

  const selectedUserQuery = useUserDetails(selectedUserId ?? undefined);
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();
  const createUser = useCreateUser();
  const resetUserPassword = useResetUserPassword();
  const rolesQuery = useUserRoles();

  useEffect(() => {
    const selected = selectedUserQuery.data as User | undefined;
    if (!selected) return;

    setEditForm({
      full_name: selected.full_name ?? "",
      email: selected.email ?? "",
      phone_number: selected.phone_number ?? "",
      status: selected.status ?? "active",
    });
  }, [selectedUserQuery.data]);

  const applyFilterChange = (key: string, value: string | undefined) => {
    handleFilterChange(key, value);

    const filterKey = buildFilterParamKey(key);
    if (!value) {
      clearFilter(filterKey);
      return;
    }

    setFilter({ [filterKey]: value });
  };

  const clearAllTableFilters = () => {
    resetActiveFilters();
    clearAllFilters();
  };

  const filterConfig: FilterConfig[] = [
    {
      key: "status",
      label: "Status",
      type: "select",
      options: accountStatusOptions.map((value) => ({
        value,
        label: value,
      })),
      operator: "$eq",
    },
    {
      key: "is_verified",
      label: "Verified",
      type: "boolean",
      operator: "$eq",
      booleanLabels: { true: "Verified", false: "Not verified" },
    },
    {
      key: "full_name",
      label: "Full Name",
      type: "text",
      operator: "$ilike",
    },
    {
      key: "email",
      label: "Email",
      type: "text",
      operator: "$ilike",
    },
    {
      key: "created_at",
      label: "Created At",
      type: "date-range",
      useBtw: true,
    },
  ];

  const selectedUser = useMemo(
    () => (selectedUserQuery.data as User | undefined) ?? null,
    [selectedUserQuery.data],
  );

  return (
    <div className="p-4 md:p-6 space-y-4 bg-[#f4f8fb] min-h-full">
      <PageHeader
        icon={<Users size={18} />}
        title="Users"
        description="Manage users with filters, details, edit, delete and reset password"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void refetch()}>
              <RefreshCw size={14} />
              Refresh
            </Button>
            <Button
              className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              <Plus size={14} />
              {showCreateForm ? "Hide Create" : "Create User"}
            </Button>
          </div>
        }
      />

      {showCreateForm && (
        <Card className="border-[#d4e4ea]">
          <CardHeader>
            <CardTitle>Create User</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="create_full_name">Full Name</Label>
                <Input
                  id="create_full_name"
                  value={createForm.full_name}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      full_name: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="create_email">Email</Label>
                <Input
                  id="create_email"
                  type="email"
                  value={createForm.email}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      email: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="create_phone_number">Phone Number</Label>
                <Input
                  id="create_phone_number"
                  value={createForm.phone_number}
                  onChange={(event) =>
                    setCreateForm((prev) => ({
                      ...prev,
                      phone_number: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={createForm.role_id}
                  onValueChange={(value) =>
                    setCreateForm((prev) => ({ ...prev, role_id: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {(rolesQuery.data ?? []).map(
                      (role: { id: number; name: string }) => (
                        <SelectItem key={role.id} value={String(role.id)}>
                          {role.name}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </Button>
              <Button
                className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
                disabled={
                  createUser.isPending ||
                  !createForm.full_name ||
                  !createForm.email ||
                  !createForm.role_id
                }
                onClick={() => {
                  createUser.mutate(
                    {
                      full_name: createForm.full_name,
                      email: createForm.email,
                      phone_number: createForm.phone_number || undefined,
                      roles: [Number(createForm.role_id)],
                      auto_generate_password: true,
                      is_verified: true,
                      is_m2fa_enabled: false,
                    },
                    {
                      onSuccess: () => {
                        setCreateForm({
                          full_name: "",
                          email: "",
                          phone_number: "",
                          role_id: "",
                        });
                        setShowCreateForm(false);
                      },
                    },
                  );
                }}
              >
                Create
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="rounded-xl border border-[#d4e4ea] bg-white p-4 space-y-4">
        <DataTableFilters
          filters={filterConfig}
          activeFilters={activeFilters}
          onFilterChange={applyFilterChange}
          onClearAll={clearAllTableFilters}
          enableDebounce
        />

        <DataTable
          data={items}
          columns={[
            { key: "id", label: "ID", sortable: true },
            {
              key: "full_name",
              label: "Full Name",
              sortable: true,
              render: (value, row) => (
                <div className="inline-flex items-center gap-2">
                  <span>{String(value || "-")}</span>
                  {currentUserId != null && row.id === currentUserId && (
                    <span className="inline-flex items-center rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                      Current
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: "roles",
              label: "Role",
              render: (_value, row) => {
                const names = (row.roles ?? [])
                  .map((role) => role?.name)
                  .filter((name): name is string => Boolean(name));
                return names.length ? names.join(", ") : "-";
              },
            },
            { key: "email", label: "Email", sortable: true },
            {
              key: "status",
              label: "Status",
              sortable: true,
              render: (value) => {
                const status = String(value);
                return (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${statusTheme[status] ?? "bg-slate-100 text-slate-700"}`}
                  >
                    {status}
                  </span>
                );
              },
            },
            {
              key: "last_login_at",
              label: "Last Login",
              sortable: true,
              render: (value) =>
                value
                  ? new Date(String(value)).toLocaleDateString("fr-TN")
                  : "-",
            },
          ]}
          meta={meta}
          isLoading={isLoading}
          onPageChange={goToPage}
          onPageSizeChange={setLimit}
          onSortChange={setSort}
          onSearchChange={setSearch}
          actions={(item) => (
            <div className="inline-flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedUserId(item.id);
                  setViewMode("details");
                }}
              >
                Details
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedUserId(item.id);
                  setViewMode("edit");
                }}
              >
                <Pencil size={16} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:text-rose-700"
                disabled={deleteUser.isPending}
                onClick={() => {
                  const confirmed = window.confirm(
                    `Delete user ${item.full_name || item.email}?`,
                  );
                  if (!confirmed) return;
                  deleteUser.mutate(item.id, {
                    onSuccess: () => {
                      if (selectedUserId === item.id) {
                        setSelectedUserId(null);
                      }
                    },
                  });
                }}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          )}
        />
      </div>

      {selectedUserId && (
        <Card className="border-[#d4e4ea]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog size={16} />
              {viewMode === "details" ? "User Details" : "Edit User"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedUserQuery.isLoading && (
              <p className="text-sm text-slate-500">Loading user details...</p>
            )}

            {!selectedUserQuery.isLoading &&
              selectedUser &&
              viewMode === "details" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500">Full Name</p>
                    <p className="font-semibold text-slate-900">
                      {selectedUser.full_name || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Email</p>
                    <p className="font-semibold text-slate-900">
                      {selectedUser.email || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Phone</p>
                    <p className="font-semibold text-slate-900">
                      {selectedUser.phone_number || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Status</p>
                    <p className="font-semibold text-slate-900">
                      {selectedUser.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Role</p>
                    <p className="font-semibold text-slate-900">
                      {(selectedUser.roles ?? [])
                        .map((role) => role?.name)
                        .filter((name): name is string => Boolean(name))
                        .join(", ") || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Last Login</p>
                    <p className="font-semibold text-slate-900">
                      {selectedUser.last_login_at
                        ? new Date(selectedUser.last_login_at).toLocaleString(
                            "fr-TN",
                          )
                        : "-"}
                    </p>
                  </div>
                </div>
              )}

            {!selectedUserQuery.isLoading &&
              selectedUser &&
              viewMode === "edit" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit_full_name">Full Name</Label>
                      <Input
                        id="edit_full_name"
                        value={editForm.full_name}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            full_name: event.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="edit_email">Email</Label>
                      <Input
                        id="edit_email"
                        type="email"
                        value={editForm.email}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            email: event.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="edit_phone_number">Phone Number</Label>
                      <Input
                        id="edit_phone_number"
                        value={editForm.phone_number}
                        onChange={(event) =>
                          setEditForm((prev) => ({
                            ...prev,
                            phone_number: event.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Status</Label>
                      <Select
                        value={editForm.status}
                        onValueChange={(value) =>
                          setEditForm((prev) => ({
                            ...prev,
                            status: value as AccountStatusType,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {accountStatusOptions.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 justify-end">
                    <Button
                      variant="outline"
                      onClick={() => setViewMode("details")}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
                      disabled={updateUser.isPending || !selectedUserId}
                      onClick={() => {
                        if (!selectedUserId) return;
                        updateUser.mutate({
                          id: selectedUserId,
                          payload: {
                            full_name: editForm.full_name,
                            email: editForm.email,
                            phone_number: editForm.phone_number || null,
                            status: editForm.status,
                          },
                        });
                      }}
                    >
                      Save Changes
                    </Button>
                  </div>
                </div>
              )}

            {!selectedUserQuery.isLoading && selectedUser && (
              <div className="rounded-lg border border-slate-200 p-3 space-y-3">
                <p className="text-sm font-semibold text-slate-800">
                  Reset Password
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Mode</Label>
                    <Select
                      value={
                        resetPasswordForm.auto_generate_password
                          ? "auto"
                          : "manual"
                      }
                      onValueChange={(value) =>
                        setResetPasswordForm((prev) => ({
                          ...prev,
                          auto_generate_password: value === "auto",
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto-generate</SelectItem>
                        <SelectItem value="manual">Manual password</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {!resetPasswordForm.auto_generate_password && (
                    <div className="space-y-1.5">
                      <Label htmlFor="manual_new_password">New Password</Label>
                      <Input
                        id="manual_new_password"
                        type="password"
                        value={resetPasswordForm.new_password}
                        onChange={(event) =>
                          setResetPasswordForm((prev) => ({
                            ...prev,
                            new_password: event.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    disabled={
                      resetUserPassword.isPending ||
                      !selectedUserId ||
                      (!resetPasswordForm.auto_generate_password &&
                        !resetPasswordForm.new_password)
                    }
                    onClick={() => {
                      if (!selectedUserId) return;
                      resetUserPassword.mutate(
                        {
                          id: selectedUserId,
                          payload: resetPasswordForm.auto_generate_password
                            ? { auto_generate_password: true }
                            : {
                                auto_generate_password: false,
                                new_password: resetPasswordForm.new_password,
                              },
                        },
                        {
                          onSuccess: () => {
                            setResetPasswordForm({
                              auto_generate_password: true,
                              new_password: "",
                            });
                          },
                        },
                      );
                    }}
                  >
                    Reset Password
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
