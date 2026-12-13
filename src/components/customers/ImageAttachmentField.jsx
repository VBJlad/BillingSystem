import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, RefreshCw } from 'lucide-react';

/**
 * Compresses an image file to a manageable Data URL (max 1000px) so localStorage
 * stays well within browser quota during frontend preview.
 */
function readAndCompressImage(file, maxDimension = 1000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        const { width, height } = img;
        let targetW = width;
        let targetH = height;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            targetW = maxDimension;
            targetH = Math.round((height / width) * maxDimension);
          } else {
            targetH = maxDimension;
            targetW = Math.round((width / height) * maxDimension);
          }
        }

        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          resolve(compressed);
        } catch {
          resolve(reader.result);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ImageAttachmentField({
  label,
  helperText,
  value,
  onChange,
}) {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');

    if (!file.type.startsWith('image/')) {
      setErr('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }

    setLoading(true);
    try {
      const dataUrl = await readAndCompressImage(file);
      onChange({
        name: file.name,
        dataUrl,
        uploadedAt: new Date().toISOString(),
      });
    } catch {
      setErr('Could not process the selected image.');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-slate-700">{label}</label>
        {value?.name && (
          <span className="max-w-36 truncate text-[11px] text-slate-400" title={value.name}>
            {value.name}
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {value?.dataUrl ? (
        <div className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <img
            src={value.dataUrl}
            alt={label}
            className="h-44 w-full object-cover"
          />
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
            >
              <RefreshCw className="h-3 w-3" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className="flex h-44 w-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 text-center transition hover:border-blue-400 hover:bg-blue-50/40 disabled:opacity-60"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-blue-700 shadow-xs ring-1 ring-slate-200">
            <ImagePlus className="h-5 w-5" />
          </div>
          <p className="mt-2.5 text-xs font-semibold text-slate-700">
            {loading ? 'Processing image...' : `Upload ${label}`}
          </p>
          {helperText && (
            <p className="mt-1 max-w-xs text-[11px] text-slate-400">{helperText}</p>
          )}
        </button>
      )}

      {err && <p className="text-[11px] font-medium text-rose-600">{err}</p>}
    </div>
  );
}
