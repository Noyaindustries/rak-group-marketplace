import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Banknote, Check, Phone, Truck } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { COD_PAYMENT_MODES, formatFcfa } from '@/lib/pricing';
import { readDb } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ orderNo: string }>;
}) {
  const { orderNo } = await params;
  const db = await readDb();
  const order = db.orders.find((o) => o.no === orderNo);
  if (!order) notFound();

  const brandNames = order.breakdown
    .map((b) => getBrandOrFallback(b.brand, db.brands).name)
    .join(', ');

  const isCod = Boolean(order.isCod);
  const codModeLabel =
    COD_PAYMENT_MODES.find((m) => m.id === order.codMode)?.label ?? 'Espèces (FCFA)';
  const timelineSteps = isCod
    ? ['Confirmée', 'En préparation', 'Expédiée', 'Livrée & réglée']
    : ['Payée', 'En préparation', 'Expédiée', 'Livrée'];

  return (
    <div className="confirm">
      <div className="big-check">
        <Check size={40} />
      </div>
      <div className="eyebrow">Commande {order.no}</div>
      <h1 style={{ marginTop: 10 }}>Merci {order.customerName}, votre commande est confirmée !</h1>
      <p className="muted" style={{ marginTop: 14 }}>
        {isCod ? (
          <>
            Aucun débit en ligne effectué. Montant à régler à la réception :{' '}
            <b style={{ color: 'var(--ink)' }}>{formatFcfa(order.total)}</b> ({order.pay}) pour vos
            articles {brandNames}.
          </>
        ) : (
          <>
            Un seul paiement de <b style={{ color: 'var(--ink)' }}>{formatFcfa(order.total)}</b> (
            {order.pay}) pour vos articles {brandNames}.
          </>
        )}
      </p>

      {isCod && (
        <div
          className="confirm-card"
          style={{
            borderColor: 'rgba(47, 107, 94, 0.35)',
            background: '#F4FAF8',
            textAlign: 'left',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 10,
            }}
          >
            <b style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#1F5A4D' }}>
              <Banknote size={17} /> Instructions — Paiement à la livraison
            </b>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: 999,
                background: order.paymentStatus === 'cod_collected' ? '#D6EFE6' : '#FBF1D6',
                color: order.paymentStatus === 'cod_collected' ? '#1F5A4D' : '#8A5A2B',
              }}
            >
              {order.paymentStatus === 'cod_collected'
                ? 'Encaissée à la livraison'
                : 'À régler à la remise du colis'}
            </span>
          </div>
          <div style={{ display: 'grid', gap: 6, fontSize: 13.5, color: 'var(--ink2)' }}>
            <div>
              Montant exact à préparer : <b style={{ color: 'var(--ink)' }}>{formatFcfa(order.total)}</b>
              {order.codFee ? ` (inclut ${formatFcfa(order.codFee)} de frais livreur)` : ' (sans frais COD)'}
            </div>
            <div>
              Mode choisi à la remise : <b style={{ color: 'var(--ink)' }}>{codModeLabel}</b>
            </div>
            {order.phone && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Phone size={13} color="#2F6B5E" /> Contact livreur : <b>{order.phone}</b>
              </div>
            )}
            {order.deliveryNote && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Truck size={13} color="#2F6B5E" /> Note livreur : « {order.deliveryNote} »
              </div>
            )}
          </div>
        </div>
      )}

      <div className="confirm-card">
        <b>Suivi de commande</b>
        <div className="timeline">
          {timelineSteps.map((label, i) => (
            <div key={label} className={`tl-step ${i < order.status ? 'done' : ''}`}>
              <i />
              {label}
            </div>
          ))}
        </div>
        <p className="hint">
          {order.ship} · {order.address}, {order.city} · Expédition sous 24/48 h.
        </p>
      </div>

      <div className="confirm-card">
        <b>Ventilation comptable par marque</b>{' '}
        <span className="muted" style={{ fontSize: 12 }}>
          (CHK-01 · prorata automatique)
        </span>
        <div className="breakdown">
          {order.breakdown.map((b) => {
            const brand = getBrandOrFallback(b.brand, db.brands);
            return (
              <div key={b.brand} className="bd">
                <i style={{ background: brand.color }} />
                <span>{brand.name}</span>
                <span>
                  {formatFcfa(b.net)}
                  {b.discountShare > 0 ? ` (brut ${formatFcfa(b.gross)})` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="hero-actions" style={{ justifyContent: 'center', marginTop: 30 }}>
        <Link className="btn btn-dark" href="/compte">
          Suivre ma commande
        </Link>
        <Link className="btn btn-outline" href="/">
          Continuer mes achats
        </Link>
      </div>
    </div>
  );
}
