"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatCount,
  formatShare,
  formatTokens,
  formatUsd,
} from "./usage-format";

/**
 * Ranked magnitude, as a table with an in-row bar.
 *
 * This IS the bar chart for these breakdowns — ranked magnitude with long
 * categorical labels reads better as rows than as a rotated-label bar chart, and
 * it doubles as the table view that keeps the page readable without colour.
 * The bar is one hue (sequential/magnitude), never a per-row colour: rank is not
 * identity, so colouring by position would be the classic mistake.
 */

export type BreakdownRow = {
  key: string;
  label: string;
  sublabel?: string;
  href?: string;
  costMicroUsd: number;
  callCount: number;
  failedCount: number;
  unpricedCount: number;
  synthesisTokens: number;
  agentTokens: number;
  /**
   * Which deployments contributed. A row can span both when the filter is
   * "prod + dev", so this is a list rather than a single value.
   */
  deployments?: string[];
  /**
   * No longer in use (e.g. a model replaced by a cutover). Retired rows fold
   * into a collapsed group under the active ones, so the table leads with what
   * runs today without dropping any spend from view.
   */
  retired?: boolean;
};

type RowFigures = Pick<
  BreakdownRow,
  | "costMicroUsd"
  | "callCount"
  | "failedCount"
  | "unpricedCount"
  | "synthesisTokens"
  | "agentTokens"
>;

function sumRows(rows: readonly BreakdownRow[]): RowFigures {
  const total: RowFigures = {
    costMicroUsd: 0,
    callCount: 0,
    failedCount: 0,
    unpricedCount: 0,
    synthesisTokens: 0,
    agentTokens: 0,
  };
  for (const row of rows) {
    total.costMicroUsd += row.costMicroUsd;
    total.callCount += row.callCount;
    total.failedCount += row.failedCount;
    total.unpricedCount += row.unpricedCount;
    total.synthesisTokens += row.synthesisTokens;
    total.agentTokens += row.agentTokens;
  }
  return total;
}

/** Renders as text, not colour alone — a badge with a word in it. */
function DeploymentCell({ deployments }: { deployments: string[] }) {
  if (deployments.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap justify-end gap-1">
      {deployments.map((deployment) => (
        <Badge
          key={deployment}
          variant={deployment === "prod" ? "secondary" : "outline"}
        >
          {deployment}
        </Badge>
      ))}
    </div>
  );
}

/** Every column after the label, shared by data rows and the retired summary. */
function FigureCells({
  row,
  max,
  totalCostMicroUsd,
  showDeployment,
  deploymentCell,
  muted = false,
}: {
  row: RowFigures;
  max: number;
  totalCostMicroUsd: number;
  showDeployment: boolean;
  deploymentCell: ReactNode;
  muted?: boolean;
}) {
  const tone = muted ? "text-muted-foreground" : "";
  return (
    <>
      <TableCell className={`text-right font-medium tabular-nums ${tone}`}>
        {formatUsd(row.costMicroUsd)}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          {/* 4px rounded data-end, anchored to the baseline. */}
          <div
            className="h-2 rounded-[4px]"
            style={{
              width: `${Math.min(Math.max((row.costMicroUsd / max) * 100, 1.5), 100)}%`,
              background: "var(--series-1)",
              opacity: muted ? 0.5 : undefined,
            }}
          />
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {formatShare(row.costMicroUsd, totalCostMicroUsd)}
          </span>
        </div>
      </TableCell>
      <TableCell className={`text-right tabular-nums ${tone}`}>
        {formatCount(row.callCount)}
        {/* Status never rides on colour alone — label + count. */}
        {row.failedCount > 0 && (
          <span className="ml-1 text-xs text-destructive">
            ({row.failedCount} failed)
          </span>
        )}
        {row.unpricedCount > 0 && (
          <span
            className="ml-1 text-xs text-muted-foreground"
            title="Model has no rate in the price table, so its cost is missing rather than zero."
          >
            ({row.unpricedCount} unpriced)
          </span>
        )}
      </TableCell>
      <TableCell className={`text-right tabular-nums ${tone}`}>
        {formatTokens(row.synthesisTokens)}
      </TableCell>
      <TableCell className={`text-right tabular-nums ${tone}`}>
        {formatTokens(row.agentTokens)}
      </TableCell>
      {showDeployment && (
        <TableCell className="text-right">{deploymentCell}</TableCell>
      )}
    </>
  );
}

