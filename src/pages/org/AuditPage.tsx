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
    apiRequest<{ entries: AuditEntry[] }>('/organizations/current/audit')
      .then(({ data }) => setEntries(data.entries))
      .catch((caught) => {
        toast('error', errorMessage(caught));
        setEntries([]);
      });
  }, [toast]);

  return (
    <AppShell variant="organization" title="Audit log" subtitle="Organization-scoped activity and change history">
      <div className="space-y-6">
        <SidebarHint
          icon={<LockKeyhole className="h-5 w-5" />}
          title="Complete traceability"
          text="Employee changes, configuration overrides, transfers and access notes are recorded with actor, scope and before/after values."
        />
        <Card>
          <CardHeader title="Organization activity" description="Most recent auditable actions" />
          <AuditTable entries={entries} />
        </Card>
      </div>
    </AppShell>
  );
}
