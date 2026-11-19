import React from 'react';
import AdvisorPickCard from './AdvisorPickCard';
import AdvisorChips from './AdvisorChips';

export default function AdvisorMessage({ message, onSelectChip, disabled = false }) {
  if (!message) return null;

  const isUser = message.role === 'user';
  const hasPicks = Boolean(message.picks && message.picks.length > 0);
  const hasChips = Boolean(message.chips && message.chips.length > 0);

  return (
    <div className={`advisor-message-wrapper ${isUser ? 'is-user' : 'is-assistant'}`}>
      <div className={`advisor-bubble ${isUser ? 'advisor-bubble--user' : 'advisor-bubble--assistant'}`}>
        {message.content ? <p className="advisor-message-text">{message.content}</p> : null}

        {message.degraded ? (
          <span className="advisor-mode-tag" title="Answered directly from store catalog data">
            Quick catalog mode
          </span>
        ) : null}
      </div>

      {hasPicks ? (
        <div className="advisor-picks-list" aria-label="Recommended phone models">
          {message.picks.map((pick, i) => (
            <AdvisorPickCard key={pick.device?.slug || pick.device?.id || i} pick={pick} />
          ))}
        </div>
      ) : null}

      {hasChips ? (
        <div className="advisor-message-chips">
          <AdvisorChips chips={message.chips} onSelect={onSelectChip} disabled={disabled} />
        </div>
      ) : null}
    </div>
  );
}
