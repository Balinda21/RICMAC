'use client';

import { useQuery } from '@tanstack/react-query';
import api from '@/lib/axios';
import { Document } from '@/lib/types';
import { DataTable, Column } from '@/components/shared/DataTable';
import { TopBar } from '@/components/shared/TopBar';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { FileText, Download } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';

export default function DocumentsPage() {
  const { data: documents = [], isLoading } = useQuery<Document[]>({
    queryKey: ['documents'],
    queryFn: async () => { const { data } = await api.get('/documents'); return data.data; },
  });

  const columns: Column<Document>[] = [
    { key: 'fileName', header: 'File', render: (d) => (
      <div className="flex items-center gap-2">
        <FileText className="w-4 h-4 text-gray-400 shrink-0" />
        <span className="font-medium text-sm truncate max-w-xs">{d.fileName}</span>
      </div>
    )},
    { key: 'documentType', header: 'Type', render: (d) => <Badge variant="outline">{d.documentType.replace(/_/g, ' ')}</Badge> },
    { key: 'tripId', header: 'Trip', render: (d) => (
      <Link href={`/trips/${d.tripId}`} className="text-brand-600 dark:text-brand-300 hover:underline text-sm">View Trip</Link>
    )},
    { key: 'createdAt', header: 'Uploaded', render: (d) => formatDate(d.createdAt) },
    { key: 'actions', header: '', render: (d) => (
      <a href={`${process.env.NEXT_PUBLIC_SOCKET_URL}${d.fileUrl}`} target="_blank" rel="noreferrer">
        <Button variant="ghost" size="sm"><Download className="h-4 w-4" /></Button>
      </a>
    )},
  ];

  return (
    <div className="flex flex-col h-full">
      <TopBar title="Documents" />
      <div className="flex-1 p-4 sm:p-6 overflow-auto">
        <PageHeader title="Documents" subtitle="All uploaded trip documents" />
        <DataTable
          data={documents as unknown as Record<string, unknown>[]}
          columns={columns}
          loading={isLoading}
          searchable
          searchKeys={['fileName', 'documentType'] as never[]}
          searchPlaceholder="Search documents..."
        />
      </div>
    </div>
  );
}
