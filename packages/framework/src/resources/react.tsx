"use client";
import { EmptyState, Button, ShellPanelRow, ShellPanelSection } from "@vxture/design-system";
import { parseResourceReport, parseHistoryPage, type ResourceReport, type ResourceState, type HistoryPage, type UsageRecord, type CostRecord } from "./index.js";
export interface ResourcePanelProps {
    readonly report: ResourceReport;
    readonly title: string;
    readonly descriptions?: Readonly<Record<string, string>>;
    readonly icons?: Readonly<Record<string, import("@vxture/design-system").IconName>>;
    readonly labels: Readonly<Record<Exclude<ResourceState, "ready"> | "unlimited" | "observationUnknown", string>>;
}
/** Read-only DS rows. No fabricated percent or authorization derived from readings. */
export function ResourcePanel({ report, title, labels, descriptions, icons }: ResourcePanelProps) {
    const value = parseResourceReport(report, report.plane, report.scopeKey);
    return <ShellPanelSection title={title}>{value.readings.map(r => <ShellPanelRow key={r.metric} icon={icons?.[r.metric]} label={r.label} value={r.state === 'ready' ? (r.unlimited ? labels.unlimited : r.value) : labels[r.state]} unit={r.state === 'ready' && !r.unlimited ? r.unit : undefined} valueTone={r.state === 'ready' ? 'strong' : 'muted'} description={descriptions?.[r.metric]}/>)}</ShellPanelSection>;
}
export interface HistoryPanelProps {
    readonly page: HistoryPage;
    readonly title: string;
    readonly unknownLabel: string;
    readonly emptyLabel: string;
    readonly confirmedLabel: string;
    readonly estimatedLabel: string;
    readonly pendingLabel: string;
    readonly creditsLabel: string;
    readonly quantityLabel: string;
    readonly nextLabel: string;
    readonly onNext?: (cursor: string) => void;
    readonly loading?: boolean;
}
/** An explicit page, never a claim that the full history was loaded. Product owns routing. */
export function HistoryPanel({ page, title, unknownLabel, quantityLabel, emptyLabel, confirmedLabel, estimatedLabel, pendingLabel, creditsLabel, nextLabel, onNext, loading = false }: HistoryPanelProps) {
    const value = parseHistoryPage(page, page.scopeKey, page.kind);
    return <ShellPanelSection title={title}>{value.items.length === 0 && <EmptyState title={emptyLabel}/>}
    {value.items.map((row, index) => value.kind === 'usage' ?
            <ShellPanelSection key={index} title={(row as UsageRecord).taskId}>{(row as UsageRecord).measurements.map((m, i) => <ShellPanelRow key={i} label={m.metric} value={m.amount} unit={m.unit} valueTone="strong" description={value.source + " \u00b7 " + (row as UsageRecord).occurredAt}/>)}</ShellPanelSection> :
            <ShellPanelSection key={index} title={(row as CostRecord).key}>
      <ShellPanelRow label={quantityLabel} value={(row as CostRecord).rawAmount ?? unknownLabel} unit={(row as CostRecord).unit ?? undefined} description={value.source + " \u00b7 " + (row as CostRecord).snapshotAt}/>
      <ShellPanelRow label={creditsLabel} value={(row as CostRecord).creditsMicro}/>
      {(row as CostRecord).amounts.map((a, i) => <ShellPanelSection key={i} title={a.currency ?? unknownLabel}><ShellPanelRow label={confirmedLabel} value={a.confirmed ?? unknownLabel}/><ShellPanelRow label={estimatedLabel} value={a.estimated ?? unknownLabel}/><ShellPanelRow label={pendingLabel} value={a.pendingCount}/></ShellPanelSection>)}
    </ShellPanelSection>)}{value.nextCursor !== null && onNext && <Button disabled={loading} onClick={() => onNext(value.nextCursor!)}>{nextLabel}</Button>}</ShellPanelSection>;
}
