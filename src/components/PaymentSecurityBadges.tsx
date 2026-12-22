'use client';

import { Lock, ShieldCheck } from 'lucide-react';
import { useMarketplace } from '@/components/MarketplaceContext';
import { resolvePaymentMethods } from '@/lib/payments';
import type { PaymentMethodConfig } from '@/lib/types';

export function PaymentMethodIcon({
  method,
}: {
  method: Pick<PaymentMethodConfig, 'icon' | 'customIconUrl' | 'name' | 'accentColor'>;
}) {
  if (method.customIconUrl) {
    return (
      <img
        src={method.customIconUrl}
        alt=""
        className="pay-badge-ic pay-badge-ic-img"
        width={24}
        height={16}
        aria-hidden="true"
      />
    );
  }

  switch (method.icon) {
    case 'visa':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 36 22" width="26" height="16" aria-hidden="true">
          <rect width="36" height="22" rx="4" fill="#1A1F71" />
          <path d="M0 17h36v2.5a2.5 2.5 0 0 1-2.5 2.5h-31A2.5 2.5 0 0 1 0 19.5V17Z" fill="#F7B600" />
          <text
            x="18"
            y="13.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
            letterSpacing="0.6"
          >
            VISA
          </text>
        </svg>
      );
    case 'mastercard':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 34 22" width="24" height="16" aria-hidden="true">
          <rect width="34" height="22" rx="4" fill="#1B1613" />
          <circle cx="13.5" cy="11" r="6" fill="#EB001B" />
          <circle cx="20.5" cy="11" r="6" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
      );
    case 'apple-pay':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="4" fill="#111111" />
          <path
            d="M14.3 6.6c.4-.5.7-1.2.6-1.9-.6 0-1.4.4-1.8.9-.4.4-.7 1.1-.6 1.8.7.1 1.4-.3 1.8-.8Zm1.9 4.5c0-1.4 1.1-2.1 1.2-2.2-.7-1-1.7-1.1-2.1-1.1-.9-.1-1.7.5-2.2.5-.5 0-1.2-.5-1.9-.5-1 0-1.9.6-2.4 1.5-1 1.8-.3 4.4.7 5.9.5.7 1.1 1.5 1.9 1.5.7 0 1-.5 1.9-.5.9 0 1.2.5 2 .5.8 0 1.3-.7 1.8-1.4.6-.8.8-1.6.8-1.7-.1-.1-1.7-.7-1.7-2.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'google-pay':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 28 22" width="21" height="16" aria-hidden="true">
          <rect width="28" height="22" rx="4" fill="#FFFFFF" stroke="#E2E8F0" />
          <circle cx="9" cy="11" r="4.5" fill="none" stroke="#4285F4" strokeWidth="2.2" />
          <path d="M9 11h4.5" stroke="#34A853" strokeWidth="2" strokeLinecap="round" />
          <text
            x="20"
            y="14"
            textAnchor="middle"
            fill="#1F2937"
            fontSize="7"
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
          >
            Pay
          </text>
        </svg>
      );
    case 'wave':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="5" fill="#1DC4FF" />
          <path
            d="M4.5 12.2c2-3.2 4-3.2 5.6 0 1.4 2.8 3.2 2.8 4.8 0 1.4-2.5 3-2.5 4.6-.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle cx="17.8" cy="6.8" r="1.7" fill="#111111" />
        </svg>
      );
    case 'orange-money':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="4" fill="#FF6600" />
          <path
            d="M6.5 8.5h8.2l-2-2.2M17.5 13.5H9.3l2 2.2"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'mtn-momo':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 28 22" width="21" height="16" aria-hidden="true">
          <rect width="28" height="22" rx="4" fill="#FFCC00" />
          <ellipse cx="14" cy="11" rx="9.5" ry="6" fill="none" stroke="#004F71" strokeWidth="1.5" />
          <text
            x="14"
            y="13.5"
            textAnchor="middle"
            fill="#004F71"
            fontSize="6.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            MoMo
          </text>
        </svg>
      );
    case 'moov-money':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 28 22" width="21" height="16" aria-hidden="true">
          <rect width="28" height="22" rx="4" fill="#0066B3" />
          <circle cx="21" cy="6.5" r="3" fill="#FF6B00" />
          <text
            x="12"
            y="14.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            MOOV
          </text>
        </svg>
      );
    case 'djamo':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 26 22" width="20" height="16" aria-hidden="true">
          <rect width="26" height="22" rx="4" fill="#14264C" />
          <circle cx="19" cy="7" r="2.6" fill="#2EE59D" />
          <text
            x="10.5"
            y="14.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            D
          </text>
        </svg>
      );
    case 'free-money':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 28 22" width="21" height="16" aria-hidden="true">
          <rect width="28" height="22" rx="4" fill="#E11D48" />
          <text
            x="14"
            y="14"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            free
          </text>
        </svg>
      );
    case 'cinetpay':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 26 22" width="20" height="16" aria-hidden="true">
          <rect width="26" height="22" rx="4" fill="#0EA5E9" />
          <text
            x="13"
            y="14.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            CP
          </text>
        </svg>
      );
    case 'amex':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 34 22" width="24" height="16" aria-hidden="true">
          <rect width="34" height="22" rx="4" fill="#006FCF" />
          <text
            x="17"
            y="13.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
            letterSpacing="0.4"
          >
            AMEX
          </text>
        </svg>
      );
    case 'paypal':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="4" fill="#EFF6FF" stroke="#BFDBFE" />
          <path
            d="M8 16.5 9.8 5.8h4c2 0 3.2 1 2.9 2.9-.3 2.1-1.9 3.2-4 3.2h-1.8l-.6 4.6H8Z"
            fill="#003087"
          />
          <path
            d="M10.4 17.5 11.9 8.3h3.2c1.6 0 2.6.8 2.4 2.4-.3 1.7-1.6 2.7-3.3 2.7h-1.5l-.5 4.1h-1.8Z"
            fill="#0079C1"
            fillOpacity="0.85"
          />
        </svg>
      );
    case 'x3':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="4" fill="#1B1613" />
          <rect x="3.5" y="13.5" width="4.5" height="4.5" rx="1" fill="#C9A56A" />
          <rect x="9.75" y="9.5" width="4.5" height="8.5" rx="1" fill="#C9A56A" />
          <rect x="16" y="5" width="4.5" height="13" rx="1" fill="#C9A56A" />
        </svg>
      );
    case 'cash':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 26 22" width="20" height="16" aria-hidden="true">
          <rect width="26" height="22" rx="4" fill="#2F6B5E" />
          <rect x="3.5" y="5.5" width="19" height="11" rx="2" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="13" cy="11" r="2.6" fill="#E2C48B" />
        </svg>
      );
    case 'bank':
      return (
        <svg className="pay-badge-ic" viewBox="0 0 24 22" width="18" height="16" aria-hidden="true">
          <rect width="24" height="22" rx="4" fill="#5B4B3A" />
          <path d="M4.5 9 12 4.5 19.5 9H4.5Z" fill="#E2C48B" />
          <path d="M6.5 11v5M12 11v5M17.5 11v5M4.5 17.5h15" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    default: {
      const bg = method.accentColor || '#1B1613';
      const initials = method.name
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .slice(0, 2)
        .toUpperCase();
      return (
        <svg className="pay-badge-ic" viewBox="0 0 26 22" width="20" height="16" aria-hidden="true">
          <rect width="26" height="22" rx="4" fill={bg} />
          <text
            x="13"
            y="14"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="system-ui, sans-serif"
          >
            {initials || '€'}
          </text>
        </svg>
      );
    }
  }
}

