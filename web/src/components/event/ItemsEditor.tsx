import { useState } from 'react';
import { GA4_ITEM_PARAMETERS } from '@journey-map/shared';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

interface ItemData {
  [key: string]: string;
}

const MANDATORY_FIELDS = GA4_ITEM_PARAMETERS.filter((p) => p.required === true);
const OPTIONAL_FIELDS = GA4_ITEM_PARAMETERS.filter((p) => p.required !== true);

function fieldDef(name: string) {
  return GA4_ITEM_PARAMETERS.find((p) => p.name === name);
}

function parseItems(val: string): ItemData[] {
  try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; }
  catch { return []; }
}

function newItem(): ItemData {
  const item: ItemData = {};
  for (const f of MANDATORY_FIELDS) item[f.name] = '';
  return item;
}

export function ItemsEditor({ value, onChange }: Props) {
  const items = parseItems(value);
  const [expandedItem, setExpandedItem] = useState<number | null>(items.length > 0 ? 0 : null);
  const [showFieldPicker, setShowFieldPicker] = useState<number | null>(null);

  function update(newItems: ItemData[]) { onChange(JSON.stringify(newItems)); }

  function addItem() {
    const ni = [...items, newItem()];
    update(ni);
    setExpandedItem(ni.length - 1);
  }

  function removeItem(idx: number) {
    update(items.filter((_, i) => i !== idx));
    if (expandedItem === idx) setExpandedItem(null);
  }

  function setField(itemIdx: number, key: string, val: string) {
    const ni = [...items];
    ni[itemIdx] = { ...ni[itemIdx], [key]: val };
    update(ni);
  }

  function removeField(itemIdx: number, key: string) {
    const ni = [...items];
    const { [key]: _, ...rest } = ni[itemIdx];
    ni[itemIdx] = rest;
    update(ni);
  }

  function addField(itemIdx: number, fieldName: string) {
    const ni = [...items];
    ni[itemIdx] = { ...ni[itemIdx], [fieldName]: '' };
    update(ni);
    setShowFieldPicker(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-600">Items ({items.length})</span>
        <button type="button" onClick={addItem} className="text-xs text-blue-600 hover:text-blue-800">+ Add Item</button>
      </div>

      {items.length === 0 && (
        <p className="text-xs text-gray-400 italic">No items. Click "+ Add Item" to add one.</p>
      )}

      {items.map((item, itemIdx) => {
        const isExpanded = expandedItem === itemIdx;
        const fieldKeys = Object.keys(item);
        const unusedOptional = OPTIONAL_FIELDS.filter((f) => !fieldKeys.includes(f.name));

        return (
          <div key={itemIdx} className="border border-gray-200 rounded-lg bg-white overflow-hidden">
            {/* Header */}
            <button
              type="button"
              onClick={() => setExpandedItem(isExpanded ? null : itemIdx)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-500">Item {itemIdx + 1}</span>
                {item.item_id && <span className="font-mono text-xs text-gray-600">{item.item_id}</span>}
                {item.item_name && <span className="text-xs text-gray-400 truncate max-w-[140px]">{item.item_name}</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">{fieldKeys.length} fields</span>
                <span className="text-gray-400 text-xs">{isExpanded ? '▲' : '▼'}</span>
              </div>
            </button>

            {/* Expanded field list */}
            {isExpanded && (
              <div className="border-t border-gray-100">
                {/* Column header */}
                <div className="grid grid-cols-[120px_50px_60px_1fr] gap-1 px-3 py-1.5 bg-gray-50 text-[10px] font-semibold text-gray-500 uppercase">
                  <span>Name</span>
                  <span>Type</span>
                  <span>Required</span>
                  <span>Value</span>
                </div>

                {/* Field rows */}
                {fieldKeys.map((key) => {
                  const def = fieldDef(key);
                  const isMandatory = def?.required === true;

                  return (
                    <div key={key} className="group">
                      <div className="grid grid-cols-[120px_50px_60px_1fr] gap-1 items-center px-3 py-1.5 border-t border-gray-50 hover:bg-blue-50/30">
                        {/* Name */}
                        <span className="font-mono text-xs text-gray-700 truncate" title={def?.description || key}>{key}</span>

                        {/* Type */}
                        <span className={`text-[10px] px-1 py-0.5 rounded text-center ${
                          def?.type === 'number' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                        }`}>
                          {def?.type || 'string'}
                        </span>

                        {/* Required */}
                        {isMandatory ? (
                          <span className="text-[10px] text-red-600 font-semibold">Yes</span>
                        ) : (
                          <span className="text-[10px] text-gray-400">No</span>
                        )}

                        {/* Value + remove */}
                        <div className="flex items-center gap-1">
                          <input
                            value={item[key]}
                            onChange={(e) => setField(itemIdx, key, e.target.value)}
                            placeholder={def?.example_value || ''}
                            className="flex-1 border border-gray-200 rounded px-1.5 py-0.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-400"
                          />
                          {!isMandatory && (
                            <button
                              type="button"
                              onClick={() => removeField(itemIdx, key)}
                              className="text-red-400 hover:text-red-600 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Remove field"
                            >
                              &times;
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Description subtitle */}
                      {def?.description && (
                        <div className="px-3 pb-1 text-[10px] text-gray-400 -mt-0.5 ml-[120px]">{def.description}</div>
                      )}
                    </div>
                  );
                })}

                {/* Add optional field */}
                <div className="px-3 py-2 border-t border-gray-100">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowFieldPicker(showFieldPicker === itemIdx ? null : itemIdx)}
                      className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <span>+ Add optional field</span>
                      <span className="text-gray-400">({unusedOptional.length} available)</span>
                    </button>

                    {showFieldPicker === itemIdx && unusedOptional.length > 0 && (
                      <div className="absolute z-20 left-0 bottom-full mb-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-56 overflow-y-auto w-80">
                        <div className="px-3 py-1.5 bg-gray-50 text-[10px] font-semibold text-gray-500 uppercase sticky top-0">
                          Optional Item Fields
                        </div>
                        {unusedOptional.map((field) => (
                          <button
                            key={field.name}
                            type="button"
                            onClick={() => addField(itemIdx, field.name)}
                            className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex items-start gap-2 border-t border-gray-50"
                          >
                            <span className="font-mono text-xs text-gray-700 shrink-0 w-28">{field.name}</span>
                            <span className={`text-[10px] px-1 py-0.5 rounded shrink-0 ${
                              field.type === 'number' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                            }`}>{field.type}</span>
                            <span className="text-[10px] text-gray-400 truncate">{field.description}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end mt-2">
                    <button type="button" onClick={() => removeItem(itemIdx)} className="text-xs text-red-500 hover:text-red-700">
                      Remove item
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
