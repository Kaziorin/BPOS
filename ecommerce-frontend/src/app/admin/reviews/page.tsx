"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  RotateCcw,
  Plus,
  Check,
  X,
  Trash2,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import FormSelect from "@/components/ui/FormSelect";
import ActionButton from "@/components/ui/ActionButton";
import {
  AdminReviewItem,
  fetchAdminReviews,
  createAdminReview,
  updateAdminReview,
  deleteAdminReview,
} from "@/lib/adminApi";
import toast from "react-hot-toast";

const PAGE_LIMIT = 20;

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Verified Customer");
  const [newRating, setNewRating] = useState("5");
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminReviews({
        search: debouncedSearch,
        status: statusFilter,
        sort: sortOrder,
        page,
        limit: PAGE_LIMIT,
      });
      setReviews(res.items || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      toast.error("Failed to load reviews");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [debouncedSearch, statusFilter, sortOrder, page]);

  const handleStatusChange = async (id: string, status: "APPROVED" | "REJECTED" | "PENDING") => {
    setActionId(id);
    try {
      await updateAdminReview(id, { status });
      toast.success(`Review ${status.toLowerCase()}`);
      loadReviews();
    } catch {
      toast.error("Failed to update review");
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setActionId(id);
    try {
      await deleteAdminReview(id);
      toast.success("Review deleted");
      loadReviews();
    } catch {
      toast.error("Failed to delete review");
    } finally {
      setActionId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newComment.trim()) {
      toast.error("Name and review comment are required");
      return;
    }
    setSubmitting(true);
    try {
      await createAdminReview({
        name: newName.trim(),
        role: newRole.trim() || "Verified Customer",
        rating: Number(newRating) || 5,
        comment: newComment.trim(),
        status: "APPROVED",
      });
      toast.success("Review added");
      setShowAddModal(false);
      setNewName("");
      setNewRole("Verified Customer");
      setNewRating("5");
      setNewComment("");
      setPage(1);
      loadReviews();
    } catch {
      toast.error("Failed to create review");
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableColumn<AdminReviewItem>[] = [
    {
      key: "name",
      header: "Customer",
      render: (r) => (
        <div className="min-w-0">
          <p className="text-xs font-bold !text-stone-800">{r.name}</p>
          <p className="text-[11px] !text-stone-500">{r.role || "Verified Customer"}</p>
        </div>
      ),
    },
    {
      key: "productName",
      header: "Product",
      render: (r) => (
        <span className="text-xs font-medium !text-stone-700">
          {r.productName || "General Store"}
        </span>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      render: (r) => (
        <div className="inline-flex items-center gap-0.5">
          {[...Array(5)].map((_, idx) => (
            <Star
              key={idx}
              className={`w-3.5 h-3.5 ${
                idx < (r.rating || 5)
                  ? "text-amber-500 fill-amber-500"
                  : "text-stone-300"
              }`}
            />
          ))}
        </div>
      ),
    },
    {
      key: "comment",
      header: "Review",
      render: (r) => (
        <p className="text-xs !text-stone-700 max-w-md line-clamp-2">{r.comment}</p>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => {
        const st = (r.status || "PENDING").toUpperCase();
        const cls =
          st === "APPROVED"
            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
            : st === "REJECTED"
            ? "bg-rose-50 border-rose-200 text-rose-700"
            : "bg-amber-50 border-amber-200 text-amber-700";
        return (
          <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${cls}`}>
            {st}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          {r.status !== "APPROVED" && (
            <button
              type="button"
              disabled={actionId === r.id}
              onClick={() => handleStatusChange(r.id, "APPROVED")}
              title="Approve"
              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 border border-emerald-200 hover:border-emerald-600 text-emerald-700 hover:!text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3 h-3" />
              <span>Approve</span>
            </button>
          )}
          {r.status !== "REJECTED" && (
            <button
              type="button"
              disabled={actionId === r.id}
              onClick={() => handleStatusChange(r.id, "REJECTED")}
              title="Reject / Hide"
              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-600 border border-amber-200 hover:border-amber-600 text-amber-700 hover:!text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-3 h-3" />
              <span>Hide</span>
            </button>
          )}
          <button
            type="button"
            disabled={actionId === r.id}
            onClick={() => handleDelete(r.id)}
            title="Delete"
            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 text-rose-600 hover:!text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AdminShell title="Customer Reviews" loading={loading} onRefresh={loadReviews}>
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="w-full sm:w-64 relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <FormInput
                placeholder="Search customer or review..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="!pl-9"
              />
            </div>
            <div className="w-36">
              <FormSelect
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                options={[
                  { value: "ALL", label: "All Status" },
                  { value: "PENDING", label: "Pending" },
                  { value: "APPROVED", label: "Approved" },
                  { value: "REJECTED", label: "Hidden" },
                ]}
              />
            </div>
            <div className="w-40">
              <FormSelect
                value={sortOrder}
                onChange={(val) => {
                  setSortOrder(val);
                  setPage(1);
                }}
                options={[
                  { value: "newest", label: "Newest First" },
                  { value: "oldest", label: "Oldest First" },
                  { value: "rating_desc", label: "Highest Rating" },
                ]}
              />
            </div>
            {(searchQuery || statusFilter !== "ALL" || sortOrder !== "newest") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("ALL");
                  setSortOrder("newest");
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-orange-200 bg-[#FAF5EE] text-xs font-semibold text-orange-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <ActionButton type="button" onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4" />
            <span>Add Review</span>
          </ActionButton>
        </div>

        <DataTable
          columns={columns}
          data={reviews}
          emptyMessage="No customer reviews found."
          rowKey={(r) => r.id}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-orange-100 text-xs !text-stone-600">
          <span>
            Showing <strong>{reviews.length}</strong> of <strong>{totalCount}</strong> reviews
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 px-2.5 rounded-lg border border-orange-200 bg-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-semibold">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 px-2.5 rounded-lg border border-orange-200 bg-white disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-orange-200 max-w-md w-full p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-orange-100 pb-3">
              <h3 className="text-base font-bold !text-stone-800">Add Customer Review</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              <FormInput
                label="Customer Name *"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Tanzim Ahmed"
              />
              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  label="Role / Tag"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="Verified Buyer"
                />
                <FormSelect
                  label="Rating"
                  value={newRating}
                  onChange={setNewRating}
                  options={[
                    { value: "5", label: "5 Stars" },
                    { value: "4", label: "4 Stars" },
                    { value: "3", label: "3 Stars" },
                    { value: "2", label: "2 Stars" },
                    { value: "1", label: "1 Star" },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold !text-stone-700">Review Comment *</label>
                <textarea
                  required
                  rows={3}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write customer feedback..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-orange-200/90 text-xs !text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-10 px-4 rounded-xl border border-stone-200 text-xs font-semibold !text-stone-600"
                >
                  Cancel
                </button>
                <ActionButton type="submit" disabled={submitting}>
                  <span>{submitting ? "Saving..." : "Save & Approve"}</span>
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
