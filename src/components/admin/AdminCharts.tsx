'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Download,
  Layers,
  Minus,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { INITIAL_BRANDS } from '@/data/seed';
import { getBrandOrFallback } from '@/lib/brands';
import type { Brand } from '@/lib/types';
import type {
  CustomerSegmentStat,
  MonthlyRevenuePoint,
  OrderStatusStat,
  PaymentStat,
  TopProductStat,
} from '@/lib/admin-helpers';
import { formatFcfa } from '@/lib/pricing';
import type { AdminModuleId, BrandId } from '@/lib/types';

interface ChartPoint {
  x: number;
  y: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatAxisFcfa(val: number): string {
  if (val <= 0) return '0';
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)} M`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)} k`;
  }
  return String(Math.round(val));
}

function buildSmoothCurvePath(pts: ChartPoint[], minY: number, maxY: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clamp(p1.y + (p2.y - p0.y) * tension, minY, maxY);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clamp(p2.y - (p3.y - p1.y) * tension, minY, maxY);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildAreaPath(
  pts: ChartPoint[],
  baselineY: number,
  minY: number,
  maxY: number
): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const x0 = Math.max(0, pts[0].x - 10);
    const x1 = pts[0].x + 10;
    return `M ${x0.toFixed(1)} ${baselineY.toFixed(1)} L ${x0.toFixed(1)} ${pts[0].y.toFixed(1)} L ${x1.toFixed(1)} ${pts[0].y.toFixed(1)} L ${x1.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  }
  const curve = buildSmoothCurvePath(pts, minY, maxY);
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${curve} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

/* ============================================================================
 * 1. KPI MINI SPARKLINE
 * ========================================================================== */
export function MiniSparkline({
  values,
  color,
  idSuffix,
  height = 36,
}: {
  values: number[];
  color: string;
  idSuffix: string;
  height?: number;
}) {
  const safeValues = values.length === 0 ? [0, 0] : values.length === 1 ? [values[0], values[0]] : values;
  const w = 132;
  const h = height;
  const padX = 4;
  const padY = 5;
  const minVal = Math.min(...safeValues);
  const maxVal = Math.max(...safeValues);
  const span = maxVal - minVal;

  const pts: ChartPoint[] = safeValues.map((v, idx) => {
    const x =
      safeValues.length === 1
        ? w / 2
        : padX + (idx / (safeValues.length - 1)) * (w - padX * 2);
    const norm = span === 0 ? 0.5 : (v - minVal) / span;
    const y = h - padY - norm * (h - padY * 2);
    return { x, y };
  });

  const linePath = buildSmoothCurvePath(pts, padY, h - padY);
  const areaPath = buildAreaPath(pts, h - 1, padY, h - padY);
  const lastPt = pts[pts.length - 1];
  const gradId = `rak-spark-${idSuffix.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      className="bo-sparkline"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {lastPt && (
        <>
          <circle cx={lastPt.x} cy={lastPt.y} r="4.5" fill={color} fillOpacity="0.22" />
          <circle cx={lastPt.x} cy={lastPt.y} r="2.5" fill={color} stroke="#fff" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}

/* ============================================================================
 * 2. REVENUE ANALYTICS CHART (Area / Stacked Bars / 3-Brand Lines + Tooltip)
 * ========================================================================== */
type RevenueChartMode = 'area' | 'stacked' | 'brands';

function pointBrandValue(pt: MonthlyRevenuePoint, b: BrandId): number {
  if (pt.byBrand && typeof pt.byBrand[b] === 'number') return pt.byBrand[b];
  if (b === 'essence') return pt.essence ?? 0;
  if (b === 'hair') return pt.hair ?? 0;
  if (b === 'sandale') return pt.sandale ?? 0;
  if (b === 'epices') return pt.epices ?? 0;
  return 0;
}

export function RevenueAnalyticsChart({
  series,
  brandScope,
  growthPct,
  onExportCsv,
  brands = INITIAL_BRANDS,
}: {
  series: MonthlyRevenuePoint[];
  brandScope: BrandId | 'all';
  growthPct: number;
  onExportCsv?: () => void;
  brands?: Brand[];
}) {
  const brandIds = useMemo(() => brands.map((b) => b.id), [brands]);
  const [mode, setMode] = useState<RevenueChartMode>('area');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [disabledBrands, setDisabledBrands] = useState<Record<string, boolean>>({});

  const visibleBrands: BrandId[] = useMemo(() => {
    if (brandScope !== 'all') return [brandScope];
    const selected = brandIds.filter((b) => !disabledBrands[b]);
    return selected.length > 0 ? selected : brandIds;
  }, [disabledBrands, brandScope, brandIds]);

  function toggleBrand(brand: BrandId) {
    if (brandScope !== 'all') return;
    setDisabledBrands((prev) => {
      const enabledCount = brandIds.filter((b) => !prev[b]).length;
      if (!prev[brand] && enabledCount <= 1) return prev;
      return { ...prev, [brand]: !prev[brand] };
    });
  }

  const enrichedSeries = useMemo(() => {
    return series.map((pt) => {
      const filteredTotal = visibleBrands.reduce((s, b) => s + pointBrandValue(pt, b), 0);
      return {
        ...pt,
        filteredTotal,
      };
    });
  }, [series, visibleBrands]);

  const periodTotal = enrichedSeries.reduce((s, pt) => s + pt.filteredTotal, 0);
  const periodOrders = enrichedSeries.reduce((s, pt) => s + pt.orders, 0);
  const peakMonth = enrichedSeries.reduce(
    (best, pt) => (pt.filteredTotal > best.filteredTotal ? pt : best),
    enrichedSeries[0] ?? { label: '—', filteredTotal: 0 }
  );

  // SVG Geometry
  const vbW = 680;
  const vbH = 268;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 38;
  const plotW = vbW - padLeft - padRight;
  const plotH = vbH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const maxYValue = useMemo(() => {
    if (enrichedSeries.length === 0) return 100_000;
    if (mode === 'brands') {
      const maxBrand = Math.max(
        1,
        ...enrichedSeries.flatMap((pt) => visibleBrands.map((b) => pointBrandValue(pt, b)))
      );
      return maxBrand * 1.18;
    }
    const maxTot = Math.max(1, ...enrichedSeries.map((pt) => pt.filteredTotal));
    return maxTot * 1.15;
  }, [enrichedSeries, mode, visibleBrands]);

  const maxAov = Math.max(1, ...enrichedSeries.map((pt) => pt.aov));

  const xAt = (idx: number): number => {
    if (enrichedSeries.length <= 1) return padLeft + plotW / 2;
    if (mode === 'stacked') {
      const slotW = plotW / enrichedSeries.length;
      return padLeft + slotW * idx + slotW / 2;
    }
    return padLeft + (idx / (enrichedSeries.length - 1)) * plotW;
  };

  const yAt = (val: number): number => {
    const ratio = clamp(val / maxYValue, 0, 1);
    return baselineY - ratio * plotH;
  };

  const totalPoints: ChartPoint[] = enrichedSeries.map((pt, idx) => ({
    x: xAt(idx),
    y: yAt(pt.filteredTotal),
  }));

  const aovPoints: ChartPoint[] = enrichedSeries.map((pt, idx) => ({
    x: xAt(idx),
    y: baselineY - clamp(pt.aov / (maxAov * 1.25), 0, 1) * plotH * 0.85,
  }));

  const activePoint = hoverIdx !== null ? enrichedSeries[hoverIdx] : null;
  const activeX = hoverIdx !== null ? xAt(hoverIdx) : 0;
  const tooltipAlign =
    hoverIdx === null || enrichedSeries.length <= 1
      ? 'center'
      : hoverIdx === 0
        ? 'left'
        : hoverIdx === enrichedSeries.length - 1
          ? 'right'
          : 'center';

  const barWidth =
    enrichedSeries.length > 0
      ? clamp((plotW / enrichedSeries.length) * 0.46, 26, 58)
      : 42;

  return (
    <section className="bo-card bo-chart-card">
      <div className="bo-chart-header">
        <div>
          <div className="eyebrow">Performance financière</div>
          <h3>Évolution du chiffre d&apos;affaires</h3>
        </div>

        <div className="bo-chart-actions">
          <div className="bo-chart-segmented" role="tablist" aria-label="Mode d'affichage du graphique">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'area'}
              className={`bo-chart-seg-btn${mode === 'area' ? ' active' : ''}`}
              onClick={() => setMode('area')}
            >
              <TrendingUp size={13} />
              <span>Courbe</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'stacked'}
              className={`bo-chart-seg-btn${mode === 'stacked' ? ' active' : ''}`}
              onClick={() => setMode('stacked')}
            >
              <BarChart3 size={13} />
              <span>Empilé</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'brands'}
              className={`bo-chart-seg-btn${mode === 'brands' ? ' active' : ''}`}
              onClick={() => setMode('brands')}
            >
              <Layers size={13} />
              <span>Univers</span>
            </button>
          </div>
          {onExportCsv && (
            <button type="button" className="bo-btn bo-btn-sm" onClick={onExportCsv}>
              <Download size={14} /> CSV
            </button>
          )}
        </div>
      </div>

      {/* Executive Summary Strip */}
      <div className="bo-chart-metrics-strip">
        <div className="bo-metric-chip">
          <span>Cumul période</span>
          <b>{formatFcfa(periodTotal)}</b>
        </div>
        <div className="bo-metric-chip">
          <span>Variation mensuelle</span>
          <div className="bo-metric-inline">
            <span
              className={`bo-trend-pill ${
                growthPct > 0 ? 'up' : growthPct < 0 ? 'down' : 'flat'
              }`}
            >
              {growthPct > 0 ? (
                <ArrowUpRight size={12} />
              ) : growthPct < 0 ? (
                <ArrowDownRight size={12} />
              ) : (
                <Minus size={12} />
              )}
              {growthPct > 0 ? `+${growthPct}` : growthPct} %
            </span>
          </div>
        </div>
        <div className="bo-metric-chip">
          <span>Pic mensuel</span>
          <b>
            {peakMonth.label} · {formatAxisFcfa(peakMonth.filteredTotal)}
          </b>
        </div>
        <div className="bo-metric-chip">
          <span>Commandes tracées</span>
          <b>{periodOrders}</b>
        </div>
      </div>

      {enrichedSeries.length === 0 ? (
        <p className="muted" style={{ padding: '24px 0' }}>
          Aucune commande active sur la période sélectionnée.
        </p>
      ) : (
        <>
          <div
            className="bo-chart-stage"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <svg
              viewBox={`0 0 ${vbW} ${vbH}`}
              className="bo-chart-svg"
              role="img"
              aria-label="Graphique interactif de l'évolution du chiffre d'affaires"
            >
              <defs>
                <linearGradient id="rak-chart-gold-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B08D57" stopOpacity="0.36" />
                  <stop offset="70%" stopColor="#C8A972" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#B08D57" stopOpacity="0.01" />
                </linearGradient>
                {brands.map((brand) => (
                  <linearGradient
                    key={brand.id}
                    id={`rak-chart-${brand.id}-area`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={brand.color} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={brand.color} stopOpacity="0.01" />
                  </linearGradient>
                ))}
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = baselineY - ratio * plotH;
                const tickVal = Math.round(maxYValue * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      x2={vbW - padRight}
                      y1={y}
                      y2={y}
                      stroke={ratio === 0 ? '#D8CCC0' : '#EFE7DD'}
                      strokeDasharray={ratio === 0 ? undefined : '4 4'}
                      strokeWidth={ratio === 0 ? 1.2 : 1}
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10.5"
                      fontWeight="500"
                      fill="#7A6F66"
                    >
                      {formatAxisFcfa(tickVal)}
                    </text>
                  </g>
                );
              })}

              {/* Hover Crosshair */}
              {hoverIdx !== null && (
                <line
                  x1={activeX}
                  x2={activeX}
                  y1={padTop}
                  y2={baselineY}
                  stroke="#B08D57"
                  strokeWidth="1.25"
                  strokeDasharray="3 3"
                />
              )}

              {/* VIEW 1: AREA + AOV TREND */}
              {mode === 'area' && (
                <g>
                  <path
                    d={buildAreaPath(totalPoints, baselineY, padTop, baselineY)}
                    fill="url(#rak-chart-gold-area)"
                  />
                  {/* Secondary dashed curve for AOV */}
                  <path
                    d={buildSmoothCurvePath(aovPoints, padTop, baselineY)}
                    fill="none"
                    stroke="#7A6F66"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    strokeOpacity="0.55"
                  />
                  {/* Main revenue curve */}
                  <path
                    d={buildSmoothCurvePath(totalPoints, padTop, baselineY)}
                    fill="none"
                    stroke="#1B1613"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {totalPoints.map((pt, idx) => {
                    const isHover = hoverIdx === idx;
                    return (
                      <g key={enrichedSeries[idx].monthKey}>
                        {isHover && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="10"
                            fill="#B08D57"
                            fillOpacity="0.22"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHover ? 5.5 : 4}
                          fill={isHover ? '#B08D57' : '#1B1613'}
                          stroke="#FAF6F1"
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y={Math.max(14, pt.y - 11)}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill={isHover ? '#1B1613' : '#5E534B'}
                        >
                          {formatAxisFcfa(enrichedSeries[idx].filteredTotal)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* VIEW 2: STACKED BARS BY BRAND */}
              {mode === 'stacked' && (
                <g>
                  {enrichedSeries.map((pt, idx) => {
                    const cx = xAt(idx);
                    const x = cx - barWidth / 2;
                    const isHover = hoverIdx === idx;
                    const isDimmed = hoverIdx !== null && !isHover;
                    let currentTop = baselineY;
                    const orderedForStack = [...visibleBrands].reverse();
                    return (
                      <g
                        key={pt.monthKey}
                        opacity={isDimmed ? 0.55 : 1}
                        style={{ transition: 'opacity 0.18s ease' }}
                      >
                        {orderedForStack.map((b, layerIdx) => {
                          const val = pointBrandValue(pt, b);
                          const h = Math.max(0, (val / maxYValue) * plotH);
                          if (h <= 0.5) return null;
                          const y = currentTop - h;
                          currentTop = y;
                          const isTopLayer = layerIdx === orderedForStack.length - 1;
                          return (
                            <rect
                              key={b}
                              x={x}
                              y={y}
                              width={barWidth}
                              height={Math.max(2, h - 1.5)}
                              rx={isTopLayer ? 5 : 2}
                              fill={getBrandOrFallback(b, brands).color}
                            />
                          );
                        })}
                        <text
                          x={cx}
                          y={Math.max(14, currentTop - 8)}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="#1B1613"
                        >
                          {formatAxisFcfa(pt.filteredTotal)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* VIEW 3: MULTI-BRAND COMPARISON LINES */}
              {mode === 'brands' && (
                <g>
                  {visibleBrands.map((b) => {
                    const bPts: ChartPoint[] = enrichedSeries.map((pt, idx) => ({
                      x: xAt(idx),
                      y: yAt(pointBrandValue(pt, b)),
                    }));
                    const color = getBrandOrFallback(b, brands).color;
                    return (
                      <g key={b}>
                        <path
                          d={buildAreaPath(bPts, baselineY, padTop, baselineY)}
                          fill={`url(#rak-chart-${b}-area)`}
                        />
                        <path
                          d={buildSmoothCurvePath(bPts, padTop, baselineY)}
                          fill="none"
                          stroke={color}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        {bPts.map((pt, idx) => {
                          const isHover = hoverIdx === idx;
                          return (
                            <circle
                              key={`${b}-${enrichedSeries[idx].monthKey}`}
                              cx={pt.x}
                              cy={pt.y}
                              r={isHover ? 5 : 3.5}
                              fill={color}
                              stroke="#fff"
                              strokeWidth="1.5"
                            />
                          );
                        })}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* X Axis Month Labels */}
              {enrichedSeries.map((pt, idx) => {
                const cx = xAt(idx);
                const isHover = hoverIdx === idx;
                return (
                  <text
                    key={`x-${pt.monthKey}`}
                    x={cx}
                    y={vbH - 12}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isHover ? '700' : '500'}
                    fill={isHover ? '#1B1613' : '#7A6F66'}
                  >
                    {pt.label}
                  </text>
                );
              })}

              {/* Interactive Hit Targets */}
              {enrichedSeries.map((pt, idx) => {
                const cx = xAt(idx);
                const sliceW =
                  enrichedSeries.length <= 1 ? plotW : plotW / enrichedSeries.length;
                const hitX =
                  idx === 0
                    ? padLeft
                    : Math.max(padLeft, cx - sliceW / 2);
                const hitRight =
                  idx === enrichedSeries.length - 1
                    ? vbW - padRight
                    : Math.min(vbW - padRight, cx + sliceW / 2);
                return (
                  <rect
                    key={`hit-${pt.monthKey}`}
                    x={hitX}
                    y={padTop}
                    width={Math.max(24, hitRight - hitX)}
                    height={plotH + padBottom}
                    fill="transparent"
                    tabIndex={0}
                    role="button"
                    aria-label={`${pt.label} : ${formatFcfa(pt.filteredTotal)}, ${pt.orders} commande(s)`}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onFocus={() => setHoverIdx(idx)}
                    onClick={() => setHoverIdx((cur) => (cur === idx ? null : idx))}
                    style={{ cursor: 'pointer', outline: 'none' }}
                  />
                );
              })}
            </svg>

            {/* Floating Glassmorphic Tooltip */}
            {activePoint && hoverIdx !== null && (
              <div
                className={`bo-chart-tooltip align-${tooltipAlign}`}
                style={{
                  left: `${clamp((activeX / vbW) * 100, 14, 86)}%`,
                }}
              >
                <div className="bo-tooltip-head">
                  <b>{activePoint.label}</b>
                  <span>{activePoint.orders} cmd · Panier moy. {formatFcfa(activePoint.aov)}</span>
                </div>
                <div className="bo-tooltip-total">
                  {formatFcfa(activePoint.filteredTotal)}
                </div>
                <div className="bo-tooltip-brands">
                  {visibleBrands.map((b) => {
                    const val = pointBrandValue(activePoint, b);
                    const bInfo = getBrandOrFallback(b, brands);
                    const share =
                      activePoint.filteredTotal > 0
                        ? Math.round((val / activePoint.filteredTotal) * 100)
                        : 0;
                    return (
                      <div key={b} className="bo-tooltip-row">
                        <span className="bo-tooltip-brand">
                          <i style={{ background: bInfo.color }} />
                          {bInfo.name}
                        </span>
                        <span>
                          {formatFcfa(val)} <small>({share} %)</small>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Legend */}
          <div className="bo-chart-legend">
            <div className="bo-chart-legend-group">
              {(brandScope === 'all' ? brandIds : [brandScope]).map((b) => {
                const isOn = visibleBrands.includes(b);
                const bInfo = getBrandOrFallback(b, brands);
                return (
                  <button
                    key={b}
                    type="button"
                    disabled={brandScope !== 'all'}
                    className={`bo-chart-legend-btn${isOn ? ' active' : ''}`}
                    onClick={() => toggleBrand(b)}
                  >
                    <i style={{ background: bInfo.color }} />
                    <span>{bInfo.name}</span>
                  </button>
                );
              })}
            </div>
            {mode === 'area' && (
              <div className="bo-chart-legend-note">
                <span className="bo-legend-line solid" /> CA mensuel
                <span className="bo-legend-line dashed" /> Panier moyen
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* ============================================================================
 * 3. BRAND REVENUE DONUT CHART (Interactive Accounting Breakdown)
 * ========================================================================== */
export function BrandRevenueDonutChart({
  brandNet,
  brandGross,
  brandDiscount,
  totalBrandNet,
  brandScope,
  onExportCsv,
  brands = INITIAL_BRANDS,
}: {
  brandNet: Record<BrandId, number>;
  brandGross: Record<BrandId, number>;
  brandDiscount: Record<BrandId, number>;
  totalBrandNet: number;
  brandScope: BrandId | 'all';
  onExportCsv: () => void;
  brands?: Brand[];
}) {
  const [hoveredBrand, setHoveredBrand] = useState<BrandId | null>(null);
  const visibleBrands = brandScope === 'all' ? brands.map((b) => b.id) : [brandScope];
  const radius = 82;
  const circumference = 2 * Math.PI * radius;
  const effectiveTotal = visibleBrands.reduce((s, b) => s + (brandNet[b] ?? 0), 0);

  const segments = useMemo(() => {
    const nonZeroCount = visibleBrands.filter((b) => (brandNet[b] ?? 0) > 0).length;
    const gap = nonZeroCount > 1 ? 4 : 0;
    let offset = 0;
    return visibleBrands.map((b) => {
      const bInfo = getBrandOrFallback(b, brands);
      const value = brandNet[b] ?? 0;
      const pct = effectiveTotal > 0 ? (value / effectiveTotal) * 100 : 0;
      const rawLength = (pct / 100) * circumference;
      const dashLength = Math.max(0, rawLength - gap);
      const seg = {
        brand: b,
        name: bInfo.name,
        color: bInfo.color,
        net: value,
        gross: brandGross[b] ?? 0,
        discount: brandDiscount[b] ?? 0,
        pct: Math.round(pct),
        dashArray: `${dashLength.toFixed(2)} ${(circumference - dashLength).toFixed(2)}`,
        dashOffset: -offset,
      };
      offset += rawLength;
      return seg;
    });
  }, [brandDiscount, brandGross, brandNet, brands, circumference, effectiveTotal, visibleBrands]);

  const focusedSeg = hoveredBrand ? segments.find((s) => s.brand === hoveredBrand) ?? null : null;

  return (
    <section className="bo-card bo-chart-card">
      <div className="bo-chart-header">
        <div>
          <div className="eyebrow">Ventilation comptable</div>
          <h3>Répartition par univers</h3>
        </div>
        <button type="button" className="bo-btn bo-btn-sm" onClick={onExportCsv}>
          <Download size={14} /> Export
        </button>
      </div>

      <div className="bo-donut-layout">
        <div className="bo-donut-svg-wrap" onMouseLeave={() => setHoveredBrand(null)}>
          <svg
            viewBox="0 0 220 220"
            className="bo-donut-svg"
            role="img"
            aria-label="Diagramme en anneau de la ventilation du chiffre d'affaires par marque"
          >
            {/* Track */}
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#F3ECE3"
              strokeWidth="22"
            />
            <g transform="rotate(-90 110 110)">
              {segments.map((seg) => {
                if (seg.net <= 0) return null;
                const isActive = hoveredBrand === seg.brand;
                const isMuted = hoveredBrand !== null && !isActive;
                return (
                  <circle
                    key={seg.brand}
                    cx="110"
                    cy="110"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? 28 : 22}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    opacity={isMuted ? 0.35 : 1}
                    style={{
                      cursor: 'pointer',
                      transition: 'stroke-width 0.2s ease, opacity 0.2s ease',
                    }}
                    onMouseEnter={() => setHoveredBrand(seg.brand)}
                    onClick={() =>
                      setHoveredBrand((cur) => (cur === seg.brand ? null : seg.brand))
                    }
                  />
                );
              })}
            </g>
          </svg>

          <div className="bo-donut-center">
            {focusedSeg ? (
              <>
                <span className="eyebrow" style={{ color: focusedSeg.color }}>
                  {focusedSeg.name}
                </span>
                <b>{formatAxisFcfa(focusedSeg.net)}</b>
                <small>{focusedSeg.pct} % du net</small>
              </>
            ) : (
              <>
                <span className="eyebrow">CA Net ventilé</span>
                <b>{formatAxisFcfa(totalBrandNet)}</b>
                <small>
                  {visibleBrands.length === 1
                    ? getBrandOrFallback(visibleBrands[0], brands).name
                    : `${visibleBrands.length} univers`}
                </small>
              </>
            )}
          </div>
        </div>

        <div className="bo-donut-list">
          {segments.map((seg) => {
            const isActive = hoveredBrand === seg.brand;
            return (
              <button
                key={seg.brand}
                type="button"
                className={`bo-donut-row${isActive ? ' is-active' : ''}`}
                onMouseEnter={() => setHoveredBrand(seg.brand)}
                onMouseLeave={() => setHoveredBrand(null)}
                onClick={() =>
                  setHoveredBrand((cur) => (cur === seg.brand ? null : seg.brand))
                }
              >
                <div className="bo-donut-row-top">
                  <span className="bo-donut-brand-name">
                    <i style={{ background: seg.color }} />
                    <b>{seg.name}</b>
                  </span>
                  <span className="bo-donut-pct">{seg.pct} %</span>
                </div>
                <div className="bo-donut-row-bar">
                  <span style={{ width: `${seg.pct}%`, background: seg.color }} />
                </div>
                <div className="bo-donut-row-meta">
                  <b>{formatFcfa(seg.net)}</b>
                  <small>
                    Brut {formatAxisFcfa(seg.gross)} · Remises −{formatAxisFcfa(seg.discount)}
                  </small>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
 * 4. EXECUTIVE RADIAL GAUGES (Dark Luxury Panel - PRD Targets)
 * ========================================================================== */
interface GaugeItem {
  id: string;
  label: string;
  displayValue: string;
  progressPct: number;
  targetText: string;
  healthy: boolean;
  color: string;
  module: AdminModuleId;
}

export function ExecutiveRadialGauges({
  multiBrandRate,
  multiBrandOrders,
  totalOrders,
  sandaleSizeReturnRate,
  savResolutionRate,
  openSavCount,
  twoFactorRate,
  activeStaffCount,
  onNavigate,
}: {
  multiBrandRate: number;
  multiBrandOrders: number;
  totalOrders: number;
  sandaleSizeReturnRate: number;
  savResolutionRate: number;
  openSavCount: number;
  twoFactorRate: number;
  activeStaffCount: number;
  onNavigate: (mod: AdminModuleId) => void;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;

  const gauges: GaugeItem[] = [
    {
      id: 'multi-brand',
      label: 'Panier multi-marques',
      displayValue: `${multiBrandRate} %`,
      progressPct: clamp(multiBrandRate, 0, 100),
      targetText: `Cible ≥ 20 % (${multiBrandOrders}/${totalOrders})`,
      healthy: multiBrandRate >= 20,
      color: '#D9BC84',
      module: 'orders',
    },
    {
      id: 'sandale-fit',
      label: 'Maîtrise pointure Sandale',
      displayValue: `${sandaleSizeReturnRate} %`,
      progressPct: clamp(Math.round(100 - (sandaleSizeReturnRate / 12) * 100), 12, 100),
      targetText: 'Garde-fou retours < 8 %',
      healthy: sandaleSizeReturnRate < 8,
      color: '#52B79A',
      module: 'sav',
    },
    {
      id: 'sav-sla',
      label: 'Taux de résolution SAV',
      displayValue: `${savResolutionRate} %`,
      progressPct: clamp(savResolutionRate, 0, 100),
      targetText: `${openSavCount} ticket(s) ouvert(s)`,
      healthy: savResolutionRate >= 65,
      color: '#C77DA0',
      module: 'sav',
    },
    {
      id: 'team-2fa',
      label: 'Protection 2FA équipe',
      displayValue: `${twoFactorRate} %`,
      progressPct: clamp(twoFactorRate, 0, 100),
      targetText: `${activeStaffCount} compte(s) actif(s)`,
      healthy: twoFactorRate >= 85,
      color: '#E2A76F',
      module: 'team',
    },
  ];

  return (
    <section className="bo-dark-panel" aria-label="Objectifs stratégiques Rak Group">
      <div className="bo-dark-panel-head">
        <div>
          <div className="eyebrow" style={{ color: '#D9BC84' }}>
            Gouvernance Maison
          </div>
          <h3>Indice de performance Maison Rak Group</h3>
        </div>
        <span className="bo-dark-pill">
          <ShieldCheck size={14} /> Pilotage temps réel
        </span>
      </div>

      <div className="bo-radial-grid">
        {gauges.map((g) => {
          const offset = c - (g.progressPct / 100) * c;
          return (
            <button
              key={g.id}
              type="button"
              className="bo-radial-card"
              onClick={() => onNavigate(g.module)}
            >
              <div className="bo-radial-ring">
                <svg viewBox="0 0 108 108" aria-hidden="true">
                  <circle
                    cx="54"
                    cy="54"
                    r={r}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="54"
                    cy="54"
                    r={r}
                    fill="none"
                    stroke={g.color}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={offset}
                    transform="rotate(-90 54 54)"
                    style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                </svg>
                <div className="bo-radial-center">
                  <b>{g.displayValue}</b>
                </div>
              </div>

              <div className="bo-radial-info">
                <div className="bo-radial-title">{g.label}</div>
                <div className="bo-radial-target">{g.targetText}</div>
                <span className={`bo-radial-status ${g.healthy ? 'good' : 'warn'}`}>
                  {g.healthy ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                  {g.healthy ? 'Objectif tenu' : 'À surveiller'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ============================================================================
 * 5. ORDER PIPELINE FUNNEL CHART
 * ========================================================================== */
export function OrderPipelineChart({
  statusMix,
  onNavigateOrders,
}: {
  statusMix: OrderStatusStat[];
  onNavigateOrders: () => void;
}) {
  const totalOrders = statusMix.reduce((s, st) => s + st.count, 0);

  return (
    <section className="bo-card">
      <div className="bo-card-head">
        <div>
          <div className="eyebrow">Flux logistique</div>
          <h3>Pipeline des commandes par statut</h3>
        </div>
        <button type="button" className="bo-btn bo-btn-sm" onClick={onNavigateOrders}>
          Gérer ({totalOrders})
        </button>
      </div>

      {/* Segmented Pipeline Bar */}
      <div className="bo-pipeline-bar" role="img" aria-label="Répartition visuelle des statuts de commande">
        {statusMix.map((st) =>
          st.count > 0 ? (
            <div
              key={st.status}
              style={{
                width: `${totalOrders > 0 ? (st.count / totalOrders) * 100 : 0}%`,
                background: st.color,
              }}
              title={`${st.label} : ${st.count} (${st.pct} %)`}
            />
          ) : null
        )}
      </div>

      <div className="bo-pipeline-list">
        {statusMix.map((st) => (
          <div key={st.status} className="bo-pipeline-row">
            <div className="bo-pipeline-row-head">
              <span className="bo-pipeline-label">
                <i style={{ background: st.color }} />
                <b>{st.label}</b>
                <small className="muted">({st.count})</small>
              </span>
              <span className="bo-pipeline-val">
                <small className="muted">{st.pct} %</small>
                <b>{formatFcfa(st.revenue)}</b>
              </span>
            </div>
            <div className="bo-rank-track">
              <div
                className="bo-rank-fill"
                style={{
                  width: `${st.pct}%`,
                  background: st.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============================================================================
 * 6. TOP PRODUCTS RANKED BAR CHART
 * ========================================================================== */
export function TopProductsChart({
  topProducts,
  brands = INITIAL_BRANDS,
}: {
  topProducts: TopProductStat[];
  brands?: Brand[];
}) {
  const maxRev = Math.max(1, ...topProducts.map((tp) => tp.revenue));

  return (
    <section className="bo-card">
      <div className="bo-card-head">
        <div>
          <div className="eyebrow">Classement catalogue</div>
          <h3>Top ventes &amp; contribution CA</h3>
        </div>
      </div>

      {topProducts.length === 0 ? (
        <p className="muted">Aucune vente enregistrée.</p>
      ) : (
        <div className="bo-rank-list">
          {topProducts.map((tp) => {
            const ratioPct = Math.round((tp.revenue / maxRev) * 100);
            const brand = getBrandOrFallback(tp.brand, brands);
            return (
              <div key={tp.id} className="bo-rank-row">
                <div className="bo-rank-row-top">
                  <div className="bo-rank-identity">
                    <span
                      className="bo-rank-dot"
                      style={{ background: brand.color }}
                      aria-hidden="true"
                    />
                    <div>
                      <b>{tp.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        <span style={{ color: brand.color, fontWeight: 600 }}>
                          {brand.name}
                        </span>{' '}
                        · {tp.units} unité{tp.units > 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                  <b className="bo-rank-amount">{formatFcfa(tp.revenue)}</b>
                </div>
                <div className="bo-rank-track">
                  <div
                    className="bo-rank-fill"
                    style={{
                      width: `${ratioPct}%`,
                      background: `linear-gradient(90deg, ${brand.color} 0%, ${brand.color}CC 100%)`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ============================================================================
 * 7. PAYMENT MIX & CRM SEGMENTS ANALYTICS
 * ========================================================================== */
export function PaymentAndSegmentAnalytics({
  paymentMix,
  segmentMix,
  non2FaCount,
}: {
  paymentMix: PaymentStat[];
  segmentMix: CustomerSegmentStat[];
  non2FaCount: number;
}) {
  return (
    <section className="bo-card">
      <div className="bo-card-head">
        <div>
          <div className="eyebrow">Encaissement &amp; CRM</div>
          <h3>Moyens de paiement &amp; Segments clientes</h3>
        </div>
      </div>

      <div className="bo-sub-section">
        <div className="bo-sub-title">
          <CreditCard size={14} color="#B08D57" />
          <span>Répartition des encaissements</span>
        </div>
        <div className="bo-rank-list">
          {paymentMix.map((pm) => (
            <div key={pm.method} className="bo-pipeline-row">
              <div className="bo-pipeline-row-head">
                <span>
                  <b>{pm.method}</b>{' '}
                  <small className="muted">({pm.count} cmd)</small>
                </span>
                <span>
                  <small className="muted">{pm.pct} % · </small>
                  <b>{formatFcfa(pm.revenue)}</b>
                </span>
              </div>
              <div className="bo-rank-track">
                <div
                  className="bo-rank-fill"
                  style={{
                    width: `${pm.pct}%`,
                    background: 'linear-gradient(90deg, #1B1613 0%, #B08D57 100%)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {segmentMix.length > 0 && (
        <div className="bo-sub-section" style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
          <div className="bo-sub-title">
            <Users size={14} color="#7A3E5C" />
            <span>Répartition des segments CRM</span>
          </div>

          <div className="bo-segment-bar" aria-hidden="true">
            {segmentMix.map((seg) => (
              <div
                key={seg.segment}
                style={{ width: `${seg.pct}%`, background: seg.color }}
                title={`${seg.segment} : ${seg.count} cliente(s) (${seg.pct} %)`}
              />
            ))}
          </div>

          <div className="bo-segment-grid">
            {segmentMix.map((seg) => (
              <div key={seg.segment} className="bo-segment-pill">
                <span className="bo-segment-name">
                  <i style={{ background: seg.color }} />
                  <b>{seg.segment}</b>
                </span>
                <small>
                  {seg.count} ({seg.pct} %) · {formatAxisFcfa(seg.revenue)}
                </small>
              </div>
            ))}
          </div>
        </div>
      )}

      {non2FaCount > 0 && (
        <div className="bo-security-note">
          <AlertTriangle size={15} />
          <span>
            Sécurité : {non2FaCount} compte(s) équipe actif(s) sans 2FA activée.
          </span>
        </div>
      )}
    </section>
  );
}
