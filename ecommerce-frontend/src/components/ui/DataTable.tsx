"use client";

import React from "react";

export interface TableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  emptyMessage?: string;
}

export default function DataTable<T>({
  columns,
  data,
  rowKey,
  emptyMessage = "No records found.",
}: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-[#FAF5EE] border-b border-orange-100 text-[11px] font-semibold !text-stone-600">
            {columns.map((col, idx) => {
              const alignCls =
                col.align === "right"
                  ? "text-right"
                  : col.align === "center"
                  ? "text-center"
                  : "text-left";
              const padCls =
                idx === 0
                  ? "pl-5 pr-4"
                  : idx === columns.length - 1
                  ? "pl-4 pr-5"
                  : "px-4";
              return (
                <th key={col.key} className={`py-3 whitespace-nowrap ${alignCls} ${padCls}`}>
                  {col.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-orange-100">
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-10 text-center !text-stone-500">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rIdx) => (
              <tr key={rowKey(row, rIdx)} className="hover:bg-[#FAF8F5] align-middle">
                {columns.map((col, cIdx) => {
                  const alignCls =
                    col.align === "right"
                      ? "text-right"
                      : col.align === "center"
                      ? "text-center"
                      : "text-left";
                  const padCls =
                    cIdx === 0
                      ? "pl-5 pr-4"
                      : cIdx === columns.length - 1
                      ? "pl-4 pr-5"
                      : "px-4";
                  return (
                    <td
                      key={col.key}
                      className={`py-3.5 ${alignCls} ${padCls} ${col.className || ""}`}
                    >
                      {col.render(row)}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
