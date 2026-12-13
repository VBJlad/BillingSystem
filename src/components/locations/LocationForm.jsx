import React, { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import Modal from '../common/Modal';

export default function LocationForm({ open, onClose, onSubmit, initialData = null }) {
  const [form, setForm] = useState({
    location_name: '',
    description: '',
    address: '',
    sub_locations: [],
    remarks: '',
    status: 'Active',
  });
  const [subInput, setSubInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setSubInput('');
      if (initialData) {
        setForm({
          location_name: initialData.location_name || '',
          description: initialData.description || '',
          address: initialData.address || '',
          sub_locations: Array.isArray(initialData.sub_locations)
            ? initialData.sub_locations
            : [],
          remarks: initialData.remarks || '',
          status: initialData.status || 'Active',
        });
      } else {
        setForm({
          location_name: '',
          description: '',
          address: '',
          sub_locations: [],
          remarks: '',
          status: 'Active',
        });
      }
    }
  }, [open, initialData]);

  const handleAddSubLocation = () => {
    const parts = subInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setForm((prev) => {
      const existingLower = new Set(prev.sub_locations.map((s) => s.toLowerCase()));
      const additions = [];
      for (const p of parts) {
        if (!existingLower.has(p.toLowerCase())) {
          existingLower.add(p.toLowerCase());
          additions.push(p);
        }
      }
      return { ...prev, sub_locations: [...prev.sub_locations, ...additions] };
    });
    setSubInput('');
  };

  const handleRemoveSubLocation = (name) => {
    setForm((prev) => ({
      ...prev,
      sub_locations: prev.sub_locations.filter((s) => s !== name),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.location_name.trim()) {
      setError('Location name is required.');
      return;
    }
    if (!form.address.trim()) {
      setError('Address or coverage area is required.');
      return;
    }
    onSubmit(form);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Edit Location' : 'Add Location'}
      subtitle="Define a service coverage area to organize customers and track area issues."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Location Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.location_name}
            onChange={(e) => setForm({ ...form, location_name: e.target.value })}
            placeholder="e.g., Kaybagal South"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">Description</label>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Summary of residential or commercial coverage in this area..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Address or Coverage Area <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="e.g., Purok 1–4, Brgy. Kaybagal South, Tagaytay City"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        {/* Sub-locations (Purok / Zone / Street) */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Sub-Locations <span className="text-slate-400">(e.g., Purok 1, Purok 2, Zone A)</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={subInput}
              onChange={(e) => setSubInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubLocation();
                }
              }}
              placeholder="Type sub-location (comma-separated or one by one)..."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <button
              type="button"
              onClick={handleAddSubLocation}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          {form.sub_locations.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {form.sub_locations.map((sub) => (
                <span
                  key={sub}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800"
                >
                  {sub}
                  <button
                    type="button"
                    onClick={() => handleRemoveSubLocation(sub)}
                    aria-label={`Remove ${sub}`}
                    className="rounded p-0.5 text-blue-500 hover:bg-blue-100 hover:text-blue-800"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">Remarks</label>
          <input
            type="text"
            value={form.remarks}
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
            placeholder="e.g., Served by OLT Port 01, NAP Boxes KS-01 to KS-06"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
          >
            Save Location
          </button>
        </div>
      </form>
    </Modal>
  );
}
