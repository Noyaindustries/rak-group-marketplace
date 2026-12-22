'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ruler, ShoppingBag, Sparkles } from 'lucide-react';
import { ProductArt } from '@/components/ProductArt';
import { useMarketplace } from '@/components/MarketplaceContext';
import { LOOK_PRESETS } from '@/data/seed';
import { getBrandOrFallback } from '@/lib/brands';
import {
  defaultSelection,
  formatFcfa,
  hasPriceRange,
  priceFrom,
  unitPrice,
  variantLabel,
} from '@/lib/pricing';
import type { CuratedLook, Product, VariantSelection } from '@/lib/types';

type LookBrandId = 'hair' | 'essence' | 'sandale';

export function LookBuilderClient({
  products,
  initialPreset,
  looks,
  lookDiscountRate = 0.1,
}: {
  products: Product[];
  initialPreset?: string;
  looks?: CuratedLook[];
  lookDiscountRate?: number;
}) {
  const router = useRouter();
  const { addToCart, notify, openSizeGuide, brandMap } = useMarketplace();
  const byId = new Map(products.map((p) => [p.id, p]));

  const presetList: Array<{ key: string; name: string; hair: string; essence: string; sandale: string }> =
    looks && looks.length > 0
      ? looks.map((l) => ({
          key: l.slug,
          name: l.name,
          hair: l.hairId,
          essence: l.essenceId,
          sandale: l.sandaleId,
        }))
      : (Object.keys(LOOK_PRESETS) as Array<keyof typeof LOOK_PRESETS>).map((key) => ({
          key,
          name: LOOK_PRESETS[key].name,
          hair: LOOK_PRESETS[key].hair,
          essence: LOOK_PRESETS[key].essence,
          sandale: LOOK_PRESETS[key].sandale,
        }));

  const validPreset = initialPreset
    ? presetList.find((p) => p.key === initialPreset) ?? null
    : null;

  const [selected, setSelected] = useState<Record<LookBrandId, string | null>>({
    hair: validPreset ? validPreset.hair : null,
    essence: validPreset ? validPreset.essence : null,
    sandale: validPreset ? validPreset.sandale : null,
  });
  const [size, setSize] = useState(38);
  const [essenceVarIdx, setEssenceVarIdx] = useState(0);
  const [hairLenIdx, setHairLenIdx] = useState(0);

  const steps: Array<{ b: LookBrandId; title: string }> = [
    { b: 'hair', title: 'Votre coiffure' },
    { b: 'essence', title: 'Votre parfum' },
    { b: 'sandale', title: 'Vos chaussures' },
  ];

  function selectionFor(p: Product): VariantSelection {
    const base = defaultSelection(p, size);
    if (p.brand === 'essence' && p.variants) {
      return { ...base, v: Math.min(essenceVarIdx, p.variants.length - 1) };
    }
    if (p.brand === 'hair' && p.lengths) {
      return { ...base, len: Math.min(hairLenIdx, p.lengths.length - 1) };
    }
    return base;
  }

  const pickedProducts = steps
    .map((s) => (selected[s.b] ? byId.get(selected[s.b]!) : null))
    .filter((p): p is Product => Boolean(p));

  const subTotal = pickedProducts.reduce((sum, p) => sum + unitPrice(p, selectionFor(p)), 0);
  const discount = pickedProducts.length === 3 ? Math.round(subTotal * lookDiscountRate) : 0;

  function applyPreset(preset: { key: string; name: string; hair: string; essence: string; sandale: string }) {
    setSelected({
      hair: preset.hair,
      essence: preset.essence,
      sandale: preset.sandale,
    });
    setEssenceVarIdx(0);
    setHairLenIdx(0);
    const shoe = byId.get(preset.sandale);
    if (shoe?.out?.includes(size)) {
      const avail = shoe.sizes?.find((z) => !shoe.out?.includes(z));
      if (avail) setSize(avail);
    }
    notify(`Look ${preset.name} sélectionné`);
  }

  function handleAddLook() {
    if (!pickedProducts.length) return;
    for (const p of pickedProducts) {
      const sel = selectionFor(p);
      const label = variantLabel(p, sel);
      addToCart(
        {
          key: `${p.id}|${label}`,
          id: p.id,
          name: p.name,
          brand: p.brand,
          label,
          price: unitPrice(p, sel),
          qty: 1,
        },
        true
      );
    }
    notify(
      pickedProducts.length === 3
        ? 'Look complet ajouté : −10 % appliqués'
        : 'Look ajouté au panier'
    );
    router.push('/panier');
  }

  const chosenHair = selected.hair ? byId.get(selected.hair) : null;
  const chosenEssence = selected.essence ? byId.get(selected.essence) : null;
  const chosenShoe = selected.sandale ? byId.get(selected.sandale) : null;

  return (
    <div className="container">
      <div className="page-title">
        <div className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={12} /> De la tête aux pieds
        </div>
        <h1>Composer mon look</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          Choisissez une pièce dans chaque univers. Votre look complet bénéficie de −10 % et part en
          une seule commande.
        </p>
      </div>

      <div className="look-meter" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5, flexWrap: 'wrap', gap: 10 }}>
          <span>
            Progression : <b>{pickedProducts.length}/3 univers</b> sélectionnés
          </span>
          <span style={{ color: pickedProducts.length === 3 ? 'var(--sandale)' : 'var(--muted)', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {pickedProducts.length === 3 ? (
              <>
                <Sparkles size={13} /> Remise look débloquée (−{formatFcfa(discount)})
              </>
            ) : (
              `Encore ${3 - pickedProducts.length} pièce(s) pour −10 %`
            )}
          </span>
        </div>
        <div className="progress" style={{ marginBottom: 0 }}>
          <i style={{ width: `${(pickedProducts.length / 3) * 100}%` }} />
        </div>
      </div>

      {presetList.length > 0 && (
        <div className="presets">
          <span className="muted" style={{ alignSelf: 'center', fontSize: 13, marginRight: 4 }}>
            Looks prêts à porter :
          </span>
          {presetList.map((preset) => (
            <button key={preset.key} type="button" className="preset" onClick={() => applyPreset(preset)}>
              <Sparkles size={15} color="#B08D57" />
              {preset.name}
            </button>
          ))}
        </div>
      )}

      <div className="look-layout">
        <div>
          {steps.map((st) => {
            const brand = getBrandOrFallback(st.b, brandMap);
            const list = products.filter((p) => p.brand === st.b && p.active !== false);
            return (
              <div key={st.b} className="look-step">
                <div className="look-step-head">
                  <span className="num" style={{ background: brand.color }}>
                    <Sparkles size={14} />
                  </span>
                  <h3>{st.title}</h3>
                  <span className="zone" style={{ color: brand.color }}>
                    {brand.zone} · {brand.name}
                  </span>
                </div>

                <div className="look-options">
                  {list.length === 0 ? (
                    <p className="muted" style={{ fontSize: 13.5, gridColumn: '1 / -1' }}>
                      Nouvelles créations bientôt disponibles dans cet univers.
                    </p>
                  ) : (
                    list.map((p) => {
                      const bg = p.bg ?? brand.bg;
                      const active = selected[st.b] === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className={`look-opt ${active ? 'active' : ''}`}
                          onClick={() => {
                            if (st.b === 'essence') setEssenceVarIdx(0);
                            if (st.b === 'hair') setHairLenIdx(0);
                            setSelected((prev) => ({
                              ...prev,
                              [st.b]: prev[st.b] === p.id ? null : p.id,
                            }));
                          }}
                        >
                          <div
                            className="a"
                            style={{ background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})` }}
                          >
                            <ProductArt product={p} size="62%" />
                          </div>
                          <div className="b">
                            <b>{p.name}</b>
                            {hasPriceRange(p) ? 'dès ' : ''}
                            {formatFcfa(priceFrom(p))}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {st.b === 'hair' && chosenHair?.lengths && (
                  <>
                    <div className="opt-label">
                      <span>Longueur sélectionnée</span>
                      <span className="muted">
                        {chosenHair.lengths[Math.min(hairLenIdx, chosenHair.lengths.length - 1)]}&quot;
                      </span>
                    </div>
                    <div className="opts">
                      {chosenHair.lengths.map((len, i) => (
                        <button
                          key={len}
                          type="button"
                          className={`opt ${hairLenIdx === i ? 'active' : ''}`}
                          onClick={() => setHairLenIdx(i)}
                        >
                          {len}&quot;
                          <small>{Math.round(len * 2.54)} cm</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {st.b === 'essence' && chosenEssence?.variants && chosenEssence.variants.length > 1 && (
                  <>
                    <div className="opt-label">
                      <span>Contenance sélectionnée</span>
                      <span className="muted">
                        {chosenEssence.variants[Math.min(essenceVarIdx, chosenEssence.variants.length - 1)].l}
                      </span>
                    </div>
                    <div className="opts">
                      {chosenEssence.variants.map((v, i) => (
                        <button
                          key={v.l}
                          type="button"
                          className={`opt ${essenceVarIdx === i ? 'active' : ''}`}
                          onClick={() => setEssenceVarIdx(i)}
                        >
                          {v.l}
                          <small>{formatFcfa(v.p)}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {st.b === 'sandale' && chosenShoe?.sizes && (
                  <>
                    <div className="opt-label">
                      <span>
                        Votre pointure : <b>{size}</b>
                      </span>
                      <button type="button" className="link" onClick={openSizeGuide}>
                        <Ruler size={15} /> Guide des pointures
                      </button>
                    </div>
                    <div className="opts">
                      {chosenShoe.sizes.map((z) => {
                        const out = chosenShoe.out?.includes(z);
                        return (
                          <button
                            key={z}
                            type="button"
                            disabled={out}
                            className={`opt ${size === z ? 'active' : ''} ${out ? 'disabled' : ''}`}
                            onClick={() => setSize(z)}
                          >
                            {z}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <aside className="summary">
          <h3>Votre look</h3>
          {steps.map((st) => {
            const brand = getBrandOrFallback(st.b, brandMap);
            const p = selected[st.b] ? byId.get(selected[st.b]!) : null;
            const bg = p ? p.bg ?? brand.bg : null;
            const sel = p ? selectionFor(p) : null;
            return (
              <div key={st.b} className="slot">
                <div
                  className="sa"
                  style={
                    bg
                      ? { background: `linear-gradient(160deg, ${bg[0]}, ${bg[1]})`, border: 'none' }
                      : undefined
                  }
                >
                  {p && <ProductArt product={p} size="76%" />}
                </div>
                <div>
                  <span className="zone" style={{ color: brand.color }}>
                    {brand.zone}
                  </span>
                  {p && sel ? (
                    <>
                      <b style={{ display: 'block', fontSize: 14 }}>{p.name}</b>
                      <small className="muted">{variantLabel(p, sel)}</small>
                    </>
                  ) : (
                    <>
                      <b className="muted" style={{ display: 'block', fontSize: 14 }}>
                        À choisir
                      </b>
                      <small className="muted">{brand.name}</small>
                    </>
                  )}
                </div>
                <span>{p && sel ? formatFcfa(unitPrice(p, sel)) : '—'}</span>
              </div>
            );
          })}

          <div style={{ marginTop: 14 }}>
            <div className="sum-row">
              <span>Sous-total</span>
              <span>{formatFcfa(subTotal)}</span>
            </div>
            <div className="sum-row disc">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} /> Remise look complet
              </span>
              <span>
                {discount
                  ? `−${formatFcfa(discount)}`
                  : `${3 - pickedProducts.length} pièce${3 - pickedProducts.length > 1 ? 's' : ''} manquante${3 - pickedProducts.length > 1 ? 's' : ''}`}
              </span>
            </div>
            <div className="sum-row sum-total">
              <span>Total du look</span>
              <span>{formatFcfa(subTotal - discount)}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-dark btn-block"
            style={{ marginTop: 16 }}
            disabled={pickedProducts.length === 0}
            onClick={handleAddLook}
          >
            <ShoppingBag size={17} /> Ajouter le look au panier
          </button>
          <p className="hint" style={{ textAlign: 'center' }}>
            Vous pourrez ajuster les quantités dans le panier.
          </p>
        </aside>
      </div>
    </div>
  );
}
