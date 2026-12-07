/**
 * Site content (`GET /site/settings`): every editorial string, link, media URL,
 * budget band and priority label the storefront shows.
 *
 * The rows are edited in Admin → Site content; defaults live in one place on
 * the server (`backend/services/site_defaults.py`). Components read from here
 * and never carry their own copy, so there is no fallback text in the bundle:
 * while the settings load, a section renders without its text.
 *
 * One request per page load, shared by every component that calls the hook.
 */

import { useEffect, useState } from 'react';

import { apiGet } from './api';

let cached = null; // the settings object, once loaded
let inflight = null; // the shared request while it is running

function load() {
  if (!inflight) {
    inflight = apiGet('/site/settings')
      .then((body) => {
        cached = body?.settings || {};
        return cached;
      })
      .catch((error) => {
        inflight = null; // let the next mount retry
        throw error;
      });
  }
  return inflight;
}

/** Seed the cache from a payload that already carries settings (`/site/home`). */
export function primeSiteSettings(settings) {
  if (settings && !cached) {
    cached = settings;
    inflight = Promise.resolve(settings);
  }
}

export function useSiteSettings({ skip = false } = {}) {
  const [state, setState] = useState(() => ({
    settings: cached || {},
    loading: !cached && !skip,
    error: null,
  }));

  useEffect(() => {
    if (skip) return undefined;
    if (cached) {
      setState({ settings: cached, loading: false, error: null });
      return undefined;
    }
    let active = true;
    load()
      .then((settings) => active && setState({ settings, loading: false, error: null }))
      .catch((error) => active && setState({ settings: {}, loading: false, error }));
    return () => {
      active = false;
    };
  }, [skip]);

  return state;
}

/** The shared budget bands, with an "All" entry first when `withAll` is set. */
export function budgetTiers(settings, { withAll = false, allLabel = 'All Budgets' } = {}) {
  const tiers = Array.isArray(settings?.budget_tiers) ? settings.budget_tiers : [];
  return withAll ? [{ id: 'all', label: allLabel }, ...tiers] : tiers;
}
