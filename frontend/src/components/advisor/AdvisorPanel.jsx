import React, { useEffect, useRef, useState } from 'react';
import { X, Send } from 'lucide-react';
import AdvisorMessage from './AdvisorMessage';
import '../../styles/advisor.css';

export default function AdvisorPanel({
  isOpen,
  onClose,
  messages,
  status,
  sendMessage,
  cancelRequest,
  resetSession,
}) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const isSending = status === 'sending';
  const charCount = inputText.length;
  const isNearLimit = charCount >= 400;

  // Auto-scroll to bottom when messages update or status changes
  useEffect(() => {
    if (isOpen) {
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

  if (!isOpen) return null;

  return (
    <div
      className="advisor-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="advisor-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="advisor-panel-title"
      >
        {/* Header */}
        <header className="advisor-header">
          <div className="advisor-header-info">
            <span className="advisor-status-dot" aria-hidden="true" />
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
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Message Feed */}
        <div
          className="advisor-feed"
          data-lenis-prevent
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
                <div className="advisor-typing-indicator" aria-label="Assistant is searching catalog">
                  <span />
                  <span />
                  <span />
                </div>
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
