import React, { useRef } from 'react';
import { MessageSquare, X } from 'lucide-react';
import { useAdvisorChat } from '../../lib/useAdvisorChat';
import AdvisorPanel from './AdvisorPanel';
import '../../styles/advisor.css';

export default function AdvisorLauncher() {
  const launcherRef = useRef(null);
  const {
    isOpen,
    openChat,
    closeChat,
    messages,
    status,
    rankingMode,
    toggleRankingMode,
    sendMessage,
    cancelRequest,
    resetSession,
  } = useAdvisorChat();

  const handleOpen = () => {
    openChat();
  };

  const handleClose = () => {
    closeChat();
    launcherRef.current?.focus();
  };

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        className={`advisor-launcher-btn ${isOpen ? 'is-active' : ''}`}
        onClick={isOpen ? handleClose : handleOpen}
        aria-label={isOpen ? 'Close RMDU Assistant' : 'Open RMDU Assistant'}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="advisor-launcher-icon" aria-hidden="true">
          {isOpen ? <X size={16} /> : <MessageSquare size={16} />}
        </span>
        <span className="advisor-launcher-label">Ask RMDU</span>
      </button>

      <AdvisorPanel
        isOpen={isOpen}
        onClose={handleClose}
        messages={messages}
        status={status}
        rankingMode={rankingMode}
        onToggleRankingMode={toggleRankingMode}
        sendMessage={sendMessage}
        cancelRequest={cancelRequest}
        resetSession={resetSession}
      />
    </>
  );
}
