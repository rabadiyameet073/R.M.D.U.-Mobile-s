import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiPost } from './api';
import { budgetTiers, useSiteSettings } from './useSiteSettings';

const SESSION_STORAGE_KEY = 'rmdu_advisor_session_token';

/* The engine priority → the advisor's intent word (backend CATEGORY_TO_PRIORITY). */
const PRIORITY_TO_ADVISOR_CATEGORY = { value: 'budget' };

/** Category chips from the `priorities` setting. */
function categoryChips(settings) {
  const priorities = Array.isArray(settings.priorities) ? settings.priorities : [];
  return priorities
    .filter((entry) => entry && entry.id && entry.label)
    .map((entry) => ({
      label: entry.label,
      value: { category: PRIORITY_TO_ADVISOR_CATEGORY[entry.id] || entry.id },
    }));
}

/** Budget chips from the shared `budget_tiers` setting. */
function budgetChips(settings) {
  return budgetTiers(settings).map((tier) => ({
    label: tier.label,
    value: { budget_min: tier.min ?? 0, budget_max: tier.max ?? null },
  }));
}

export function useAdvisorChat() {
  const { settings } = useSiteSettings();
  const advisorCopy = settings.advisor || {};

  /* The welcome turn is derived from the settings on every render rather than
   * stored, so it fills in once they arrive. Only real turns are state. */
  const welcome = useMemo(
    () => ({
      id: 'welcome',
      role: 'assistant',
      content: advisorCopy.welcome || '',
      chips: [...budgetChips(settings), ...categoryChips(settings)],
      picks: [],
    }),
    [settings, advisorCopy.welcome]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [turns, setTurns] = useState([]);
  const [rankingMode, setRankingMode] = useState('auto');
  const messages = useMemo(() => [welcome, ...turns], [welcome, turns]);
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
    setTurns([]);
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

      setTurns((prev) => [...prev, userMessage]);
      setStatus('sending');
      setErrorMessage(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const payload = {
          session_token: sessionToken || undefined,
          message: trimmed,
          ui_filters: {
            ...(uiFilters || {}),
            ranking_mode: uiFilters?.ranking_mode || rankingMode,
          },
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

        setTurns((prev) => [...prev, assistantMsg]);
        setStatus('idle');
      } catch (err) {
        if (err.name === 'AbortError') {
          setStatus('idle');
          return;
        }

        let fallbackReply = advisorCopy.offline || "The assistant isn't available right now.";
        let chips = categoryChips(settings).slice(0, 3);

        if (err.status === 429) {
          const waitSeconds = err.details?.retry_after || 60;
          fallbackReply = `You're sending messages quickly. Try again in ${waitSeconds} seconds.`;
          chips = [];
        } else if (err.code === 'advisor_disabled') {
          fallbackReply = 'The assistant is currently offline. Please explore our categories or catalog.';
        }

        setErrorMessage(fallbackReply);
        setTurns((prev) => [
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
    [sessionToken, status, rankingMode, settings, advisorCopy.offline]
  );

  const toggleRankingMode = useCallback(
    async (nextMode) => {
      const normalized = nextMode === 'manual' ? 'manual' : 'auto';
      setRankingMode(normalized);
      if (status === 'sending') return;
      const lastUserTurn = [...turns].reverse().find((t) => t.role === 'user');
      const hasAssistantPicks = turns.some((t) => t.role === 'assistant' && t.picks?.length);
      if (!lastUserTurn || !hasAssistantPicks) return;

      cancelRequest();
      setStatus('sending');
      setErrorMessage(null);
      const controller = new AbortController();
      abortControllerRef.current = controller;
      try {
        const res = await apiPost(
          '/ai/advisor/chat',
          {
            session_token: sessionToken || undefined,
            message: lastUserTurn.content,
            ui_filters: { ranking_mode: normalized },
          },
          { signal: controller.signal },
        );
        if (res.session_token && res.session_token !== sessionToken) {
          setSessionToken(res.session_token);
        }
        setTurns((prev) => [
          ...prev,
          {
            id: `a-rank-${Date.now()}`,
            role: 'assistant',
            content: res.reply || '',
            picks: res.picks || [],
            chips: res.chips || [],
            needs: res.needs || null,
            degraded: res.degraded || false,
            no_match: res.no_match || false,
          },
        ]);
        setStatus('idle');
      } catch (err) {
        if (err.name === 'AbortError') {
          setStatus('idle');
          return;
        }
        setStatus('idle');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [status, turns, sessionToken, cancelRequest],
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
    rankingMode,
    toggleRankingMode,
    sendMessage,
    cancelRequest,
    resetSession,
  };
}
