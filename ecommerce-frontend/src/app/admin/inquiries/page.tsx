"use client";

import React, { useEffect, useState } from "react";
import { Search, RotateCcw, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import AdminShell from "@/components/admin/AdminShell";
import DataTable, { TableColumn } from "@/components/ui/DataTable";
import FormInput from "@/components/ui/FormInput";
import FormSelect from "@/components/ui/FormSelect";
import { fetchAdminInquiries, deleteAdminInquiry } from "@/lib/adminApi";
import toast from "react-hot-toast";
import { getActiveIntlLocale } from "@/lib/format";

const PAGE_LIMIT = 10;

export default function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadInquiries = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminInquiries({
        search: debouncedSearch,
        sort: sortOrder,
        page,
        limit: PAGE_LIMIT,
      });
      setInquiries(res.items || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      toast.error("Failed to load inquiries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInquiries();
  }, [debouncedSearch, sortOrder, page]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteAdminInquiry(id);
      toast.success("Inquiry deleted");
      await loadInquiries();
    } catch {
      toast.error("Failed to delete inquiry");
    } finally {
      setDeletingId(null);
    }
  };

  const columns: TableColumn<any>[] = [
    {
      key: "name",
      header: "Customer Name",
      className: "font-semibold !text-stone-800 whitespace-nowrap",
      render: (inq) => inq.name || "-",
    },
    {
      key: "contact",
      header: "Phone & Email",
      align: "center",
      className: "whitespace-nowrap",
      render: (inq) => (
        <div className="space-y-0.5">
          <div className="font-medium text-orange-700">{inq.phone || "-"}</div>
          {inq.email && <div className="text-[11px] !text-stone-500">{inq.email}</div>}
        </div>
      ),
    },
    {
      key: "message",
      header: "Message",
      align: "center",
      className: "!text-stone-600 max-w-md",
      render: (inq) => (
        <span className="line-clamp-2 leading-relaxed mx-auto">{inq.message || "-"}</span>
      ),
    },
    {
      key: "date",
      header: "Date",
      align: "center",
      className: "!text-stone-500 whitespace-nowrap",
      render: (inq) =>
        inq.createdAt
          ? new Date(inq.createdAt).toLocaleDateString(getActiveIntlLocale(), {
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
      render: (inq) => (
        <button
          type="button"
          disabled={deletingId === inq.id}
          onClick={() => handleDelete(inq.id)}
          title="Delete Inquiry"
          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  const startItem = totalCount === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endItem = Math.min(totalCount, (page - 1) * PAGE_LIMIT + inquiries.length);

  return (
    <AdminShell title="Inquiries" loading={loading} onRefresh={loadInquiries}>
      <div className="bg-white rounded-2xl border border-orange-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-orange-100 flex items-center justify-between gap-3">
          <h2 className="text-sm sm:text-base font-bold !text-stone-800">Inquiry List</h2>
        </div>

        {/* Search & Sort Bar */}
        <div className="px-5 py-3.5 border-b border-orange-100 bg-[#FAF8F5]/60 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] max-w-md">
            <FormInput
              id="inqSearch"
              type="text"
              placeholder="Search name, phone, email, or message..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              className="!h-10 bg-white"
            />
          </div>

          <div className="w-44">
            <FormSelect
              ariaLabel="Sort inquiries"
              value={sortOrder}
              onChange={(val) => {
                setSortOrder(val);
                setPage(1);
              }}
              triggerClassName="!h-10 !bg-white"
              options={[
                { value: "newest", label: "Newest First" },
                { value: "oldest", label: "Oldest First" },
              ]}
            />
          </div>

          {(searchQuery || sortOrder !== "newest") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setDebouncedSearch("");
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
          data={inquiries}
          rowKey={(inq) => inq.id}
          emptyMessage="No contact inquiries found."
        />

        {totalCount > 0 && (
          <div className="px-5 py-3.5 border-t border-orange-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#FAF8F5]/50">
            <p className="text-xs !text-stone-500 tabular-nums">
              Showing <strong className="!text-stone-800">{startItem}–{endItem}</strong> of{" "}
              <strong className="!text-stone-800">{totalCount}</strong> inquiries
            </p>
            <div className="flex items-center gap-1.5">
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
          </div>
        )}
      </div>
    </AdminShell>
  );
}
