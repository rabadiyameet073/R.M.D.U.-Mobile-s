/**
 * Hero action button pair — solid primary anchor + transparent secondary quiz trigger.
 *
 * Shared by both Home and Category heroes so primary navigation and the lazy-loaded
 * AI Matchmaker quiz share one accessible markup structure, one chunk-split boundary,
 * and identical desktop/mobile proportions.
 */

import React, { Suspense, lazy, useState } from 'react';
import { Sparkles } from 'lucide-react';

const AiMatchmakerModal = lazy(() => import('../quiz/AiMatchmakerModal'));

export default function HeroActions({
  primaryHref,
  primaryLabel,
  quizLabel,
}) {
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [hasOpenedQuiz, setHasOpenedQuiz] = useState(false);

  if (!primaryLabel && !quizLabel) return null;

  const openQuiz = () => {
    setHasOpenedQuiz(true);
    setIsQuizOpen(true);
  };

  return (
    <>
      <div className="hero-actions">
        {primaryLabel ? (
          <a href={primaryHref || '#'} className="btn-cta magnetic-btn">
            <span>{primaryLabel}</span>
            <span className="arrow" aria-hidden="true">
              →
            </span>
          </a>
        ) : null}

        {quizLabel ? (
          <button type="button" onClick={openQuiz} className="btn-quiz-hero">
            <Sparkles size={14} color="currentColor" aria-hidden="true" />
            <span>{quizLabel}</span>
          </button>
        ) : null}
      </div>

      {hasOpenedQuiz ? (
        <Suspense fallback={null}>
          <AiMatchmakerModal isOpen={isQuizOpen} onClose={() => setIsQuizOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
