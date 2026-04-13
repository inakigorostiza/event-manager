import { useState } from 'react';
import { enforceSnakeCase } from '../../lib/snakeCase';
import { validateParameterName } from '@journey-map/shared';
import { ItemsEditor } from './ItemsEditor';

interface Parameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array';
  required: boolean | 'rec';
  example_value: string;
  description: string;
  isPII?: boolean;
}

interface Props {
  parameters: Parameter[];
  onChange: (params: Parameter[]) => void;
}

export function ParameterEditor({ parameters, onChange }: Props) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  function updateParam(idx: number, updates: Partial<Parameter>) {
    const next = [...parameters];
    next[idx] = { ...next[idx], ...updates };
    onChange(next);
  }

  function addParam() {
    onChange([
      ...parameters,
      { name: '', type: 'string', required: false, example_value: '', description: '' },
    ]);
    setExpandedIdx(parameters.length);
  }

  function removeParam(idx: number) {
    onChange(parameters.filter((_, i) => i !== idx));
    setExpandedIdx(null);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">Parameters</label>
        <button
          type="button"
          onClick={addParam}
          className="text-xs text-blue-600 hover:text-blue-800"
        >
          + Add parameter
        </button>
      </div>

      {parameters.length === 0 && (
        <p className="text-xs text-gray-400 italic">No parameters defined</p>
      )}

      {parameters.map((param, idx) => {
        const validation = param.name ? validateParameterName(param.name) : { valid: true };
        const isExpanded = expandedIdx === idx;

        return (
          <div key={idx} className="border border-gray-200 rounded-lg">
            <button
              type="button"
              onClick={() => setExpandedIdx(isExpanded ? null : idx)}
              className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-gray-50"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">{param.name || '(unnamed)'}</span>
                <span className="text-gray-400 text-xs">
                  {param.type === 'array' ? 'Array<Item>' : param.type}
                  {param.type === 'array' && (() => {
                    try { const arr = JSON.parse(param.example_value || '[]'); return Array.isArray(arr) ? ` (${arr.length})` : ''; } catch { return ''; }
                  })()}
                </span>
                {param.required === true && (
                  <span className="text-red-500 text-xs">required</span>
                )}
                {param.required === 'rec' && (
                  <span className="text-amber-500 text-xs">recommended</span>
                )}
                {param.isPII && (
                  <span className="text-red-500 text-xs" title="Contains Personal Identifiable Information">PII</span>
                )}
              </div>
              <span className="text-gray-400">{isExpanded ? '▲' : '▼'}</span>
            </button>

            {isExpanded && (
              <div className="px-3 pb-3 space-y-2 border-t border-gray-100">
                <div className="pt-2">
                  <label className="text-xs text-gray-500">Name</label>
                  <input
                    value={param.name}
                    onChange={(e) => updateParam(idx, { name: enforceSnakeCase(e.target.value) })}
                    className={`w-full border rounded px-2 py-1 text-sm font-mono ${
                      !validation.valid ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="parameter_name"
                  />
                  {!validation.valid && (
                    <p className="text-xs text-red-500 mt-0.5">{validation.error}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500">Type</label>
                    <select
                      value={param.type}
                      onChange={(e) => updateParam(idx, { type: e.target.value as any })}
                      className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                    >
                      <option value="string">string</option>
                      <option value="number">number</option>
                      <option value="boolean">boolean</option>
                      <option value="array">Array&lt;Item&gt;</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Required</label>
                    <select
                      value={String(param.required)}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateParam(idx, {
                          required: val === 'true' ? true : val === 'rec' ? 'rec' : false,
                        });
                      }}
                      className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                    >
                      <option value="false">Optional</option>
                      <option value="true">Required</option>
                      <option value="rec">Recommended</option>
                    </select>
                  </div>
                </div>

                {param.type === 'array' ? (
                  <ItemsEditor
                    value={param.example_value || '[]'}
                    onChange={(val) => updateParam(idx, { example_value: val })}
                  />
                ) : (
                  <div>
                    <label className="text-xs text-gray-500">Example value</label>
                    <input
                      value={param.example_value}
                      onChange={(e) => updateParam(idx, { example_value: e.target.value })}
                      className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs text-gray-500">Description</label>
                  <input
                    value={param.description}
                    onChange={(e) => updateParam(idx, { description: e.target.value })}
                    className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={param.isPII || false}
                    onChange={(e) => updateParam(idx, { isPII: e.target.checked })}
                    className="w-3.5 h-3.5 rounded border-gray-300 text-red-500 focus:ring-red-400"
                  />
                  <span className="text-xs text-gray-600">Contains PII</span>
                  <span className="text-[10px] text-gray-400">(Personal Identifiable Information)</span>
                </label>

                <button
                  type="button"
                  onClick={() => removeParam(idx)}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  Remove parameter
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
