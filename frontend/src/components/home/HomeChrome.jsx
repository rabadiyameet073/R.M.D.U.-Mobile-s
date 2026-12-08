/**
 * Home-page chrome: the preloader, the custom cursor, the section dots, the
 * navbar and the slide-in menu.
 *
 * These are the parts of the home page that are not the page: they hold no data
 * and no state of their own, so they are separated from `Home.jsx` and driven
 * entirely by props. The animation lives in `Home.jsx` (one GSAP timeline for
 * the whole choreography) and reaches into these nodes by ref, which is why the
 * refs are passed down as ordinary props rather than through `forwardRef`:
 * keeping them explicit is what makes the "who owns which node" question
 * answerable by reading one file.
 */

import React from 'react';
import { categoryHref } from '../../lib/api';

/**
 * Shared essential links for the slide-out navigation drawer.
 * Excludes redundant landing/legal/support clutter so the drawer stays architectural.
 */
export function buildSidebarLinks(categories = [], { includeHome = false } = {}) {
  const categoryLinks = (Array.isArray(categories) ? categories : [])
    .slice(0, 6)
    .map((category) => ({
      label: category.name,
      href: categoryHref(category),
    }));
  return [
    ...(includeHome ? [{ label: 'Home', href: '/' }] : []),
    ...categoryLinks,
    { label: 'Search Catalog', href: '/search' },
  ];
}

export function Preloader({ containerRef, logoRef, barRef, tagRef, logoImg, tagline }) {
  return (
    <div className="preloader" id="preloader" ref={containerRef}>
      <img
        src={logoImg}
        alt="RMDU"
        width="500"
        height="500"
        className="preloader-logo-img"
        id="preloader-logo"
        ref={logoRef}
      />
      <div className="preloader-bar" id="preloader-bar" ref={barRef}></div>
      <p className="preloader-tagline" id="preloader-tagline" ref={tagRef}>
        {tagline}
      </p>
    </div>
  );
}

export function CustomCursor({ dotRef, ringRef }) {
  return (
    <>
      <div className="cursor-dot" id="cursor-dot" ref={dotRef}></div>
      <div className="cursor-ring" id="cursor-ring" ref={ringRef}></div>
    </>
  );
}

export function SectionDots({ containerRef, sections, onSelect }) {
  return (
    <ul className="rrmc-carousel-pagination" id="section-dots" ref={containerRef}>
      {sections.map((id, index) => (
        <li key={id} className="rrmc-carousel-nav-item">
          <button
            className={index === 0 ? 'active' : ''}
            onClick={() => onSelect(index)}
            aria-label={`Go to ${id} section`}
          />
        </li>
      ))}
    </ul>
  );
}

function LogoSlice({ index, image, variant }) {
  return (
    <div
      className={`logo-slice ${variant}-slice slice-${index}`}
      style={{
        clipPath: `inset(${index * 20}% 0 ${100 - (index + 1) * 20}% 0)`,
        backgroundImage: `url(${image})`,
      }}
    />
  );
}

export function LogoSlicer({ logoImg, logo2Img, containerRef }) {
  return (
    <div className="logo-slicer" ref={containerRef}>
      {[0, 1, 2, 3, 4].map((i) => (
        <LogoSlice key={`p-${i}`} index={i} image={logoImg} variant="primary" />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <LogoSlice key={`s-${i}`} index={i} image={logo2Img} variant="secondary" />
      ))}
    </div>
  );
}

export function HomeNavbar({
  headerRef,
  menuTextRef,
  navLogoImgRef,
  searchToggleRef,
  searchPanelRef,
  searchInputRef,
  logoImg,
  logo2Img,
  isMenuOpen,
  isSearchActive,
  searchQuery,
  onMenuToggle,
  onSearchToggle,
  onSearchSubmit,
  onQueryChange,
  onHome,
}) {
  return (
    <nav className={`rr-navbar ${isSearchActive ? 'search-active' : ''}`} id="navbar" ref={headerRef}>
      {/* Left: Menu */}
      <div className="nav-left" onClick={onMenuToggle} style={{ cursor: 'pointer' }}>
        <div className={`premium-hamburger ${isMenuOpen ? 'open' : ''}`}>
          <span className="line top"></span>
          <span className="line mid"></span>
          <span className="line bot"></span>
        </div>
        <span className="menu-text-wrapper">
          <span className="menu-text" ref={menuTextRef}>
            {isMenuOpen ? 'CLOSE' : 'MENU'}
          </span>
        </span>
      </div>

      {/* Center: Logos */}
      <div className="nav-center" style={{ cursor: 'pointer' }} onClick={onHome}>
        <LogoSlicer logoImg={logoImg} logo2Img={logo2Img} containerRef={navLogoImgRef} />
      </div>

      {/* Right: Animated Search */}
      <div className={`nav-right ${isSearchActive ? 'active' : ''}`}>
        <button
          type="button"
          className="search-toggle"
          onClick={onSearchToggle}
          aria-label={isSearchActive ? 'Close Search' : 'Open Search'}
          aria-expanded={isSearchActive}
          aria-controls="nav-search-panel"
          ref={searchToggleRef}
        >
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path
              d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              strokeLinecap="square"
            />
          </svg>
          <span className="search-label-switch" aria-hidden="true">
            <span className="search-label search-label-open">Search</span>
            <span className="search-label search-label-close">Close Search</span>
          </span>
        </button>
      </div>

      <div id="nav-search-panel" className={`nav-search-panel ${isSearchActive ? 'active' : ''}`} ref={searchPanelRef}>
        <form className="nav-search-form" onSubmit={onSearchSubmit}>
          <label htmlFor="nav-search-input" className="sr-only">
            Search phones
          </label>
          <input
            id="nav-search-input"
            className="nav-search-input"
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search by model, category, battery, camera..."
            autoComplete="off"
          />
          <button type="submit" className="nav-search-submit">
            Find
          </button>
        </form>
      </div>
    </nav>
  );
}

export function HomeSidebar({ isMenuOpen, onToggle, links, note, idPrefix = '' }) {
  return (
    <>
      <div
        className={`sidebar-overlay ${isMenuOpen ? 'open' : ''}`}
        id={idPrefix ? `${idPrefix}-overlay` : 'overlay'}
        onClick={onToggle}
        aria-hidden={!isMenuOpen}
      ></div>

      <aside
        className={`sidebar ${isMenuOpen ? 'open' : ''}`}
        id={idPrefix ? `${idPrefix}-sidebar` : 'sidebar'}
        role="dialog"
        aria-modal="true"
        aria-label="Site Navigation"
      >
        <div className="sidebar-header">
          <button
            type="button"
            className="close-btn"
            id={idPrefix ? `${idPrefix}-close` : 'closeMenu'}
            onClick={onToggle}
            aria-label="Close navigation"
          >
            <span className="close-icon" aria-hidden="true">&#10005;</span>
            <span>Close</span>
          </button>
          <div className="sidebar-eyebrow">RMDU Index</div>
        </div>

        <ul className="sidebar-menu">
          {links.map((item, index) => (
            <li key={`${item.href}-${item.label}`}>
              <a href={item.href} onClick={onToggle}>
                <span className="sidebar-item-left">
                  <span className="sidebar-item-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="sidebar-item-label">{item.label}</span>
                </span>
                <span className="sidebar-item-arrow" aria-hidden="true">
                  &rarr;
                </span>
              </a>
            </li>
          ))}
        </ul>

        {note ? <div className="sidebar-footer-note">{note}</div> : null}
      </aside>
    </>
  );
}
