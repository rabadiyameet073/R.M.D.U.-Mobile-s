/**
 * Account page — `/account`.
 *
 * Connects Supabase Auth (Google sign-in) to the existing `/me/*`, `/compare/history`,
 * and `/retail/cards` endpoints. When Supabase Auth is not configured in the
 * frontend build, it shows a clear setup state rather than inventing a user.
 */

import React, { useEffect, useState } from 'react';
import { Bell, LogIn, LogOut, Share2, Star, Trash2 } from 'lucide-react';

import DataState, { EmptyState } from './DataState';
import SiteNav from './SiteNav';
import HomeFooter from './home/HomeFooter';
import {
  apiDelete,
  apiPatch,
  apiPost,
  cardHref,
  compareHref,
  deviceHref,
  formatPrice,
} from '../lib/api';
import { useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';
import { useAuth } from '../lib/useAuth';
import { useSiteSettings } from '../lib/useSiteSettings';

const PRIORITIES = ['all-rounder', 'gaming', 'camera', 'battery', 'value'];
const OS_CHOICES = [
  ['any', 'Any OS'],
  ['android', 'Android'],
  ['ios', 'iOS'],
];

export default function AccountPage() {
  const { configured, user, loading: authLoading, error: authError, signInWithGoogle, signOut } =
    useAuth();
  const { settings } = useSiteSettings();
  const priorityOptions = Array.isArray(settings.priorities) && settings.priorities.length
    ? settings.priorities.map((p) => [p.id, p.label || p.id])
    : PRIORITIES.map((p) => [p, p]);

  useDocumentHead({
    title: 'Your account',
    description: 'Manage your saved preferences, price alerts, reviews, comparisons and retail cards.',
    path: '/account',
    noindex: true,
  });

  const signedIn = Boolean(user);
  const me = useApi('/me', { skip: !signedIn });
  const alerts = useApi('/me/price-alerts', { skip: !signedIn });
  const history = useApi('/me/phone-history', { skip: !signedIn });
  const reviews = useApi('/me/reviews', { skip: !signedIn });
  const comparisons = useApi('/compare/history', { params: { page: 1, page_size: 10 }, skip: !signedIn });
  const cards = useApi('/retail/cards', { skip: !signedIn });

  const [profile, setProfile] = useState({
    budget_min: 0,
    budget_max: 150000,
    primary_priority: 'all-rounder',
    secondary_priority: '',
    preferred_os: 'any',
    version: 1,
  });
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [authActionError, setAuthActionError] = useState(null);

  useEffect(() => {
    const p = me.data?.profile;
    if (!p) return;
    setProfile({
      budget_min: p.budget_min ?? 0,
      budget_max: p.budget_max ?? 150000,
      primary_priority: p.primary_priority || 'all-rounder',
      secondary_priority: p.secondary_priority || '',
      preferred_os: p.preferred_os || 'any',
      version: p.version ?? 1,
    });
  }, [me.data]);

  const handleSignIn = async () => {
    setAuthActionError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthActionError(err.message || 'Sign-in could not start.');
    }
  };

  const handleSignOut = async () => {
    setAuthActionError(null);
    try {
      await signOut();
      setStatusMsg({ tone: 'info', text: 'Signed out.' });
    } catch (err) {
      setAuthActionError(err.message || 'Sign-out failed.');
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const updated = await apiPatch('/me/profile', {
        budget_min: Number(profile.budget_min) || 0,
        budget_max: Number(profile.budget_max) || 150000,
        primary_priority: profile.primary_priority,
        secondary_priority: profile.secondary_priority || null,
        preferred_os: profile.preferred_os,
        version: profile.version,
      });
      setProfile((prev) => ({ ...prev, version: updated.version ?? prev.version + 1 }));
      setStatusMsg({ tone: 'ok', text: 'Preferences saved.' });
      me.refetch();
    } catch (err) {
      setStatusMsg({ tone: 'err', text: err.message || 'Could not save preferences.' });
    } finally {
      setSaving(false);
    }
  };

  const removeAlert = async (id) => {
    try {
      await apiDelete(`/me/price-alerts/${id}`);
      alerts.refetch();
      me.refetch();
    } catch (err) {
      setStatusMsg({ tone: 'err', text: err.message });
    }
  };

  const removeHistory = async (id) => {
    try {
      await apiDelete(`/me/phone-history/${id}`);
      history.refetch();
      me.refetch();
    } catch (err) {
      setStatusMsg({ tone: 'err', text: err.message });
    }
  };

  const removeCard = async (id) => {
    try {
      await apiDelete(`/retail/cards/${id}`);
      cards.refetch();
      me.refetch();
    } catch (err) {
      setStatusMsg({ tone: 'err', text: err.message });
    }
  };

  return (
    <div className="device-page">
      <SiteNav action={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }} />

      <div className="device-wrap">
        <header className="account-head">
          <div>
            <p className="device-head-brand">Storefront account</p>
            <h1 className="device-head-title">Your RMDU Profile</h1>
          </div>
          {signedIn ? (
            <button type="button" className="lux-btn-retail account-btn" onClick={handleSignOut}>
              <LogOut size={14} /> Sign out
            </button>
          ) : null}
        </header>

        {authError || authActionError ? (
          <div className="account-banner is-err" role="alert">
            {authActionError || authError.message}
          </div>
        ) : null}

        {statusMsg ? (
          <div className={`account-banner is-${statusMsg.tone}`} role="status">
            {statusMsg.text}
          </div>
        ) : null}

        {!configured ? (
          <div className="empty-state">
            <h2 className="empty-state-title">User sign-in is not configured yet.</h2>
            <p className="empty-state-hint">
              Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your
              frontend environment to enable Google sign-in, saved price alerts, and reviews.
            </p>
          </div>
        ) : authLoading ? (
          <div className="data-state" role="status">
            <p className="data-state-label">Checking your session…</p>
          </div>
        ) : !signedIn ? (
          <div className="empty-state">
            <h2 className="empty-state-title">Sign in to sync your phone shortlist</h2>
            <p className="empty-state-hint">
              Save budget preferences, track target price alerts, write device reviews, and share
              server-scored comparisons or shopkeeper cards.
            </p>
            <button type="button" className="button" onClick={handleSignIn}>
              <LogIn size={15} /> Continue with Google
            </button>
          </div>
        ) : (
          <DataState
            loading={me.loading}
            error={me.error}
            onRetry={me.refetch}
            errorLabel="Could not load your account."
          >
            {me.data ? (
              <div className="account-stack">
                <section className="device-panel">
                  <h2 className="device-panel-title">Taste profile & budget</h2>
                  <p className="data-state-label" style={{ marginBottom: '16px' }}>
                    Signed in as <strong>{me.data.user?.name}</strong> ({me.data.user?.email})
                  </p>

                  <form className="account-form" onSubmit={saveProfile}>
                    <label className="account-field">
                      <span>Minimum budget (INR)</span>
                      <input
                        type="number"
                        min="0"
                        value={profile.budget_min}
                        onChange={(e) => setProfile({ ...profile, budget_min: e.target.value })}
                      />
                    </label>

                    <label className="account-field">
                      <span>Maximum budget (INR)</span>
                      <input
                        type="number"
                        min="1"
                        value={profile.budget_max}
                        onChange={(e) => setProfile({ ...profile, budget_max: e.target.value })}
                      />
                    </label>

                    <label className="account-field">
                      <span>Primary priority</span>
                      <select
                        value={profile.primary_priority}
                        onChange={(e) => setProfile({ ...profile, primary_priority: e.target.value })}
                      >
                        {priorityOptions.map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="account-field">
                      <span>Secondary priority</span>
                      <select
                        value={profile.secondary_priority}
                        onChange={(e) => setProfile({ ...profile, secondary_priority: e.target.value })}
                      >
                        <option value="">None</option>
                        {priorityOptions.map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="account-field">
                      <span>Preferred OS</span>
                      <select
                        value={profile.preferred_os}
                        onChange={(e) => setProfile({ ...profile, preferred_os: e.target.value })}
                      >
                        {OS_CHOICES.map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="account-form-actions">
                      <button type="submit" className="button" disabled={saving}>
                        {saving ? 'Saving…' : 'Save preferences'}
                      </button>
                    </div>
                  </form>
                </section>

                <section className="device-panel">
                  <h2 className="device-panel-title">
                    <Bell size={14} className="inline-block mr-1.5" /> Price alerts
                  </h2>
                  <DataState loading={alerts.loading} error={alerts.error} onRetry={alerts.refetch}>
                    {alerts.data?.length ? (
                      <div className="account-list">
                        {alerts.data.map((alert) => (
                          <div key={alert.id} className="account-row">
                            <div>
                              <a href={deviceHref(alert.device || { id: alert.device_id })} className="account-row-title">
                                {alert.device?.name || alert.device_id}
                              </a>
                              <p className="account-row-meta">
                                Target {formatPrice(alert.target_price)}
                                {alert.device?.price ? ` · Current ${formatPrice(alert.device.price)}` : ''}
                                {alert.is_triggered ? ' · Triggered!' : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="lux-btn-retail"
                              onClick={() => removeAlert(alert.id)}
                              aria-label="Delete price alert"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState title="No price alerts yet" hint="Set a target price on any device page." />
                    )}
                  </DataState>
                </section>

                <section className="device-panel">
                  <h2 className="device-panel-title">
                    <Share2 size={14} className="inline-block mr-1.5" /> Saved comparisons
                  </h2>
                  <DataState loading={comparisons.loading} error={comparisons.error} onRetry={comparisons.refetch}>
                    {comparisons.data?.items?.length ? (
                      <div className="account-list">
                        {comparisons.data.items.map((session) => (
                          <div key={session.id} className="account-row">
                            <div>
                              <a href={compareHref(session.id)} className="account-row-title">
                                {(session.devices || []).map((d) => d.name).join(' vs ') || session.id}
                              </a>
                              <p className="account-row-meta">
                                {session.priority ? `Priority: ${session.priority}` : 'Saved comparison'}
                              </p>
                            </div>
                            <a href={compareHref(session.id)} className="lux-btn-view">
                              Open
                            </a>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState title="No saved comparisons" hint="Save a comparison from the comparison modal." />
                    )}
                  </DataState>
                </section>

                <section className="device-panel">
                  <h2 className="device-panel-title">Shopkeeper cards</h2>
                  <CardComposer
                    onCreated={() => {
                      cards.refetch();
                      me.refetch();
                      setStatusMsg({ tone: 'ok', text: 'Shopkeeper card created.' });
                    }}
                    onError={(err) => setStatusMsg({ tone: 'err', text: err.message })}
                  />
                  <DataState loading={cards.loading} error={cards.error} onRetry={cards.refetch}>
                    {cards.data?.length ? (
                      <div className="account-list">
                        {cards.data.map((card) => (
                          <div key={card.id} className="account-row">
                            <div>
                              <a href={cardHref(card.short_code)} className="account-row-title">
                                {card.short_code} — {card.device?.name || card.device_id}
                              </a>
                              <p className="account-row-meta">
                                {card.reason_summary} · {card.view_count} views
                                {card.is_expired ? ' · Expired' : ''}
                              </p>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <a href={cardHref(card.short_code)} className="lux-btn-view">
                                View
                              </a>
                              <button
                                type="button"
                                className="lux-btn-retail"
                                onClick={() => removeCard(card.id)}
                                aria-label="Delete card"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState title="No shopkeeper cards" hint="Create a shareable recommendation card above." />
                    )}
                  </DataState>
                </section>

                <section className="device-panel">
                  <h2 className="device-panel-title">
                    <Star size={14} className="inline-block mr-1.5" /> Your reviews & phone history
                  </h2>
                  <DataState loading={reviews.loading} error={reviews.error} onRetry={reviews.refetch}>
                    {reviews.data?.length ? (
                      <div className="account-list" style={{ marginBottom: '20px' }}>
                        {reviews.data.map((rev) => (
                          <div key={rev.id} className="account-row">
                            <div>
                              <a href={deviceHref({ id: rev.device_id })} className="account-row-title">
                                {rev.rating}/5 {rev.title ? `— ${rev.title}` : ''}
                              </a>
                              <p className="account-row-meta">
                                {rev.is_approved ? 'Published' : 'Pending moderation'} · {rev.helpful_votes} helpful
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </DataState>

                  <DataState loading={history.loading} error={history.error} onRetry={history.refetch}>
                    {history.data?.length ? (
                      <div className="account-list">
                        {history.data.map((item) => (
                          <div key={item.id} className="account-row">
                            <div>
                              <a href={deviceHref(item.device || { id: item.device_id })} className="account-row-title">
                                {item.device?.name || item.device_id}
                              </a>
                              <p className="account-row-meta">
                                {item.usage_years != null ? `Used ${item.usage_years} yr(s)` : 'Owned'}
                              </p>
                            </div>
                            <button
                              type="button"
                              className="lux-btn-retail"
                              onClick={() => removeHistory(item.id)}
                              aria-label="Remove from phone history"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyState title="No phone history recorded" />
                    )}
                  </DataState>
                </section>
              </div>
            ) : null}
          </DataState>
        )}
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}

function CardComposer({ onCreated, onError }) {
  const devices = useApi('/devices', { params: { page: 1, page_size: 50, sort: 'score_desc' } });
  const [deviceId, setDeviceId] = useState('');
  const [reason, setReason] = useState('');
  const [avoid, setAvoid] = useState('');
  const [budgetNote, setBudgetNote] = useState('');
  const [busy, setBusy] = useState(false);

  const items = devices.data?.items || [];

  const submit = async (event) => {
    event.preventDefault();
    if (!deviceId || reason.trim().length < 3) return;
    setBusy(true);
    try {
      await apiPost('/retail/cards', {
        device_id: deviceId,
        reason_summary: reason.trim(),
        avoid_summary: avoid.trim() || null,
        budget_note: budgetNote.trim() || null,
      });
      setReason('');
      setAvoid('');
      setBudgetNote('');
      onCreated();
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="account-form" style={{ marginBottom: '20px' }} onSubmit={submit}>
      <label className="account-field">
        <span>Phone</span>
        <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} required>
          <option value="">Select a phone…</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({formatPrice(item.price, item.currency)})
            </option>
          ))}
        </select>
      </label>

      <label className="account-field">
        <span>Budget note (optional)</span>
        <input
          type="text"
          maxLength={200}
          placeholder="Best under ₹30,000"
          value={budgetNote}
          onChange={(e) => setBudgetNote(e.target.value)}
        />
      </label>

      <label className="account-field account-field--wide">
        <span>Why buy</span>
        <input
          type="text"
          required
          minLength={3}
          maxLength={500}
          placeholder="Cleanest camera and OIS in this bracket."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>

      <label className="account-field account-field--wide">
        <span>Who should skip (optional)</span>
        <input
          type="text"
          maxLength={500}
          placeholder="Skip if you need wireless charging."
          value={avoid}
          onChange={(e) => setAvoid(e.target.value)}
        />
      </label>

      <div className="account-form-actions">
        <button type="submit" className="button" disabled={busy || !deviceId || reason.trim().length < 3}>
          {busy ? 'Creating…' : 'Create shareable card'}
        </button>
      </div>
    </form>
  );
}
