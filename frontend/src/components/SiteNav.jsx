/**
 * The header strip shared by the category, device and search pages.
 *
 * Those three pages used to carry three hand-written copies of the same markup,
 * which is how a header drifts: a logo size change had to be made in three
 * places and was made in two. The centre element is the logo; the outside links
 * are props, because the device page offers "Search" where the other two offer
 * "Contact".
 *
 * Every `href` is a real path, not a hash: the router in `lib/router.js`
 * intercepts the click and the same URL works on a cold load.
 */

import React from 'react';
import logoImg from '/media/logo.png';

export default function SiteNav({ action }) {
  return (
    <header className="category-nav">
      <a href="/" className="category-back-link" aria-label="Back to homepage">
        Home
      </a>

      <img src={logoImg} alt="RMDU Mobile" className="category-nav-logo" />

      {action ? (
        <a
          href={action.href}
          className="category-back-link"
          aria-label={action.ariaLabel || action.label}
        >
          {action.label}
        </a>
      ) : (
        /* Keeps the logo centred when the page has no second link. */
        <span className="category-back-link" aria-hidden="true" />
      )}
    </header>
  );
}
