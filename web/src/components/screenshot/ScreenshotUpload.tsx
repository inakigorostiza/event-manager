import { useRef, useState } from 'react';
import { api } from '../../api/client';

interface Props {
  url: string;
  onUpload: (url: string) => void;
  onRemove: () => void;
}

export function ScreenshotUpload({ url, onUpload, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const { url: uploadedUrl } = await api.uploadFile(file);
      onUpload(uploadedUrl);
    } catch {
      alert('Upload failed');
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">Screenshot</label>
      {url ? (
        <div className="relative inline-block">
          <img src={url} alt="Screenshot" className="max-h-40 rounded-lg border border-gray-200" />
          <button
            onClick={onRemove}
            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600"
          >
            &times;
          </button>
        </div>
      ) : (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => inputRef.current?.click()}
          className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-blue-400 transition-colors"
        >
          <p className="text-sm text-gray-500">
            {uploading ? 'Uploading...' : 'Drop image here or click to browse'}
          </p>
          <p className="text-xs text-gray-400 mt-1">PNG, JPEG, WebP — max 5MB</p>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
    </div>
  );
}
