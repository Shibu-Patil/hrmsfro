import { useState } from 'react';
import { ChevronDown, ChevronRight, ScrollText } from 'lucide-react';
import { Badge, EmptyState, Spinner, cn, formatDate, prettyKey } from './ui';
import type { AuditEntry } from '../types';

export interface AuditLookups {
  companies?: Record<string, string>;
  employees?: Record<string, string>;
  users?: Record<string, string>;
}

function readableValue(key: string, value: unknown, lookups: AuditLookups): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string') {
    if (key === 'companyId') return lookups.companies?.[value] ?? `Company ${value.slice(0, 8)}`;
    if (key === 'employeeId') return lookups.employees?.[value] ?? `Employee ${value.slice(0, 8)}`;
    if (key === 'userId' || key === 'requestedBy' || key === 'decidedBy' || key === 'createdBy') {
      return lookups.users?.[value] ?? `User ${value.slice(0, 8)}`;
    }
    return value;
  }
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map((item) => readableValue(key, item, lookups)).join(', ');
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([nestedKey, nestedValue]) => `${prettyKey(nestedKey)}: ${readableValue(nestedKey, nestedValue, lookups)}`)
      .join(' · ');
  }
  return String(value);
}

function ValueBlock({
  label,
  value,
  lookups,
}: {
  label: string;
  value: unknown;
  lookups: AuditLookups;
}) {
  const entries = value && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
    : [];
  return (
    <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      {entries.length > 0 ? (
        <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {entries.map(([key, item]) => (
            <div key={key} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 py-1 last:border-0">
              <dt className="text-slate-500">{prettyKey(key)}</dt>
              <dd className="max-w-[60%] break-words text-right font-medium text-slate-800">{readableValue(key, item, lookups)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="break-words font-medium text-slate-800">{readableValue(label, value, lookups)}</p>
      )}
    </div>
  );
}

export function AuditTable({
  entries,
  loading,
  lookups = {},
}: {
  entries: AuditEntry[] | null;
  loading?: boolean;
  lookups?: AuditLookups;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (loading || entries === null) return <Spinner label="Loading audit entries…" />;
  if (entries.length === 0) {
    return <EmptyState title="No audit entries" description="Important actions will be recorded here automatically." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <th className="w-10 px-3 py-3" />
            <th className="px-3 py-3">When</th>
            <th className="px-3 py-3">Actor</th>
            <th className="px-3 py-3">Module</th>
            <th className="px-3 py-3">Action</th>
            <th className="px-3 py-3">Entity</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {entries.map((entry) => {
            const open = expanded.has(entry.id);
            const hasDetails = Boolean(entry.oldValues || entry.newValues || entry.reason);
            return (
              <tr key={entry.id} className={cn('transition', open ? 'bg-slate-50/60' : 'hover:bg-slate-50/60')}>
                <td className="px-3 py-3">
                  <button
                    onClick={() => toggle(entry.id)}
                    disabled={!hasDetails}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    aria-label={open ? 'Collapse details' : 'Expand details'}
                  >
                    {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{formatDate(entry.createdAt)}</td>
                <td className="px-3 py-3">
                  <p className="font-medium text-slate-700">{entry.actorRole ?? 'system'}</p>
                  <p className="text-xs text-slate-400">{entry.actorId ? readableValue('userId', entry.actorId, lookups) : '—'}</p>
                </td>
                <td className="px-3 py-3"><Badge tone="info">{entry.module}</Badge></td>
                <td className="px-3 py-3 font-medium text-slate-700">{entry.action.replaceAll('_', ' ').toLowerCase()}</td>
                <td className="px-3 py-3">
                  <p className="text-slate-600">{entry.entityType ?? '—'}</p>
                  <p className="font-mono text-xs text-slate-400">{entry.entityId?.slice(0, 8) ?? ''}</p>
                </td>
                {open && (
                  <td colSpan={6} className="border-t border-slate-100 bg-slate-50/80 px-5 py-4">
                    <div className="grid gap-3 lg:grid-cols-2">
                      <ValueBlock label="Before" value={entry.oldValues} lookups={lookups} />
                      <ValueBlock label="After" value={entry.newValues} lookups={lookups} />
                      {entry.reason && (
                        <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 lg:col-span-2">
                          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Reason</p>
                          <p className="text-slate-700">{entry.reason}</p>
                        </div>
                      )}
                      {entry.ip && (
                        <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200 lg:col-span-2">
                          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">IP address</p>
                          <p className="font-mono text-slate-600">{entry.ip}</p>
                        </div>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
        <ScrollText className="h-3.5 w-3.5" /> Append-only audit trail · {entries.length} entries
      </div>
    </div>
  );
}
