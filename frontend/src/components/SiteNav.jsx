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
import logoImg from '/media/logo.png';

const STATIC_LINKS = [
  { label: 'Search Catalog', tag: 'Full Index', href: '/search' },
  { label: 'Storefront', tag: 'Overview', href: '/' },
  { label: 'About Us', tag: 'Transparency', href: '/#trust' },
  { label: 'Exclusive Offers', tag: 'Curated Deals', href: '/#offers' },
  { label: 'Contact Support', tag: 'Inquiries', href: 'mailto:contact@rmdumobile.com' },
];

export default function SiteNav({ action }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  /* Fetch live categories from backend / database */
  const { data: apiCategories } = useApi('/categories');
  const categories = apiCategories || [
    { id: 'cat-budget-killer', name: 'Budget Killer', slug: 'budget-killer' },
    { id: 'cat-flagship-killer', name: 'Flagship Killer', slug: 'flagship-killer' },
    { id: 'cat-battery-monster', name: 'Battery Monster', slug: 'battery-monster' },
    { id: 'cat-camera-champ', name: 'Camera Champ', slug: 'camera-champ' },
    { id: 'cat-gaming-guru', name: 'Gaming Guru', slug: 'gaming-guru' },
  ];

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
    ...categories.map((cat, idx) => ({
      label: cat.name,
      tag: cat.slug?.replace(/-/g, ' ') || 'Category',
      href: categoryHref(cat),
    })),
    ...STATIC_LINKS,
  ];

  return (
    <>
      <header className="category-nav">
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

        {/* Center: Clickable RMDU Logo */}
        <div className="site-nav-center">
          <a href="/" className="site-nav-logo-link" aria-label="RMDU Mobiles Home">
            <img src={logoImg} alt="RMDU Mobiles" className="category-nav-logo" />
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

        <div className="sidebar-footer-note">
          Independent Mobile Intelligence · Zero Paid Influence
        </div>
      </aside>
    </>
  );
}
