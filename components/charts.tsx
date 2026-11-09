'use client';

import clsx from 'clsx';
import { useState, type ReactNode } from 'react';

/**
 * Graphiques légers en HTML (aucune bibliothèque) pour le module terrain.
 * Couleurs validées (contraste ≥ 3:1 sur la surface, séparation daltonisme ΔE 21) :
 * une série = orange de marque ; deux séries = orange approfondi + bleu accent.
 */
export const SERIES = { primary: '#f34b02', outcome: '#c8450a', progress: '#0072ad' } as const;

const nf = new Intl.NumberFormat('fr-FR');
export const formatCount = (value: number) => nf.format(value);

/** Maximum d'axe « rond » (1, 2, 5 × 10ⁿ) pour des graduations lisibles. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= value) ?? 10;
  return step * power;
}

export function ChartCard({ title, subtitle, children, className, action }: { title: string; subtitle?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <figure className={clsx('flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(31_26_23/0.04)] sm:p-6', className)}>
      <figcaption className="flex items-start justify-between gap-3">
        <span>
          <span className="block font-semibold">{title}</span>
          {subtitle && <span className="block text-sm text-muted">{subtitle}</span>}
        </span>
        {action}
      </figcaption>
      {children}
    </figure>
  );
}

function DataTable({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-ink">Voir les données</summary>
      <table className="mt-2 w-full text-left">
        <thead><tr className="border-b border-line text-xs text-muted"><th className="py-1 font-medium">{head[0]}</th><th className="py-1 text-right font-medium">{head[1]}</th></tr></thead>
        <tbody>{rows.map(([label, value]) => <tr key={label} className="border-b border-line last:border-0"><td className="py-1">{label}</td><td className="py-1 text-right tabular-nums">{value}</td></tr>)}</tbody>
      </table>
    </details>
  );
}

export type Column = { key: string; label: string; value: number; detail: string };

/** Colonnes dans le temps : une série, valeur de la dernière période et du pic écrites sur la colonne. */
export function ColumnChart({ columns, unit, tableHead, labelEvery = 1, height = 150 }: { columns: Column[]; unit: string; tableHead: [string, string]; labelEvery?: number; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...columns.map((column) => column.value)));
  const peak = columns.reduce((best, column, index) => (column.value > columns[best].value ? index : best), 0);
  const last = columns.length - 1;
  const ticks = [max, max / 2, 0];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="relative w-7 shrink-0 text-right text-[11px] tabular-nums text-muted" style={{ height }} aria-hidden="true">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - tick / max) * 100}%` }}>{formatCount(tick)}</span>)}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="relative" style={{ height }} onPointerLeave={() => setActive(null)}>
            {ticks.map((tick) => <div key={tick} aria-hidden="true" className={clsx('absolute inset-x-0 h-px', tick === 0 ? 'bg-muted/40' : 'bg-line')} style={{ top: `${(1 - tick / max) * 100}%` }} />)}
            <div className="absolute inset-0 flex">
              {columns.map((column, index) => {
                const share = column.value / max;
                const labelled = column.value > 0 && (index === last || index === peak);
                return (
                  <div
                    key={column.key}
                    tabIndex={0}
                    role="img"
                    aria-label={`${column.detail} : ${formatCount(column.value)} ${unit}`}
                    onPointerEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    className="group relative flex h-full flex-1 items-end justify-center rounded-md outline-offset-0 hover:bg-brand-50/60 focus-visible:bg-brand-50/60"
                  >
                    {column.value > 0 && (
                      <div className="relative w-[min(24px,60%)] rounded-t-[4px] transition-colors" style={{ height: `${share * 100}%`, background: active === index ? '#a1370a' : SERIES.primary }}>
                        {labelled && <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-semibold tabular-nums text-ink">{formatCount(column.value)}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {active !== null && (
              <div role="presentation" className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg"
                style={{ left: `clamp(56px, ${((active + 0.5) / columns.length) * 100}%, calc(100% - 56px))`, bottom: `calc(${(columns[active].value / max) * 100}% + 10px)` }}>
                <p className="font-semibold tabular-nums">{formatCount(columns[active].value)} {unit}</p>
                <p className="text-xs text-muted">{columns[active].detail}</p>
              </div>
            )}
          </div>
          <div className="mt-1.5 flex text-[11px] text-muted" aria-hidden="true">
            {columns.map((column, index) => <span key={column.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{(index % labelEvery === (last % labelEvery)) ? column.label : ''}</span>)}
          </div>
        </div>
      </div>
      <DataTable head={tableHead} rows={columns.map((column) => [column.detail, formatCount(column.value)])} />
    </div>
  );
}

export type Bar = { key: string; label: string; value: number; note?: string };

/**
 * Barres horizontales d'une seule série (valeur au bout de la barre). Avec `onSelect`,
 * chaque ligne devient un bouton qui filtre le contenu en dessous.
 */
export function BarList({ bars, max: forcedMax, onSelect, selected, label, labelWidth = 'sm:w-32' }: { bars: Bar[]; max?: number; onSelect?: (key: string) => void; selected?: string | null; label: string; labelWidth?: string }) {
  const max = forcedMax ?? Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <ul className="flex flex-col gap-1" aria-label={label}>
      {bars.map((bar) => {
        const share = Math.min(1, bar.value / max);
        const dimmed = selected != null && selected !== bar.key;
        const body = (
          <>
            <span className={clsx('text-sm sm:shrink-0 sm:truncate', labelWidth)}>{bar.label}</span>
            <span className="relative mr-16 flex h-6 flex-none items-center sm:flex-1">
              <span className="absolute inset-y-[5px] left-0 rounded-r-[4px] transition-[width,background-color]" style={{ width: `${share * 100}%`, background: SERIES.primary, opacity: dimmed ? 0.3 : 1 }} />
              <span className="absolute whitespace-nowrap text-sm font-semibold tabular-nums" style={{ left: `calc(${share * 100}% + 8px)` }}>
                {formatCount(bar.value)}{bar.note && <span className="ml-1.5 font-normal text-muted">{bar.note}</span>}
              </span>
            </span>
          </>
        );
        const row = 'flex w-full flex-col gap-0.5 rounded-lg px-2 py-1 text-left sm:flex-row sm:items-center sm:gap-3';
        return (
          <li key={bar.key}>
            {onSelect
              ? <button type="button" onClick={() => onSelect(bar.key)} aria-pressed={selected === bar.key} className={clsx(row, 'min-h-11 hover:bg-brand-50', selected === bar.key && 'bg-brand-50 font-medium')}>{body}</button>
              : <div className={row}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export type StackRow = { key: string; label: string; values: number[] };

/** Barres empilées horizontales (2 séries max ici), légende toujours visible, total au bout. */
export function StackedBars({ rows, series, label }: { rows: StackRow[]; series: { name: string; color: string }[]; label: string }) {
  const [active, setActive] = useState<{ row: string; index: number } | null>(null);
  const max = Math.max(1, ...rows.map((row) => row.values.reduce((sum, value) => sum + value, 0)));
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Légende">
        {series.map((item) => <li key={item.name} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: item.color }} />{item.name}</li>)}
      </ul>
      <ul className="flex flex-col gap-1" aria-label={label}>
        {rows.map((row) => {
          const total = row.values.reduce((sum, value) => sum + value, 0);
          const lastFilled = row.values.reduce((found, value, index) => (value > 0 ? index : found), -1);
          return (
            <li key={row.key} className="flex flex-col gap-0.5 px-2 py-1 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-sm sm:w-32 sm:shrink-0 sm:truncate" title={row.label}>{row.label}</span>
              <span className="relative mr-10 flex h-6 flex-none items-center sm:flex-1" onPointerLeave={() => setActive(null)}>
                <span className="flex h-3.5 gap-[2px]" style={{ width: `${(total / max) * 100}%` }}>
                  {row.values.map((value, index) => value > 0 && (
                    <span
                      key={series[index].name}
                      tabIndex={0}
                      role="img"
                      aria-label={`${row.label} · ${series[index].name} : ${formatCount(value)}`}
                      onPointerEnter={() => setActive({ row: row.key, index })}
                      onFocus={() => setActive({ row: row.key, index })}
                      onBlur={() => setActive(null)}
                      className={clsx('relative h-full transition-opacity', index === lastFilled && 'rounded-r-[4px]', active && active.row === row.key && active.index !== index && 'opacity-50')}
                      style={{ flexGrow: value, flexBasis: 0, background: series[index].color }}
                    >
                      {active?.row === row.key && active.index === index && (
                        <span role="presentation" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-1.5 text-sm shadow-lg">
                          <b className="tabular-nums">{formatCount(value)}</b> <span className="text-muted">{series[index].name.toLowerCase()}</span>
                        </span>
                      )}
                    </span>
                  ))}
                </span>
                <span className="ml-2 text-sm font-semibold tabular-nums">{formatCount(total)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-brand-100" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className="h-full rounded-full transition-[width]" style={{ width: `${share * 100}%`, background: SERIES.primary }} />
    </div>
  );
}

export function StatTile({ label, value, hint, icon, children }: { label: string; value: string; hint?: string; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)] sm:p-5">
      <dt className="flex items-start justify-between gap-2 text-sm text-muted">
        <span>{label}</span>
        {icon && <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">{icon}</span>}
      </dt>
      <dd className="flex flex-col gap-2">
        <span className="text-2xl font-semibold tracking-tight sm:text-[1.65rem]">{value}</span>
        {children}
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </dd>
    </div>
  );
}
