/**
 * Shared pager for the two list routes.
 *
 * The category page and the search page had byte-identical copies of this
 * markup, which is how two pagers drift into behaving differently. The labels
 * differ (a screen reader should hear "Category pages" or "Search pages"), the
 * behaviour does not.
 */
export default function Pager({ meta, page, onChange, label = 'Pages' }) {
  if (!meta || meta.total_pages <= 1) return null;
  return (
    <nav className="category-pager" aria-label={label}>
      <button type="button" disabled={page <= 1} onClick={() => onChange(Math.max(1, page - 1))}>
        Previous
      </button>
      <span className="category-pager-status">
        Page {meta.page} / {meta.total_pages}
      </span>
      <button type="button" disabled={!meta.has_next} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  );
}
