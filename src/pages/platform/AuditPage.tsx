import { useEffect, useState } from 'react';
import { AppShell, SidebarHint } from '../../components/Layout';
import { AuditTable } from '../../components/AuditTable';
import { LockKeyhole } from 'lucide-react';
import { Card, CardHeader, useToast } from '../../components/ui';
import { apiRequest, errorMessage } from '../../api/client';
import type { AuditEntry } from '../../types';

export function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const toast = useToast();

  useEffect(() => {
    apiRequest<{ entries: AuditEntry[] }>('/platform/audit')
      .then(({ data }) => setEntries(data.entries))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setEntries([]);
      });
  }, [toast]);

  return (
    <AppShell variant="platform" title="Audit log" subtitle="Immutable record of privileged and critical actions">
      <div className="space-y-6">
        <SidebarHint
          icon={<LockKeyhole className="h-5 w-5" />}
          title="Append-only by design"
          text="Audit records cannot be edited or deleted through the API. Super Admin access to organization data is always recorded here."
        />
        <Card>
          <CardHeader title="Platform activity" description="Most recent actions across all organizations" />
          <AuditTable entries={entries} />
        </Card>
      </div>
    </AppShell>
  );
}
