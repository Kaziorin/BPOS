"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  UserX,
  UserCheck,
  X,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import FormSelect from "@/components/ui/FormSelect";
import ActionButton from "@/components/ui/ActionButton";
import {
  AdminOverviewData,
  fetchAdminOverview,
  fetchAdminCustomers,
  createAdminCustomer,
  updateAdminCustomer,
  updateAdminCustomerStatus,
} from "@/lib/adminApi";
import toast from "react-hot-toast";

const PAGE_LIMIT = 20;

export default function AdminUsersPage() {
  const [meta, setMeta] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  // Add / Edit User Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [uName, setUName] = useState("");
  const [uPhone, setUPhone] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [uStatus, setUStatus] = useState("ACTIVE");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadMeta = async () => {
    try {
      setMeta(await fetchAdminOverview());
    } catch {
      // ignore
    }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminCustomers({
        search: debouncedSearch,
        filter: filterType,
        sort: sortOrder,
        page,
        limit: PAGE_LIMIT,
      });
      setUsers(res.items || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadUsers();
  }, [debouncedSearch, filterType, sortOrder, page]);

  const openAddModal = () => {
    setEditingUser(null);
    setUName("");
    setUPhone("");
    setUEmail("");
    setUPassword("");
    setShowPassword(false);
    setUStatus("ACTIVE");
    setIsModalOpen(true);
  };

  const openEditModal = (u: any) => {
    setEditingUser(u);
    setUName(u.name || "");
    setUPhone(u.phone || "");
    setUEmail(u.email || "");
    setUPassword("");
    setShowPassword(false);
    setUStatus((u.status || "ACTIVE").toUpperCase());
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || !uPhone.trim()) {
      toast.error("Name and phone number are required");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: uName.trim(),
        phone: uPhone.trim(),
        email: uEmail.trim() || undefined,
        password: uPassword || undefined,
        status: uStatus,
      };
      if (editingUser) {
        await updateAdminCustomer(editingUser.id, payload);
        toast.success("User updated");
      } else {
        await createAdminCustomer(payload);
        toast.success("User created");
        setPage(1);
      }
      setIsModalOpen(false);
      await loadUsers();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Failed to save user");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: any) => {
    const current = (u.status || "ACTIVE").toUpperCase();
    const nextStatus: "ACTIVE" | "INACTIVE" = current === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setTogglingId(u.id);
    try {
      await updateAdminCustomerStatus(u.id, nextStatus);
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, status: nextStatus } : item))
      );
      toast.success(nextStatus === "ACTIVE" ? "User activated" : "User deactivated");
    } catch {
      toast.error("Failed to update user status");
    } finally {
      setTogglingId(null);
    }
  };

  const columns: TableColumn<any>[] = [
    {
      key: "name",
      header: "User Name",
      className: "font-semibold !text-stone-800 whitespace-nowrap",
      render: (u) => u.name || "Customer",
    },
    {
      key: "phone",
      header: "Phone",
      align: "center",
      className: "!text-stone-700 whitespace-nowrap",
      render: (u) => u.phone || "-",
    },
    {
      key: "email",
      header: "Email",
      align: "center",
      className: "!text-stone-600 whitespace-nowrap",
      render: (u) => u.email || "-",
    },
    {
      key: "orders",
      header: "Website Orders",
      align: "center",
      className: "font-bold text-orange-600 tabular-nums whitespace-nowrap",
      render: (u) => Number(u.orderCount || 0),
    },
    {
      key: "status",
      header: "Status",
      align: "center",
      className: "whitespace-nowrap",
      render: (u) => {
        const isActive = (u.status || "ACTIVE").toUpperCase() === "ACTIVE";
        return (
          <span
            className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${
              isActive
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {(u.status || "active").toLowerCase()}
          </span>
        );
      },
    },
    {
      key: "joined",
      header: "Joined",
      align: "center",
      className: "!text-stone-500 whitespace-nowrap",
      render: (u) =>
        u.createdAt
          ? new Date(u.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "-",
    },
    {
      key: "action",
      header: "Action",
      align: "center",
      className: "whitespace-nowrap",
      render: (u) => {
        const isActive = (u.status || "ACTIVE").toUpperCase() === "ACTIVE";
        return (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => openEditModal(u)}
              title="Edit User"
              className="p-1.5 rounded-lg text-stone-500 hover:text-orange-600 hover:bg-orange-50 transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={togglingId === u.id}
              onClick={() => handleToggleStatus(u)}
              title={isActive ? "Deactivate User" : "Activate User"}
              className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 cursor-pointer ${
                isActive
                  ? "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                  : "text-emerald-600 hover:bg-emerald-50"
              }`}
            >
              {isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
            </button>
          </div>
        );
      },
    },
  ];

  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endItem = Math.min(totalCount, (page - 1) * PAGE_LIMIT + users.length);

  return (
    <AdminShell
      title="Users"
      tenantName={meta?.tenant?.name}
      tenantSlug={meta?.tenant?.slug}
      loading={loading}
      onRefresh={loadUsers}
    >
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-orange-100 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-bold !text-stone-800">User List</h2>
          <ActionButton
            type="button"
            onClick={openAddModal}
            className="!h-9 !px-4 !text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add User</span>
          </ActionButton>
        </div>

        {/* Search, Filter & Sort Bar */}
        <div className="px-5 py-3.5 border-b border-orange-100 bg-[#FAF8F5]/60 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] max-w-md">
            <FormInput
              id="userSearch"
              type="text"
              placeholder="Search name, phone, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              className="!h-10 bg-white"
            />
          </div>

          <div className="w-48">
            <FormSelect
              ariaLabel="Filter users"
              value={filterType}
              onChange={(val) => {
                setFilterType(val);
                setPage(1);
              }}
              triggerClassName="!h-10 !bg-white"
              options={[
                { value: "ALL", label: "All Users" },
                { value: "WITH_ORDERS", label: "With Website Orders" },
                { value: "REGISTERED", label: "Registered Accounts" },
              ]}
            />
          </div>

          <div className="w-44">
            <FormSelect
              ariaLabel="Sort users"
              value={sortOrder}
              onChange={(val) => {
                setSortOrder(val);
                setPage(1);
              }}
              triggerClassName="!h-10 !bg-white"
              options={[
                { value: "newest", label: "Newest First" },
                { value: "oldest", label: "Oldest First" },
                { value: "name_asc", label: "Name: A–Z" },
                { value: "orders_desc", label: "Most Orders" },
              ]}
            />
          </div>

          {(searchQuery || filterType !== "ALL" || sortOrder !== "newest") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setDebouncedSearch("");
                setFilterType("ALL");
                setSortOrder("newest");
                setPage(1);
              }}
              className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#FFF1E0] border border-orange-200 text-xs font-semibold text-orange-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <DataTable
          columns={columns}
          data={users}
          rowKey={(u) => u.id}
          emptyMessage="No users match your search or filter."
        />

        {/* Server-Side Numbered Pagination (20 per page) */}
        {totalCount > 0 && (
          <div className="px-5 py-3.5 border-t border-orange-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#FAF8F5]/50">
            <p className="text-xs !text-stone-500 tabular-nums">
              Showing <strong className="!text-stone-800">{startItem}–{endItem}</strong> of{" "}
              <strong className="!text-stone-800">{totalCount}</strong> users
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setPage(pNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      pNum === page
                        ? "bg-orange-600 border-orange-600 !text-white"
                        : "bg-white border-stone-200 !text-stone-700 hover:border-orange-400"
                    }`}
                  >
                    {pNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 text-xs font-medium !text-stone-700 hover:border-orange-400 hover:!text-orange-600 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-orange-200/80 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-orange-100 flex items-center justify-between bg-[#FAF5EE]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-orange-600" />
                <h3 className="text-base font-bold !text-stone-800">
                  {editingUser ? "Edit User" : "Add User"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-500 hover:bg-orange-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 overflow-y-auto space-y-4">
              <FormInput
                id="uName"
                label="Full Name *"
                type="text"
                required
                placeholder="Enter user name"
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                leftIcon={<User className="w-4 h-4" />}
              />

              <div className={`grid grid-cols-1 ${editingUser ? "sm:grid-cols-2" : ""} gap-4`}>
                <FormInput
                  id="uPhone"
                  label="Phone Number *"
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={uPhone}
                  onChange={(e) => setUPhone(e.target.value)}
                  leftIcon={<Phone className="w-4 h-4" />}
                />
                {editingUser && (
                  <FormSelect
                    label="Status"
                    value={uStatus}
                    onChange={setUStatus}
                    options={[
                      { value: "ACTIVE", label: "Active" },
                      { value: "INACTIVE", label: "Inactive" },
                    ]}
                  />
                )}
              </div>

              <FormInput
                id="uEmail"
                label="Email"
                type="email"
                placeholder="user@email.com"
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
              />

              <div className="space-y-1.5">
                <label htmlFor="uPassword" className="block text-xs font-semibold !text-stone-700">
                  {editingUser ? "New Password (Optional)" : "Password *"}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="uPassword"
                    type={showPassword ? "text" : "password"}
                    required={!editingUser}
                    placeholder={editingUser ? "Leave blank to keep current" : "Enter password"}
                    value={uPassword}
                    onChange={(e) => setUPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#FAF8F5] border border-orange-200/80 text-xs sm:text-sm !text-stone-800 placeholder:text-stone-400 focus:bg-white focus:outline-hidden focus:border-orange-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-orange-100">
                <ActionButton
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </ActionButton>
                <ActionButton type="submit" disabled={saving}>
                  <span>{saving ? "Saving..." : editingUser ? "Update User" : "Create User"}</span>
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
