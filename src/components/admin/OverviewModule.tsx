'use client';

import React, { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Headphones,
  Minus,
  Package,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { computeAnalytics, downloadCsv, toCsv } from '@/lib/admin-helpers';
import { getBrandOrFallback, sortBrands } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
import type { AdminContextProps } from './AdminShell';
import {
  BrandRevenueDonutChart,
  ExecutiveRadialGauges,
  MiniSparkline,
  OrderPipelineChart,
  PaymentAndSegmentAnalytics,
  RevenueAnalyticsChart,
  TopProductsChart,
} from './AdminCharts';

export function OverviewModule({ db, brandScope, navigateTo, notify }: AdminContextProps) {
  const analytics = useMemo(() => computeAnalytics(db, brandScope), [db, brandScope]);
  const sortedBrands = useMemo(() => sortBrands(db.brands), [db.brands]);
  const visibleBrands =
    brandScope === 'all' ? sortedBrands.map((b) => b.id) : [brandScope];

  const revSpark = analytics.monthlySeries.map((m) => m.total);
  const aovSpark = analytics.monthlySeries.map((m) => m.aov);
  const multiSpark = analytics.monthlySeries.map((m) =>
    m.orders > 0 ? Math.round((m.multiBrandCount / m.orders) * 100) : 0
  );

  const activeStaffCount = db.staffUsers.filter((u) => u.active).length;
  const non2FaCount = db.staffUsers.filter((u) => u.active && !u.twoFactorEnabled).length;
  const stockBrandTotal = visibleBrands.reduce(
    (sum, b) => sum + (analytics.stockValueByBrand[b] ?? 0),
    0
  );

  function exportAccountingCsv() {
    const headers = ['Marque', 'CA Brut (FCFA)', 'Remises proratisées (FCFA)', 'CA Net ventilé (FCFA)', 'Part (%)'];
    const rows = visibleBrands.map((b) => {
      const net = analytics.brandNet[b] ?? 0;
      const pct =
        analytics.totalBrandNet > 0
          ? Math.round((net / analytics.totalBrandNet) * 100)
          : 0;
      return [
        getBrandOrFallback(b, sortedBrands).name,
        analytics.brandGross[b] ?? 0,
        analytics.brandDiscount[b] ?? 0,
        net,
        `${pct} %`,
      ];
    });
    downloadCsv('rak-group-ventilation-comptable.csv', toCsv(headers, rows));
    notify('Export comptable téléchargé.');
  }

  return (
    <>
      {/* 1. Executive KPI Strip with Real-Time Sparklines & Micro-Gauges */}
      <div className="bo-kpi-grid">
        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">CA TTC (périmètre)</span>
            <TrendingUp size={16} color="#B08D57" />
          </div>
          <b>{formatFcfa(analytics.totalRevenue)}</b>
          <div className="bo-kpi-foot">
            <span
              className={`bo-trend-pill ${
                analytics.revenueGrowthPct > 0
                  ? 'up'
                  : analytics.revenueGrowthPct < 0
                    ? 'down'
                    : 'flat'
              }`}
            >
              {analytics.revenueGrowthPct > 0 ? (
                <ArrowUpRight size={11} />
              ) : analytics.revenueGrowthPct < 0 ? (
                <ArrowDownRight size={11} />
              ) : (
                <Minus size={11} />
              )}
              {analytics.revenueGrowthPct > 0 ? `+${analytics.revenueGrowthPct}` : analytics.revenueGrowthPct} %
            </span>
            <MiniSparkline values={revSpark} color="#B08D57" idSuffix="ca" />
          </div>
          <div className="bo-kpi-sub">
            <span>{analytics.totalOrders} commande(s) active(s)</span>
          </div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">Panier moyen</span>
          </div>
          <b>{formatFcfa(analytics.averageOrderValue)}</b>
          <div className="bo-kpi-foot">
            <span
              className={`bo-trend-pill ${
                analytics.aovGrowthPct > 0
                  ? 'up'
                  : analytics.aovGrowthPct < 0
                    ? 'down'
                    : 'flat'
              }`}
            >
              {analytics.aovGrowthPct > 0 ? (
                <ArrowUpRight size={11} />
              ) : analytics.aovGrowthPct < 0 ? (
                <ArrowDownRight size={11} />
              ) : (
                <Minus size={11} />
              )}
              {analytics.aovGrowthPct > 0 ? `+${analytics.aovGrowthPct}` : analytics.aovGrowthPct} %
            </span>
            <MiniSparkline values={aovSpark} color="#8A5A2B" idSuffix="aov" />
          </div>
          <div className="bo-kpi-sub">
            <span className="bo-target-tag good">Cible PRD : +25 %</span>
          </div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">Commandes multi-marques</span>
          </div>
          <b>{analytics.multiBrandRate} %</b>
          <div className="bo-kpi-foot">
            <span className={`bo-target-tag ${analytics.multiBrandRate >= 20 ? 'good' : 'warn'}`}>
              Cible ≥ 20 %
            </span>
            <MiniSparkline values={multiSpark} color="#7A3E5C" idSuffix="multi" />
          </div>
          <div className="bo-kpi-sub">
            <span>
              {analytics.multiBrandOrders}/{analytics.totalOrders} commandes panachées
            </span>
          </div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">Retour taille Mo Sandale</span>
          </div>
          <b>{analytics.sandaleSizeReturnRate} %</b>
          <div className="bo-kpi-microbar" aria-hidden="true">
            <span
              style={{
                width: `${Math.min(100, Math.round((analytics.sandaleSizeReturnRate / 8) * 100))}%`,
                background: analytics.sandaleSizeReturnRate < 8 ? '#2F6B5E' : '#B84A39',
              }}
            />
          </div>
          <div className="bo-kpi-sub">
            <span className={`bo-target-tag ${analytics.sandaleSizeReturnRate < 8 ? 'good' : 'warn'}`}>
              Garde-fou &lt; 8 %
            </span>
          </div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">SAV &amp; Conseils ouverts</span>
          </div>
          <b>{analytics.openSavCount + analytics.pendingAdviceCount}</b>
          <div className="bo-kpi-microbar" aria-hidden="true">
            <span
              style={{
                width: `${analytics.savResolutionRate}%`,
                background: '#7A3E5C',
              }}
            />
          </div>
          <div className="bo-kpi-sub">
            <span>
              {analytics.openSavCount} SAV · {analytics.pendingAdviceCount} Rak Hair ({analytics.savResolutionRate} % résolus)
            </span>
          </div>
        </div>

        <div className="bo-kpi">
          <div className="bo-kpi-top">
            <span className="eyebrow">Valeur stock</span>
          </div>
          <b>{formatFcfa(analytics.stockValue)}</b>
          <div className="bo-kpi-brand-bar" aria-hidden="true">
            {visibleBrands.map((b) => {
              const bInfo = getBrandOrFallback(b, sortedBrands);
              const val = analytics.stockValueByBrand[b] ?? 0;
              const w =
                stockBrandTotal > 0
                  ? (val / stockBrandTotal) * 100
                  : 100 / Math.max(1, visibleBrands.length);
              return (
                <span
                  key={b}
                  style={{ width: `${w}%`, background: bInfo.color }}
                  title={`${bInfo.name} : ${formatFcfa(val)}`}
                />
              );
            })}
          </div>
          <div className="bo-kpi-sub">
            <span>
              {analytics.outOfStockCount} rupture · {analytics.lowStockCount} alerte(s)
            </span>
          </div>
        </div>
      </div>

      {/* 2. Hero Analytics Row: Interactive Multi-View Chart + Interactive Accounting Donut */}
      <div className="bo-analytics-hero">
        <RevenueAnalyticsChart
          series={analytics.monthlySeries}
          brandScope={brandScope}
          growthPct={analytics.revenueGrowthPct}
          onExportCsv={exportAccountingCsv}
          brands={sortedBrands}
        />

        <BrandRevenueDonutChart
          brandNet={analytics.brandNet}
          brandGross={analytics.brandGross}
          brandDiscount={analytics.brandDiscount}
          totalBrandNet={analytics.totalBrandNet}
          brandScope={brandScope}
          onExportCsv={exportAccountingCsv}
          brands={sortedBrands}
        />
      </div>

      {/* 3. Dark-Luxury Executive Radial Gauges (PRD Guard-Rails) */}
      <ExecutiveRadialGauges
        multiBrandRate={analytics.multiBrandRate}
        multiBrandOrders={analytics.multiBrandOrders}
        totalOrders={analytics.totalOrders}
        sandaleSizeReturnRate={analytics.sandaleSizeReturnRate}
        savResolutionRate={analytics.savResolutionRate}
        openSavCount={analytics.openSavCount}
        twoFactorRate={analytics.twoFactorRate}
        activeStaffCount={activeStaffCount}
        onNavigate={(mod) => navigateTo(mod)}
      />

      {/* 4. Order Pipeline + Quick Operations Center */}
      <div className="bo-grid-2">
        <OrderPipelineChart
          statusMix={analytics.orderStatusMix}
          onNavigateOrders={() => navigateTo('orders')}
        />

        <section className="bo-card">
          <div className="bo-card-head">
            <div>
              <div className="eyebrow">Priorités du jour</div>
              <h3>Centre d&apos;actions rapides</h3>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <button
              type="button"
              className="bo-search-hit"
              style={{ background: 'var(--ivory)', border: '1px solid var(--line)' }}
              onClick={() => navigateTo('orders')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShoppingBag size={18} color="#B08D57" />
                <div>
                  <b>{analytics.ordersToPrepareCount} commande(s) à préparer / expédier</b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Générer les bons de préparation multi-marques
                  </div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="bo-search-hit"
              style={{ background: 'var(--ivory)', border: '1px solid var(--line)' }}
              onClick={() => navigateTo('inventory')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Package size={18} color="#8A5A2B" />
                <div>
                  <b>
                    {analytics.lowStockCount + analytics.outOfStockCount} alerte(s) stock ·{' '}
                    {analytics.pendingAlertsCount} cliente(s) en attente
                  </b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Pointures Mo Sandale et séries limitées
                  </div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="bo-search-hit"
              style={{ background: 'var(--ivory)', border: '1px solid var(--line)' }}
              onClick={() => navigateTo('sav')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Headphones size={18} color="#7A3E5C" />
                <div>
                  <b>
                    {analytics.openSavCount} ticket(s) SAV · {analytics.pendingAdviceCount} conseil(s) Rak Hair
                  </b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Échanges pointure &amp; SLA réponse 24 h
                  </div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="bo-search-hit"
              style={{ background: 'var(--ivory)', border: '1px solid var(--line)' }}
              onClick={() => navigateTo('content')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={18} color="#2F6B5E" />
                <div>
                  <b>
                    {db.reviews.filter((r) => r.status === 'En attente').length} avis à modérer ·{' '}
                    {db.looks.filter((l) => l.active).length} looks actifs
                  </b>
                  <div className="muted" style={{ fontSize: 12 }}>
                    Modération &amp; merchandising « Composer mon look »
                  </div>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </div>

      {/* 5. Top Products Ranked Bars + Payment Mix & CRM Segments */}
      <div className="bo-grid-2">
        <TopProductsChart topProducts={analytics.topProducts} brands={sortedBrands} />

        <PaymentAndSegmentAnalytics
          paymentMix={analytics.paymentMix}
          segmentMix={analytics.segmentMix}
          non2FaCount={non2FaCount}
        />
      </div>
    </>
  );
}
