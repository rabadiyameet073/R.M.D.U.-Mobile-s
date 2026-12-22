import React, { useEffect, useRef, useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import AdvisorMessage from './AdvisorMessage';
import RmduLoader from '../common/RmduLoader';
import { useAnimatedPresence } from '../../lib/useAnimatedPresence';
import '../../styles/advisor.css';

export default function AdvisorPanel({
  isOpen,
  onClose,
  messages,
  status,
  rankingMode = 'auto',
  onToggleRankingMode,
  sendMessage,
  cancelRequest,
  resetSession,
}) {
  const isManualRanking = rankingMode === 'manual';
  const [inputText, setInputText] = useState('');
  const { rendered, isClosing } = useAnimatedPresence(isOpen, 240);
  const messagesEndRef = useRef(null);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const isSending = status === 'sending';
  const charCount = inputText.length;
  const isNearLimit = charCount >= 400;

  // Follow the conversation, but leave the welcome message where it can be read.
  useEffect(() => {
    if (isOpen && messages.length > 1) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, status, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Handle ESC key and focus trapping
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isSending) {
          cancelRequest();
        }
        onClose();
      } else if (e.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || !focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSending, cancelRequest, onClose]);

  const handleSend = (e) => {
    e?.preventDefault();
    const text = inputText.trim();
    if (!text || isSending) return;
    setInputText('');
    sendMessage(text);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSelectChip = (label, chipValue) => {
    if (isSending) return;
    sendMessage(label, chipValue);
  };

  if (!rendered) return null;

  return (
    <div
      className={`advisor-backdrop${isClosing ? ' is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className={`advisor-panel${isClosing ? ' is-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="advisor-panel-title"
      >
        {/* Header */}
        <header className="advisor-header">
          <div className="advisor-header-info">
            <div>
              <h2 id="advisor-panel-title" className="advisor-title">
                RMDU Assistant
              </h2>
              <p className="advisor-subtitle">Phones from our catalog only</p>
            </div>
          </div>

          <div className="advisor-header-actions">
            <button
              type="button"
              className="advisor-header-btn"
              onClick={resetSession}
              title="Start a new conversation"
              aria-label="Start new chat"
            >
              New chat
            </button>
            <button
              type="button"
              className="advisor-header-close"
              onClick={onClose}
              title="Close assistant (Esc)"
              aria-label="Close assistant"
            >
              <X size={16} color="currentColor" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Manual vs Benchmark Score Ranking Toggle */}
        <div className="advisor-mode-bar">
          <span className="advisor-mode-caption">
            {isManualRanking ? 'Curated manual order' : 'Benchmark score order'}
          </span>
          <label
            className={`advisor-ranking-toggle${isManualRanking ? ' is-active' : ''}`}
            title={
              isManualRanking
                ? 'Using curated manual category ranks — untick for score-based ranking'
                : 'Using real benchmark scores — tick on for manual editorial order'
            }
          >
            <input
              type="checkbox"
              className="advisor-ranking-checkbox"
              checked={isManualRanking}
              disabled={isSending}
              onChange={(e) =>
                onToggleRankingMode?.(e.target.checked ? 'manual' : 'auto')
              }
            />
            <span className="advisor-ranking-box" aria-hidden="true">
              {isManualRanking ? (
                <Check size={10} color="currentColor" strokeWidth={2.6} aria-hidden="true" />
              ) : null}
            </span>
            <span>Manual Ranking</span>
          </label>
        </div>

        {/* Message Feed */}
        <div
          className="advisor-feed"
          role="region"
          aria-live="polite"
          aria-label="Conversation history"
        >
          {messages.map((msg) => (
            <AdvisorMessage
              key={msg.id}
              message={msg}
              onSelectChip={handleSelectChip}
              disabled={isSending}
            />
          ))}

          {isSending ? (
            <div className="advisor-message-wrapper is-assistant">
              <div className="advisor-bubble advisor-bubble--assistant">
                <RmduLoader variant="compact" size="sm" label="Consulting live catalog…" />
              </div>
            </div>
          ) : null}

          <div ref={messagesEndRef} />
        </div>

        {/* Composer */}
        <footer className="advisor-footer">
          <form className="advisor-composer" onSubmit={handleSend}>
            <div className="advisor-input-wrapper">
              <textarea
                ref={inputRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 500))}
                onKeyDown={handleInputKeyDown}
                placeholder="Ask about budget or category…"
                rows={1}
                maxLength={500}
                disabled={isSending}
                className="advisor-textarea"
                aria-label="Type your message"
              />
              {isNearLimit ? (
                <span className="advisor-char-counter" aria-live="polite">
                  {charCount}/500
                </span>
              ) : null}
            </div>

            <div className="advisor-composer-actions">
              {isSending ? (
                <button
                  type="button"
                  className="advisor-cancel-btn"
                  onClick={cancelRequest}
                  title="Cancel request"
                  aria-label="Cancel request"
                >
                  Cancel
                </button>
              ) : (
                <button
                  type="submit"
                  className="advisor-send-btn"
                  disabled={!inputText.trim()}
                  title="Send message (Enter)"
                  aria-label="Send message"
                >
                  <Send size={15} />
                </button>
              )}
            </div>
          </form>

          <p className="advisor-catalog-note">
            Recommendations come from the RMDU catalog. Confirm price in store.
          </p>
        </footer>
      </section>
    </div>
  );
}
