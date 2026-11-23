import { useCallback, useEffect, useRef, useState } from 'react';
import { apiPost } from './api';

const SESSION_STORAGE_KEY = 'rmdu_advisor_session_token';

export const INITIAL_CHIPS = [
  { label: 'Under ₹10,000', value: { budget_min: 0, budget_max: 10000 } },
  { label: '₹10,000–20,000', value: { budget_min: 10000, budget_max: 20000 } },
  { label: '₹20,000–30,000', value: { budget_min: 20000, budget_max: 30000 } },
  { label: '₹30,000–40,000', value: { budget_min: 30000, budget_max: 40000 } },
  { label: '₹40,000–50,000', value: { budget_min: 40000, budget_max: 50000 } },
  { label: 'Above ₹50,000', value: { budget_min: 50000, budget_max: null } },
  { label: 'Budget Killer', value: { category: 'budget' } },
  { label: 'Gaming Guru', value: { category: 'gaming' } },
  { label: 'Camera Champ', value: { category: 'camera' } },
  { label: 'Battery Boss', value: { category: 'battery' } },
  { label: 'G.O.A.T', value: { category: 'all-rounder' } },
];

const INITIAL_MESSAGE = {
  id: 'welcome-0',
  role: 'assistant',
  content: "Tell me your budget and what matters most. I'll pick from phones in our catalog.",
  chips: INITIAL_CHIPS,
  picks: [],
};

export function useAdvisorChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [status, setStatus] = useState('idle'); // 'idle' | 'sending' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [sessionToken, setSessionToken] = useState(() => {
    try {
      return sessionStorage.getItem(SESSION_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });

  const abortControllerRef = useRef(null);

  // Sync sessionToken to sessionStorage
  useEffect(() => {
    try {
      if (sessionToken) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, sessionToken);
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // sessionStorage unavailable
    }
  }, [sessionToken]);

  const cancelRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setStatus('idle');
    }
  }, []);

  const resetSession = useCallback(() => {
    cancelRequest();
    setSessionToken(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: "Tell me your budget and what matters most. I'll pick from phones in our catalog.",
        chips: INITIAL_CHIPS,
        picks: [],
      },
    ]);
    setStatus('idle');
    setErrorMessage(null);
  }, [cancelRequest]);

  const sendMessage = useCallback(
    async (text, uiFilters = null) => {
      const trimmed = (text || '').trim();
      if (!trimmed || status === 'sending') return;

      const userMsgId = `u-${Date.now()}`;
      const userMessage = {
        id: userMsgId,
        role: 'user',
        content: trimmed,
      };

      setMessages((prev) => [...prev, userMessage]);
      setStatus('sending');
      setErrorMessage(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const payload = {
          session_token: sessionToken || undefined,
          message: trimmed,
          ui_filters: uiFilters || undefined,
        };

        const res = await apiPost('/ai/advisor/chat', payload, {
          signal: controller.signal,
        });

        if (res.session_token && res.session_token !== sessionToken) {
          setSessionToken(res.session_token);
        }

        const assistantMsg = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply || '',
          picks: res.picks || [],
          chips: res.chips || [],
          needs: res.needs || null,
          degraded: res.degraded || false,
          no_match: res.no_match || false,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setStatus('idle');
      } catch (err) {
        if (err.name === 'AbortError') {
          setStatus('idle');
          return;
        }

        let fallbackReply = "The assistant isn't available right now. Browse by category instead.";
        let chips = [
          { label: 'Budget Killer', value: { category: 'budget' } },
          { label: 'Gaming Guru', value: { category: 'gaming' } },
          { label: 'Camera Champ', value: { category: 'camera' } },
        ];

        if (err.status === 429) {
          const waitSeconds = err.details?.retry_after || 60;
          fallbackReply = `You're sending messages quickly. Try again in ${waitSeconds} seconds.`;
          chips = [];
        } else if (err.code === 'advisor_disabled') {
          fallbackReply = 'The assistant is currently offline. Please explore our categories or catalog.';
        }

        setErrorMessage(fallbackReply);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: fallbackReply,
            picks: [],
            chips,
            isError: true,
          },
        ]);
        setStatus('idle');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [sessionToken, status]
  );

  const openChat = useCallback(() => setIsOpen(true), []);
  const closeChat = useCallback(() => {
    cancelRequest();
    setIsOpen(false);
  }, [cancelRequest]);
  const toggleChat = useCallback(() => {
    setIsOpen((prev) => {
      if (prev) cancelRequest();
      return !prev;
    });
  }, [cancelRequest]);

  return {
    isOpen,
    openChat,
    closeChat,
    toggleChat,
    messages,
    status,
    errorMessage,
    sendMessage,
    cancelRequest,
    resetSession,
  };
}
