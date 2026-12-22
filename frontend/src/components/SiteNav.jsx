/**
 * Universal Storefront Navigation Bar — Rolls-Royce luxury aesthetic.
 *
 * Mounted on all subpages (Category, Device, Search, NotFound) to provide
 * complete multi-destination navigation:
 * - Slide-out drawer with all categories and major destinations
 * - Clickable center logo
 * - "CATEGORIES" instant dropdown
 * - Direct "SEARCH" catalog shortcut
 */

import React, { useEffect, useRef, useState } from 'react';
import { Search, ChevronDown } from 'lucide-react';

import { categoryHref } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useAnimatedPresence } from '../lib/useAnimatedPresence';
import { useSiteSettings } from '../lib/useSiteSettings';
import { buildSidebarLinks, HomeSidebar, LogoSlicer } from './home/HomeChrome';
import logoImg from '/media/logo.png';
import logo2Img from '/media/logo_2_bg_fornav.png';

export default function SiteNav({ action }) {
  /* Menu entries hold only core categories + Home + Search, mirroring HomeSidebar */
  const { settings } = useSiteSettings();
  const nav = settings.nav || {};

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownPresence = useAnimatedPresence(isDropdownOpen, 210);
  const [isScrolled, setIsScrolled] = useState(
    () => typeof window !== 'undefined' && window.scrollY > 50,
  );
  const dropdownRef = useRef(null);

  /* Mirror the homepage sticky navbar threshold so the bar shrinks into
   * frosted glass and triggers the 5-slice logo morph identically everywhere. */
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Live categories only: while they load (or if the API is down) the menu
   * simply lists none, rather than links to pages that may not exist. */
  const { data: apiCategories } = useApi('/categories');
  const categories = apiCategories || [];

  /* Close dropdown when clicking outside */
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  /* Prepare minimal essential links for the slide-out drawer */
  const drawerLinks = buildSidebarLinks(categories, { includeHome: true });

  return (
    <>
      <header className={`category-nav${isScrolled ? ' scrolled' : ''}`}>
        {/* Left: menu drawer. The logo is the way home. */}
        <div className="site-nav-left">
          <button
            type="button"
            className="site-nav-btn site-nav-menu-btn"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open Navigation Menu"
            aria-expanded={isMenuOpen}
          >
            <span className="premium-hamburger" aria-hidden="true">
              <span className="line top" />
              <span className="line mid" />
              <span className="line bot" />
            </span>
            <span className="site-nav-btn-text">Menu</span>
          </button>
        </div>

        {/* Center: Clickable RMDU Animated Slice Logo */}
        <div className="site-nav-center">
          <a href="/" className="site-nav-logo-link" aria-label="RMDU Mobiles Home">
            <LogoSlicer logoImg={logoImg} logo2Img={logo2Img} />
          </a>
        </div>

        {/* Right: Categories Dropdown & Search */}
        <div className="site-nav-right">
          <div className="site-nav-dropdown-wrap" ref={dropdownRef}>
            <button
              type="button"
              className="site-nav-btn site-nav-dropdown-toggle"
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              aria-haspopup="true"
              aria-expanded={isDropdownOpen}
            >
              <span>Categories</span>
              <ChevronDown
                size={11}
                className={`site-nav-caret${isDropdownOpen ? ' is-open' : ''}`}
                aria-hidden="true"
              />
            </button>

            {dropdownPresence.rendered && (
              <div
                className={`site-nav-dropdown-panel${dropdownPresence.isClosing ? ' is-closing' : ''}`}
                role="menu"
              >
                {categories.map((cat, index) => (
                  <a
                    key={cat.id || cat.slug}
                    href={categoryHref(cat)}
                    className="site-nav-dropdown-link"
                    style={{ '--item-index': index }}
                    role="menuitem"
                    onClick={() => setIsDropdownOpen(false)}
                  >
                    <span className="dropdown-link-name">{cat.name}</span>
                    <span className="dropdown-link-tag">View</span>
                  </a>
                ))}
                <div className="site-nav-dropdown-divider" />
                <a
                  href="/search"
                  className="site-nav-dropdown-link site-nav-dropdown-search"
                  style={{ '--item-index': categories.length }}
                  role="menuitem"
                  onClick={() => setIsDropdownOpen(false)}
                >
                  <span className="dropdown-link-name">
                    <Search size={13} className="inline-block mr-1.5" /> All Phones
                  </span>
                  <span className="dropdown-link-tag">Catalog</span>
                </a>
              </div>
            )}
          </div>

          <a href="/search" className="site-nav-btn site-nav-search-btn" aria-label="Search Catalog">
            <Search size={17} strokeWidth={1.5} aria-hidden="true" />
            <span className="site-nav-btn-text">Search</span>
          </a>

          {action && action.href !== '/' && action.href !== '/search' ? (
            <a
              href={action.href}
              className="site-nav-btn site-nav-action-btn"
              aria-label={action.ariaLabel || action.label}
            >
              {action.label}
            </a>
          ) : null}
        </div>
      </header>

      {/* Shared architectural slide-out navigation drawer */}
      <HomeSidebar
        isMenuOpen={isMenuOpen}
        onToggle={() => setIsMenuOpen(false)}
        links={drawerLinks}
        note={nav.drawer_note}
        idPrefix="subpage"
      />
    </>
  );
}
