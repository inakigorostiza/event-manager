import { useEffect } from 'react';
import { useJourneyStore } from '../../store/journeyStore';

export function Toast() {
  const message = useJourneyStore((s) => s.toastMessage);
  const hide = useJourneyStore((s) => s.hideToast);

  useEffect(() => {
    if (message) {
      const t = setTimeout(hide, 4000);
      return () => clearTimeout(t);
    }
  }, [message, hide]);

  if (!message) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-gray-900 text-white px-4 py-3 rounded-lg shadow-lg z-50 flex items-center gap-3">
      <span>{message}</span>
      <button onClick={hide} className="text-gray-400 hover:text-white">
        &times;
      </button>
    </div>
  );
}
