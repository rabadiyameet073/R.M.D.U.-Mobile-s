/**
 * Site content (`GET /site/settings`): every editorial string, link, media URL,
 * budget band and priority label the storefront shows.
 *
 * The rows are edited in Admin → Site content; defaults live in one place on
 * the server (`backend/services/site_defaults.py`). Components read from here
 * and never carry their own copy, so there is no fallback text in the bundle:
 * while the settings load, a section renders without its text.
 *
 * The read goes through `useApi`, so every component shares one request and an
 * edit made in the admin panel reaches a page that is already open.
 */

import { primeApi, useApi } from './useApi';

const PATH = '/site/settings';
const NOTHING_YET = {}; // one identity, so effects do not re-run while loading

let primedWith = null;

/** Seed the cache from a payload that already carries settings (`/site/home`). */
export function primeSiteSettings(settings) {
  if (!settings || settings === primedWith) return;
  primedWith = settings;
  primeApi(PATH, { settings });
}

export function useSiteSettings({ skip = false } = {}) {
  const { data, loading, error } = useApi(PATH, { skip });
  return { settings: data?.settings || NOTHING_YET, loading, error };
}

/** The shared budget bands, with an "All" entry first when `withAll` is set. */
export function budgetTiers(settings, { withAll = false, allLabel = 'All Budgets' } = {}) {
  const tiers = Array.isArray(settings?.budget_tiers) ? settings.budget_tiers : [];
  return withAll ? [{ id: 'all', label: allLabel }, ...tiers] : tiers;
}
