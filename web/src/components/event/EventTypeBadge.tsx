const COLORS: Record<string, string> = {
  ENHANCED_MEASUREMENT: 'bg-blue-100 text-blue-800',
  RECOMMENDED: 'bg-green-100 text-green-800',
  CUSTOM: 'bg-amber-100 text-amber-800',
};

const LABELS: Record<string, string> = {
  ENHANCED_MEASUREMENT: 'Enhanced',
  RECOMMENDED: 'Recommended',
  CUSTOM: 'Custom',
};

export function EventTypeBadge({ type }: { type: string }) {
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${COLORS[type] || 'bg-gray-100 text-gray-800'}`}>
      {LABELS[type] || type}
    </span>
  );
}