export function UsageBreakdownTable({
  title,
  description,
  rows,
  totalCostMicroUsd,
  labelHeader,
  emptyMessage = "Nothing recorded in this range.",
  retiredLabel = "Retired",
}: {
  title: string;
  description?: string;
  rows: BreakdownRow[];
  totalCostMicroUsd: number;
  labelHeader: string;
  emptyMessage?: string;
  /** Heading for the collapsed group of retired rows. */
  retiredLabel?: string;
}) {
  const [showRetired, setShowRetired] = useState(false);
  // One scale for every row, folded or not, so bars stay comparable.
  const max = Math.max(...rows.map((r) => r.costMicroUsd), 1);
  // Only shown where it carries information — the caller supplies deployments.
  const showDeployment = rows.some((row) => row.deployments !== undefined);

  const activeRows = rows.filter((row) => !row.retired);
  const retiredRows = rows.filter((row) => row.retired);
  // A range from before a cutover can hold nothing but retired rows. Folding
  // all of them would leave an empty table, so list them plainly instead.
  const foldRetired = activeRows.length > 0 && retiredRows.length > 0;

  const renderRow = (row: BreakdownRow) => (
    <TableRow key={row.key}>
      <TableCell className="max-w-[280px]">
        <div className="flex items-center gap-1.5">
          <div className="truncate font-medium">
            {row.href ? (
              <Link
                href={row.href}
                className="underline-offset-4 hover:underline"
              >
                {row.label}
              </Link>
            ) : (
              row.label
            )}
          </div>
          {row.retired && (
            <Badge variant="outline" className="shrink-0">
              retired
            </Badge>
          )}
        </div>
        {row.sublabel && (
          <div className="truncate text-xs text-muted-foreground">
            {row.sublabel}
          </div>
        )}
      </TableCell>
      <FigureCells
        row={row}
        max={max}
        totalCostMicroUsd={totalCostMicroUsd}
        showDeployment={showDeployment}
        deploymentCell={<DeploymentCell deployments={row.deployments ?? []} />}
      />
    </TableRow>
  );

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>

      {rows.length === 0 ? (
        <div
          className={cardVariants({
            padding: "none",
            className: "px-3 py-6 text-center text-sm text-muted-foreground",
          })}
        >
          {emptyMessage}
        </div>
      ) : (
        <div
          className={cardVariants({
            padding: "none",
            className: "usage-bars overflow-x-auto",
          })}
        >
          <style>{`
            .usage-bars { --series-1: #2a78d6; }
            @media (prefers-color-scheme: dark) {
              :root:where(:not([data-theme="light"])) .usage-bars { --series-1: #3987e5; }
            }
            :root[data-theme="dark"] .usage-bars { --series-1: #3987e5; }
            .dark .usage-bars { --series-1: #3987e5; }
          `}</style>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{labelHeader}</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="w-[140px]">Share</TableHead>
                <TableHead className="text-right">Calls</TableHead>
                <TableHead className="text-right">
                  Synthesis tokens
                </TableHead>
                <TableHead className="text-right">Agent LLM tokens</TableHead>
                {showDeployment && (
                  <TableHead className="text-right">Deployment</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(foldRetired ? activeRows : rows).map(renderRow)}
              {foldRetired && (
                <TableRow className="bg-muted/30 hover:bg-muted/50">
                  <TableCell className="max-w-[280px]">
                    <button
                      type="button"
                      onClick={() => setShowRetired((open) => !open)}
                      aria-expanded={showRetired}
                      className="flex items-center gap-1.5 text-left font-medium text-muted-foreground hover:text-foreground"
                    >
                      <ChevronRight
                        aria-hidden
                        className={`size-4 shrink-0 transition-transform ${showRetired ? "rotate-90" : ""}`}
                      />
                      {retiredLabel} ({retiredRows.length})
                    </button>
                  </TableCell>
                  {/* Totals for the folded rows, so the visible rows plus this
                      one still add up to the section total. */}
                  <FigureCells
                    row={sumRows(retiredRows)}
                    max={max}
                    totalCostMicroUsd={totalCostMicroUsd}
                    showDeployment={showDeployment}
                    deploymentCell={null}
                    muted
                  />
                </TableRow>
              )}
              {foldRetired && showRetired && retiredRows.map(renderRow)}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