export function PaymentSecurityBadges({
  variant = 'light',
  showHeader = true,
  showTrustRow = false,
  methods,
}: {
  variant?: 'light' | 'dark' | 'compact';
  showHeader?: boolean;
  showTrustRow?: boolean;
  methods?: PaymentMethodConfig[];
}) {
  const { storeSettings } = useMarketplace();
  const modeClass =
    variant === 'dark' ? 'is-dark' : variant === 'compact' ? 'is-compact' : 'is-light';

  const resolved = (methods ?? resolvePaymentMethods(storeSettings)).filter((m) => m.active);
  const hasCard = resolved.some((m) => m.category === 'card');
  if (resolved.length === 0 && !showHeader) return null;

  return (
    <div className={`pay-sec-box ${modeClass}`}>
      {showHeader && (
        <div className="pay-sec-head">
          <span className="pay-sec-title">
            <ShieldCheck size={15} className="pay-sec-shield" />
            <span>Paiement unique 100 % sécurisé</span>
          </span>
          <span className="pay-sec-ssl">
            <Lock size={11} /> SSL 256-bit
          </span>
        </div>
      )}

      {resolved.length > 0 && (
        <div className="pay-badges-grid" aria-label="Moyens de paiement acceptés">
          {resolved.map((method) => (
            <span
              key={method.id}
              className={`pay-badge${method.highlight ? ' pay-badge-gold' : ''}`}
              title={method.description || method.name}
            >
              <PaymentMethodIcon method={method} />
              <span>{method.name}</span>
            </span>
          ))}
        </div>
      )}

      {showTrustRow && (
        <div className="pay-sec-trust">
          <span>
            <Lock size={11} /> Données chiffrées
          </span>
          <span>•</span>
          <span>{hasCard ? '3-D Secure' : 'Validation mobile sécurisée'}</span>
          <span>•</span>
          <span>1 seul règlement multi-marques</span>
        </div>
      )}
    </div>
  );
}
