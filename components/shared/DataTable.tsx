'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Column<T = Record<string, unknown>> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: Column<any>[];
  loading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchKeys?: (keyof T)[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  actions?: React.ReactNode;
}

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  loading,
  searchable = true,
  searchPlaceholder = 'Search...',
  searchKeys = [],
  pageSize = 20,
  onRowClick,
  emptyMessage = 'No records found',
  actions,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filtered =
    search && searchKeys.length
      ? data.filter((row) =>
          searchKeys.some((k) =>
            String(row[k] ?? '').toLowerCase().includes(search.toLowerCase()),
          ),
        )
      : data;

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  // Pagination window — 3 pages around current
  const pagesAroundCurrent = Array.from(
    { length: Math.min(3, totalPages) },
    (_, i) => i + Math.max(Math.min(page - 1, totalPages - 2), 1),
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      {(searchable || actions) && (
        <div className="flex items-center justify-between gap-4 px-1">
          {searchable && (
            <div className="relative max-w-xs flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
              <Input
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
          )}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}

      {/* Table card */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-white/[0.05] dark:bg-white/[0.03]">
        <div className="max-w-full overflow-x-auto table-scroll">
          <table className="w-full border-collapse">
            <thead className="border-b border-gray-100 dark:border-white/[0.05]">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={cn(
                      'px-5 py-3 font-medium text-gray-500 text-start text-theme-xs dark:text-gray-400 font-sans',
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {columns.map((col) => (
                      <td key={col.key} className="px-5 py-4">
                        <Skeleton className="h-4 w-full rounded-lg" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginated.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="text-center text-gray-400 dark:text-gray-500 py-16 text-theme-sm font-medium"
                  >
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                paginated.map((row, i) => (
                  <tr
                    key={i}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      'transition-colors duration-100',
                      onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03]',
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-5 py-4 text-gray-500 text-start text-theme-sm dark:text-gray-400 align-middle',
                          col.className,
                        )}
                      >
                        {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-t border-gray-100 dark:border-white/[0.05]">
            <span className="text-theme-xs font-medium text-gray-500 dark:text-gray-400">
              {Math.min((page - 1) * pageSize + 1, filtered.length)}–
              {Math.min(page * pageSize, filtered.length)} of {filtered.length}
            </span>

            <div className="flex items-center">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page === 1}
                className="mr-2.5 flex items-center h-10 justify-center rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-gray-700 shadow-theme-xs hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] text-sm"
              >
                Previous
              </button>
              <div className="flex items-center gap-2">
                {page > 3 && totalPages > 4 && <span className="px-2 text-gray-500 dark:text-gray-400">...</span>}
                {pagesAroundCurrent.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={cn(
                      'flex w-10 items-center justify-center h-10 rounded-lg text-sm font-medium',
                      page === p
                        ? 'bg-brand-500 text-white'
                        : 'text-gray-700 dark:text-gray-400 hover:bg-blue-500/[0.08] hover:text-brand-500 dark:hover:text-brand-500',
                    )}
                  >
                    {p}
                  </button>
                ))}
                {page < totalPages - 2 && totalPages > 4 && <span className="px-2 text-gray-500 dark:text-gray-400">...</span>}
              </div>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page === totalPages}
                className="ml-2.5 flex items-center justify-center rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-gray-700 shadow-theme-xs text-sm hover:bg-gray-50 h-10 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03]"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
