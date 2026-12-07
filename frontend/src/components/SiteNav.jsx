/**
 * Universal Storefront Navigation Bar — Rolls-Royce luxury aesthetic.
 *
 * Mounted on all subpages (Category, Device, Search, NotFound) to provide
 * complete multi-destination navigation:
 * - Slide-out drawer with all categories and major destinations
 * - Quick "HOME" jump
 * - Clickable center logo
 * - "CATEGORIES" instant dropdown
 * - Direct "SEARCH" catalog shortcut
 */

import React, { useEffect, useRef, useState } from 'react';
import { Search, ChevronDown } from 'lucide-react';

import { categoryHref } from '../lib/api';
import { useApi } from '../lib/useApi';
import { useSiteSettings } from '../lib/useSiteSettings';
import { LogoSlicer } from './home/HomeChrome';
import logoImg from '/media/logo.png';
import logo2Img from '/media/logo_2_bg_fornav.png';

export default function SiteNav({ action }) {
  /* Menu entries after the categories, and the drawer note, are the `nav`
   * setting (Admin → Site content). */
  const { settings } = useSiteSettings();
  const nav = settings.nav || {};
  const extraLinks = Array.isArray(nav.links) ? nav.links : [];

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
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

  /* Prepare complete links for the slide-out drawer */
  const drawerLinks = [
    ...categories.map((cat) => ({
      label: cat.name,
      tag: cat.slug?.replace(/-/g, ' ') || 'Category',
      href: categoryHref(cat),
    })),
    ...extraLinks,
    { label: 'Account', tag: 'Profile & Alerts', href: '/account' },
  ];

  return (
    <>
      <header className={`category-nav${isScrolled ? ' scrolled' : ''}`}>
        {/* Left: Menu Drawer & Home */}
        <div className="site-nav-left">
          <button
            type="button"
            className="site-nav-btn site-nav-menu-btn"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open Navigation Menu"
            aria-expanded={isMenuOpen}
          >
            <span className="site-nav-hamburger" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="site-nav-btn-text">MENU</span>
          </button>

          <a href="/" className="site-nav-btn site-nav-home-btn" aria-label="Go to Homepage">
            HOME
          </a>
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
              <span>CATEGORIES</span>
              <ChevronDown size={11} className="site-nav-caret inline-block" aria-hidden="true" />
            </button>

            {isDropdownOpen && (
              <div className="site-nav-dropdown-panel" role="menu">
                {categories.map((cat) => (
                  <a
                    key={cat.id || cat.slug}
                    href={categoryHref(cat)}
                    className="site-nav-dropdown-link"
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
            SEARCH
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

      {/* Slide-out Navigation Drawer for Subpages */}
      <div
        className={`sidebar-overlay ${isMenuOpen ? 'open' : ''}`}
        id="subpage-overlay"
        onClick={() => setIsMenuOpen(false)}
        aria-hidden={!isMenuOpen}
      />

      <aside
        className={`sidebar ${isMenuOpen ? 'open' : ''}`}
        id="subpage-sidebar"
        role="dialog"
        aria-modal="true"
        aria-label="Site Navigation"
      >
        <div className="sidebar-header">
          <div className="sidebar-eyebrow">RMDU Navigation</div>
          <div
            className="close-btn"
            id="closeSubpageMenu"
            onClick={() => setIsMenuOpen(false)}
            role="button"
            tabIndex={0}
            aria-label="Close navigation"
          >
            <span className="close-icon">&#10005;</span>
            <span>Close</span>
          </div>
        </div>

        <ul className="sidebar-menu">
          {drawerLinks.map((item, index) => (
            <li key={item.label}>
              <a href={item.href} onClick={() => setIsMenuOpen(false)}>
                <span className="sidebar-item-meta">
                  {String(index + 1).padStart(2, '0')} • {item.tag}
                </span>
                <span className="sidebar-item-label">{item.label}</span>
              </a>
            </li>
          ))}
        </ul>

        {nav.drawer_note ? <div className="sidebar-footer-note">{nav.drawer_note}</div> : null}
      </aside>
    </>
  );
}
