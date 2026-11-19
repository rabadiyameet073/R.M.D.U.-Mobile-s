import React, { createContext, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'rmdu_compare_pinned';
const MAX_COMPARE_DEVICES = 4;

const CompareContext = createContext({
  pinned: [],
  isPinned: () => false,
  pinDevice: () => false,
  unpinDevice: () => {},
  togglePin: () => {},
  clearPinned: () => {},
  isCompareModalOpen: false,
  openCompareModal: () => {},
  closeCompareModal: () => {},
  notice: null,
});

export function CompareProvider({ children }) {
  const [pinned, setPinned] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pinned));
    } catch {
      // Ignore quota errors in private browsing
    }
  }, [pinned]);

  const showToast = (message) => {
    setNotice(message);
    setTimeout(() => {
      setNotice((current) => (current === message ? null : current));
    }, 3200);
  };

  const isPinned = (idOrSlug) => {
    if (!idOrSlug) return false;
    return pinned.some((item) => item.id === idOrSlug || item.slug === idOrSlug);
  };

  const pinDevice = (device) => {
    if (!device) return false;
    if (isPinned(device.id) || isPinned(device.slug)) return true;

    if (pinned.length >= MAX_COMPARE_DEVICES) {
      showToast('Maximum 4 devices can be compared simultaneously.');
      return false;
    }

    setPinned((current) => [...current, device]);
    showToast(`Added ${device.name} to comparison tray`);
    return true;
  };

  const unpinDevice = (idOrSlug) => {
    setPinned((current) => current.filter((item) => item.id !== idOrSlug && item.slug !== idOrSlug));
  };

  const togglePin = (device) => {
    if (!device) return;
    if (isPinned(device.id) || isPinned(device.slug)) {
      unpinDevice(device.id || device.slug);
    } else {
      pinDevice(device);
    }
  };

  const clearPinned = () => {
    setPinned([]);
  };

  return (
    <CompareContext.Provider
      value={{
        pinned,
        isPinned,
        pinDevice,
        unpinDevice,
        togglePin,
        clearPinned,
        isCompareModalOpen,
        openCompareModal: () => setIsCompareModalOpen(true),
        closeCompareModal: () => setIsCompareModalOpen(false),
        notice,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  return useContext(CompareContext);
}
