'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Crown,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useMarketplace } from './MarketplaceContext';

function computePasswordStrength(pwd: string): { label: string; score: number; color: string } {
  if (!pwd) return { label: '', score: 0, color: '#D8CCC0' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pwd) || pwd.length >= 12) score += 1;

  if (score <= 1) return { label: 'Faible', score: 25, color: '#B84A39' };
  if (score === 2) return { label: 'Correct', score: 55, color: '#C68B3E' };
  if (score === 3) return { label: 'Solide', score: 80, color: '#2F6B5E' };
  return { label: 'Excellent', score: 100, color: '#1F5A4D' };
}

export function AuthFormClient({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const { branding, brands, refreshAuth, notify } = useMarketplace();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Abidjan');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [acceptLegal, setAcceptLegal] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => computePasswordStrength(password), [password]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('Les deux mots de passe ne correspondent pas.');
        return;
      }
      if (!acceptLegal) {
        setError('Veuillez accepter les conditions générales de vente et la politique de confidentialité.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password, rememberMe }
          : { fullName, email, phone, city, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: { fullName: string; role: 'customer' | 'admin' };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Une erreur est survenue.');
        return;
      }

      await refreshAuth();
      notify(
        mode === 'login'
          ? `Bon retour, ${data.user?.fullName ?? 'chère cliente'} !`
          : branding.showName && branding.name
            ? `Bienvenue chez ${branding.name}, ${data.user?.fullName ?? ''} !`
            : `Bienvenue, ${data.user?.fullName ?? ''} !`
      );
      router.push(data.user?.role === 'admin' ? '/admin' : '/compte');
      router.refresh();
    } catch {
      setError('Connexion réseau impossible. Réessayez.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoCustomer() {
    setEmail('mireille.kouassi@example.com');
    setPassword('RakGroup2026!');
    setError(null);
  }

  return (
    <div className="container auth-page">
      <div className="auth-shell">
        {/* Left Editorial Brand Panel */}
        <aside className="auth-visual">
          <img
            src={mode === 'login' ? '/images/brands/essence.png' : '/images/brands/hair.png'}
            alt="Maison Rak Group"
            className="auth-visual-bg"
          />
          <div className="auth-visual-scrim" />
          <div className="auth-visual-content">
            {branding.showLogo && (
              <div className="auth-main-logo-pill">
                <img src={branding.logo} alt={branding.fullName || 'Logo'} />
              </div>
            )}
            <span className="ux-brand-chip" style={{ background: 'rgba(201, 165, 106, 0.2)', color: '#E2C48B' }}>
              <Crown size={12} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {branding.showName && branding.fullName
                ? `Compte Unique ${branding.fullName}`
                : 'Compte Unique'}
            </span>
            <h2>
              {mode === 'login'
                ? 'Retrouvez vos 4 univers & vos commandes'
                : branding.showName && branding.name
                  ? `Rejoignez la Maison ${branding.name} en 30 secondes`
                  : 'Rejoignez notre Maison en 30 secondes'}
            </h2>
            <p>
              Un seul identifiant pour commander sur Rak&apos;Essence, Rak&apos;hair, Mô Sandales
              et Vos Épices 100% BIO, cumuler vos points fidélité et suivre chaque livraison.
            </p>
            <div className="auth-brand-logos" aria-label={`Nos ${brands.length} marques`}>
              {brands.map((brand) => (
                <span
                  key={brand.id}
                  className={`auth-brand-logo is-${brand.id}`}
                  title={brand.name}
                  style={!brand.logo ? { background: brand.color, color: '#fff' } : undefined}
                >
                  {brand.logo ? (
                    <img src={brand.logo} alt={brand.name} />
                  ) : (
                    <b style={{ fontSize: 12 }}>{brand.shortName.slice(0, 2).toUpperCase()}</b>
                  )}
                </span>
              ))}
            </div>
            <div className="auth-perks">
              <div>
                <Check size={15} color="#E2C48B" />
                <span>−10 % automatiques dès 3 marques réunies</span>
              </div>
              <div>
                <Check size={15} color="#E2C48B" />
                <span>Profil beauté sauvegardé &amp; favoris synchronisés</span>
              </div>
              <div>
                <Check size={15} color="#E2C48B" />
                <span>Historique des commandes et échanges SAV gratuits</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Form Panel */}
        <section className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Choisir connexion ou inscription">
            <Link
              href="/connexion"
              className={`auth-tab${mode === 'login' ? ' active' : ''}`}
            >
              Connexion
            </Link>
            <Link
              href="/inscription"
              className={`auth-tab${mode === 'register' ? ' active' : ''}`}
            >
              Créer un compte
            </Link>
          </div>

          <div className="auth-head">
            <h1>{mode === 'login' ? 'Se connecter' : 'Créer votre compte'}</h1>
            <p className="muted">
              {mode === 'login'
                ? 'Accédez à votre espace personnel et à vos points fidélité.'
                : 'Complétez vos coordonnées pour activer votre compte unique.'}
            </p>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === 'register' && (
              <div className="auth-field">
                <label htmlFor="auth-fullname">Nom complet</label>
                <div className="auth-input-wrap">
                  <User size={16} />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="ex. Mireille Kouassi"
                  />
                </div>
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="auth-email">Adresse e-mail</label>
              <div className="auth-input-wrap">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  autoComplete="email"
                />
              </div>
            </div>

            {mode === 'register' && (
              <div className="auth-grid-2">
                <div className="auth-field">
                  <label htmlFor="auth-phone">Téléphone (optionnel)</label>
                  <div className="auth-input-wrap">
                    <Phone size={16} />
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+225 07 …"
                    />
                  </div>
                </div>
                <div className="auth-field">
                  <label htmlFor="auth-city">Ville</label>
                  <div className="auth-input-wrap">
                    <MapPin size={16} />
                    <input
                      id="auth-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Abidjan, Dakar, Paris…"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="auth-field">
              <label htmlFor="auth-password">Mot de passe</label>
              <div className="auth-input-wrap">
                <Lock size={16} />
                <input
                  id="auth-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 caractères"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer' : 'Afficher'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {mode === 'register' && password.length > 0 && (
                <div className="auth-strength">
                  <div className="auth-strength-bar">
                    <span style={{ width: `${strength.score}%`, background: strength.color }} />
                  </div>
                  <small style={{ color: strength.color }}>Sécurité : {strength.label}</small>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div className="auth-field">
                <label htmlFor="auth-confirm">Confirmer le mot de passe</label>
                <div className="auth-input-wrap">
                  <Lock size={16} />
                  <input
                    id="auth-confirm"
                    type={showPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Retapez votre mot de passe"
                    autoComplete="new-password"
                  />
                </div>
              </div>
            )}

            {mode === 'login' ? (
              <div className="auth-row-between">
                <label className="auth-check">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Rester connectée (30 jours)</span>
                </label>
                <button
                  type="button"
                  className="auth-demo-btn"
                  onClick={fillDemoCustomer}
                >
                  <Sparkles size={13} /> Compte démo cliente
                </button>
              </div>
            ) : (
              <label className="auth-check">
                <input
                  type="checkbox"
                  checked={acceptLegal}
                  onChange={(e) => setAcceptLegal(e.target.checked)}
                />
                <span>
                  J&apos;accepte les{' '}
                  <Link href="/cgv" className="link">
                    CGV
                  </Link>{' '}
                  et la{' '}
                  <Link href="/confidentialite" className="link">
                    politique de confidentialité
                  </Link>
                  .
                </span>
              </label>
            )}

            <button type="submit" className="btn btn-dark auth-submit" disabled={loading}>
              {loading
                ? 'Traitement…'
                : mode === 'login'
                  ? 'Accéder à mon espace'
                  : 'Créer mon compte'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="auth-foot">
            <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <ShieldCheck size={14} color="#2F6B5E" /> Session chiffrée HttpOnly sécurisée
            </span>
            <p className="muted" style={{ fontSize: 13 }}>
              {mode === 'login' ? (
                <>
                  Pas encore de compte ?{' '}
                  <Link href="/inscription" className="link" style={{ fontWeight: 600 }}>
                    Créer un compte
                  </Link>
                </>
              ) : (
                <>
                  Déjà cliente Rak Group ?{' '}
                  <Link href="/connexion" className="link" style={{ fontWeight: 600 }}>
                    Se connecter
                  </Link>
                </>
              )}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
