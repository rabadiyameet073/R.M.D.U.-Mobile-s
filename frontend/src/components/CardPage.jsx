/**
 * Public shopkeeper / retail recommendation card — `/card/<code>`.
 *
 * Fetches `GET /retail/cards/{short_code}` (increments view count atomically on
 * the backend) and presents the curatorial recommendation + full phone link.
 */

import React from 'react';
import { Eye, ExternalLink } from 'lucide-react';

import DataState, { EmptyState } from './DataState';
import SiteNav from './SiteNav';
import HomeFooter from './home/HomeFooter';
import { deviceHref, formatPrice } from '../lib/api';
import { useDocumentHead } from '../lib/head';
import { useApi } from '../lib/useApi';

export default function CardPage({ code }) {
  const { data, error, loading, refetch } = useApi(
    code ? `/retail/cards/${encodeURIComponent(code)}` : null,
    { skip: !code },
  );

  const device = data?.device;

  useDocumentHead({
    title: device ? `${device.name} — Shopkeeper Card` : 'Shopkeeper recommendation card',
    description: data?.reason_summary || 'Curated smartphone recommendation card from RMDU Mobiles.',
    path: `/card/${encodeURIComponent(code || '')}`,
    image: device?.image_url || undefined,
    noindex: !data || error?.code === 'card_not_found',
  });

  const notFound = !code || error?.code === 'card_not_found';

  return (
    <div className="device-page">
      <SiteNav action={{ label: 'Search', href: '/search', ariaLabel: 'Search the catalog' }} />

      <div className="device-wrap">
        {notFound ? (
          <EmptyState
            title="Card not found."
            hint={`No shopkeeper card matches "${code || ''}". Check the short code and try again.`}
          />
        ) : (
          <DataState
            loading={loading}
            error={error}
            onRetry={refetch}
            errorLabel="Could not load this recommendation card."
          >
            {data ? (
              <article className="retail-card-shell">
                <div className="retail-card-meta">
                  <span className="device-head-brand">Card {data.short_code}</span>
                  <span className="account-row-meta">
                    <Eye size={13} className="inline-block mr-1" /> {data.view_count} views
                    {data.is_expired ? ' · Expired' : ''}
                  </span>
                </div>

                {device ? (
                  <div className="retail-card-device">
                    {device.image_url ? (
                      <img src={device.image_url} alt={device.name} className="retail-card-img" />
                    ) : null}
                    <div>
                      <p className="device-head-brand">{device.brand?.name || 'Smartphone'}</p>
                      <h1 className="device-head-title">{device.name}</h1>
                      <p className="device-head-price">{formatPrice(device.price, device.currency)}</p>
                      {data.budget_note ? <p className="account-row-meta">{data.budget_note}</p> : null}
                    </div>
                  </div>
                ) : null}

                <div className="device-panel">
                  <h2 className="device-panel-title">Why recommended</h2>
                  <p className="data-state-message" style={{ textAlign: 'left', fontSize: '0.95rem' }}>
                    {data.reason_summary}
                  </p>
                </div>

                {data.avoid_summary ? (
                  <div className="device-panel">
                    <h2 className="device-panel-title">Who should skip</h2>
                    <p className="data-state-message" style={{ textAlign: 'left', fontSize: '0.92rem' }}>
                      {data.avoid_summary}
                    </p>
                  </div>
                ) : null}

                {device ? (
                  <div style={{ marginTop: '24px' }}>
                    <a href={deviceHref(device)} className="button">
                      View full specifications <ExternalLink size={14} />
                    </a>
                  </div>
                ) : null}
              </article>
            ) : null}
          </DataState>
        )}
      </div>
      <HomeFooter showFeatures={false} />
    </div>
  );
}
