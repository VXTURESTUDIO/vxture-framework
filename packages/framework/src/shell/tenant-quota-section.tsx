import {
  ShellPanelMeterRow, ShellPanelRow, ShellPanelSection,
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
  type IconName,
} from "@vxture/design-system";
import type { ProductTenantEntitlement, ProductTenantQuota } from "./react.js";

const storageUnits = [
  { unit: "PB", bytes: 1024 ** 5 },
  { unit: "TB", bytes: 1024 ** 4 },
  { unit: "GB", bytes: 1024 ** 3 },
  { unit: "MB", bytes: 1024 ** 2 },
  { unit: "KB", bytes: 1024 },
  { unit: "B", bytes: 1 },
];

export function TenantQuotaSection({ quotas, locale }: {
  readonly quotas: ProductTenantEntitlement["quotas"];
  readonly locale: string;
}) {
  const zh = locale === "zh-CN";
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const percentFormat = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 });

  function formatStorage(bytes: number) {
    const scale = storageUnits.find(unit => bytes >= unit.bytes) ?? storageUnits[storageUnits.length - 1]!;
    const amount = bytes / scale.bytes;
    const format = new Intl.NumberFormat(locale, { maximumFractionDigits: amount >= 100 || scale.unit === "B" ? 0 : 1 });
    return { value: format.format(amount), unit: scale.unit };
  }

  function renderQuota(quota: ProductTenantQuota | null, row: {
    readonly icon: IconName;
    readonly label: string;
    readonly description: string;
  }, format: (amount: number) => { value: string; unit?: string }) {
    if (!quota || !Number.isFinite(quota.limit) || quota.limit < 0 ||
        !Number.isFinite(quota.remaining) || quota.remaining > quota.limit) {
      return <ShellPanelRow {...row} value={zh ? "\u6682\u65e0\u6570\u636e" : "Unavailable"} />;
    }

    const used = quota.limit - quota.remaining;
    if (!Number.isFinite(used)) return <ShellPanelRow {...row} value={zh ? "\u6682\u65e0\u6570\u636e" : "Unavailable"} />;
    const ratio = quota.limit > 0 ? used / quota.limit : null;
    const total = format(quota.limit);
    const consumption = format(used);
    const totalLabel = zh ? "\u603b\u91cf" : "Total";
    const usedLabel = zh ? "\u5df2\u7528" : "Used";
    const usedAmount = [consumption.value, consumption.unit].filter(Boolean).join(" ");
    const percent = ratio === null ? "\u2014" : ratio > 0 && ratio < 0.0001
      ? `<${percentFormat.format(0.0001)}`
      : percentFormat.format(ratio);
    const value = <><span className="text-body-small text-muted-foreground">{totalLabel}</span>{" "}{total.value}</>;
    const usage = `${usedLabel} ${usedAmount} \u00b7 ${percent}`;

    if (ratio === null) {
      return <ShellPanelRow {...row} valueTone="strong"
        value={<TooltipProvider><Tooltip>
          <TooltipTrigger render={<span tabIndex={0} />}>
            {value}{total.unit && <span className="text-label-small text-muted-foreground"> {total.unit}</span>}
          </TooltipTrigger>
          <TooltipContent>{usage}</TooltipContent>
        </Tooltip></TooltipProvider>} />;
    }
    return <ShellPanelMeterRow {...row} value={value} unit={total.unit} percent={Math.min(ratio * 100, 100)}
      valueLabel={usage} detailsMode="tooltip" chevron={false} />;
  }

  return <ShellPanelSection title={zh ? "\u8d44\u6e90" : "Resources"}>
    {renderQuota(quotas.aiCredits, {
      icon: "sparkles", label: "AI Credits",
      description: zh ? "\u5de5\u4f5c\u533a\u5171\u4eab\u989d\u5ea6" : "Shared workspace credits",
    }, amount => ({ value: number.format(amount) }))}
    {renderQuota(quotas.storageBytes, {
      icon: "database", label: zh ? "\u5b58\u50a8\u5bb9\u91cf" : "Storage",
      description: zh ? "\u5de5\u4f5c\u533a\u5171\u4eab\u5b58\u50a8" : "Shared workspace storage",
    }, formatStorage)}
  </ShellPanelSection>;
}
