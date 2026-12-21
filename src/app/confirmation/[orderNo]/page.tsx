import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { getBrandOrFallback } from '@/lib/brands';
import { formatFcfa } from '@/lib/pricing';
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

  return (
    <div className="confirm">
      <div className="big-check">
        <Check size={40} />
      </div>
      <div className="eyebrow">Commande {order.no}</div>
      <h1 style={{ marginTop: 10 }}>Merci {order.customerName}, votre commande est confirmée !</h1>
      <p className="muted" style={{ marginTop: 14 }}>
        Un seul paiement de <b style={{ color: 'var(--ink)' }}>{formatFcfa(order.total)}</b> (
        {order.pay}) pour vos articles {brandNames}.
      </p>

      <div className="confirm-card">
        <b>Suivi de commande</b>
        <div className="timeline">
          {['Payée', 'En préparation', 'Expédiée', 'Livrée'].map((label, i) => (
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
