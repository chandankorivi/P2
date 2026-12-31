import React, { useEffect, useState } from 'react';
import {
  Plus,
  Wheat,
  Edit3,
  Archive,
  RotateCcw,
  MapPin,
  Calendar,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  CROP_OPTIONS,
  QUALITY_GRADES,
  formatINR,
  formatKg,
  formatLocation,
  formatShortDate,
} from '../../lib/constants';
import { CropThumbnail, EmptyState, LoadingState, LocationFields, Modal } from '../../components/UI';
import {
  BestMatchesPreview,
  LocalMarketPricesPanel,
  MandiPriceSuggestions,
  PreferredCitiesInput,
} from '../../components/CityTools';
import type { CropListing, LocationInfo } from '../../types';

interface CropFormState {
  cropName: string;
  availableQtyKg: string;
  expectedPricePerKg: string;
  location: LocationInfo;
  preferredCities: string[];
  preferredMandis: string[];
  qualityGrade: string;
  harvestDate: string;
  description: string;
}

export function FarmerCrops() {
  const { user, refreshUser, notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [crops, setCrops] = useState<CropListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'closed' | 'all'>('active');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState<CropListing | null>(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = (): CropFormState => ({
    cropName: CROP_OPTIONS[0],
    availableQtyKg: '',
    expectedPricePerKg: '',
    location: user?.location || { state: '', district: '', city: '' },
    preferredCities: user?.location?.city ? [user.location.city] : [],
    preferredMandis: [],
    qualityGrade: 'Grade A',
    harvestDate: '',
    description: '',
  });

  const [form, setForm] = useState<CropFormState>(emptyForm());

  const loadCrops = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ crops: CropListing[] }>('/api/farmer/crops');
      setCrops(data.crops);
    } catch (err: any) {
      notifyError(err.message || 'Could not load crop listings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCrops();
  }, []);

  const openAdd = () => {
    setEditingCrop(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (crop: CropListing) => {
    setEditingCrop(crop);
    setForm({
      cropName: crop.cropName,
      availableQtyKg: String(crop.availableQtyKg),
      expectedPricePerKg: String(crop.expectedPricePerKg),
      location: crop.location,
      preferredCities:
        crop.preferredCities && crop.preferredCities.length > 0
          ? crop.preferredCities
          : crop.location?.city
          ? [crop.location.city]
          : [],
      preferredMandis: crop.preferredMandis || [],
      qualityGrade: crop.qualityGrade || '',
      harvestDate: crop.harvestDate || '',
      description: crop.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        availableQtyKg: Number(form.availableQtyKg),
        expectedPricePerKg: Number(form.expectedPricePerKg),
      };
      if (editingCrop) {
        await apiRequest(`/api/farmer/crops/${editingCrop.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notifySuccess('Crop listing updated!');
      } else {
        await apiRequest('/api/farmer/crops', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifySuccess('New crop listing added!');
      }
      setModalOpen(false);
      await loadCrops();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Could not save crop listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseListing = async (crop: CropListing) => {
    try {
      await apiRequest(`/api/farmer/crops/${crop.id}/close`, { method: 'PATCH' });
      notifySuccess(`${crop.cropName} listing closed.`);
      await loadCrops();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Could not close listing.');
    }
  };

  const handleReopenListing = async (crop: CropListing) => {
    try {
      await apiRequest(`/api/farmer/crops/${crop.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'active' }),
      });
      notifySuccess(`${crop.cropName} listing reopened.`);
      await loadCrops();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Increase quantity above 0 kg to reopen this listing.');
    }
  };

  const visibleCrops = crops.filter((c) => (tab === 'all' ? true : c.status === tab));
  const activeCount = crops.filter((c) => c.status === 'active').length;
  const closedCount = crops.filter((c) => c.status === 'closed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.myCropsTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.myCropsSubtitle}</p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-5 w-5" />
          {t.addNewCrop}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {[
          { key: 'active', label: `Active (${activeCount})` },
          { key: 'closed', label: `Closed (${closedCount})` },
          { key: 'all', label: `All (${crops.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              tab === t.key
                ? 'border-green-700 text-green-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading your crops..." />
      ) : visibleCrops.length === 0 ? (
        <EmptyState
          icon={<Wheat className="h-7 w-7" />}
          title={tab === 'closed' ? 'No closed listings' : 'No crop listings yet'}
          description={
            tab === 'closed'
              ? 'Listings you close or sell out completely will appear here.'
              : 'Publish your first crop with quantity in kg and expected price per kg.'
          }
          action={
            <button onClick={openAdd} className="btn-primary">
              <Plus className="h-4 w-4" />
              Add New Crop
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleCrops.map((crop) => (
            <div key={crop.id} className="card-surface p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={crop.cropName} size="md" />
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-slate-900 truncate">
                      {cropLabel(crop.cropName)}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {formatLocation(crop.location)}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                    crop.status === 'active'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {crop.status === 'active' ? 'Active' : 'Closed'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-green-50/60 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">Available</p>
                  <p className="font-bold text-slate-900">{formatKg(crop.availableQtyKg)}</p>
                  {crop.originalQtyKg && crop.originalQtyKg > crop.availableQtyKg && (
                    <p className="text-[10px] text-slate-500">of {formatKg(crop.originalQtyKg)}</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Expected Price</p>
                  <p className="font-bold text-green-800">
                    {formatINR(crop.expectedPricePerKg)}/kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Quality</p>
                  <p className="font-semibold text-slate-800">
                    {crop.qualityGrade || 'Standard'}
                  </p>
                </div>
              </div>

              {crop.harvestDate && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Harvest / Available: {formatShortDate(crop.harvestDate)}
                </p>
              )}

              {crop.preferredCities && crop.preferredCities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Preferred Cities:</span>
                  {crop.preferredCities.map((city) => (
                    <span
                      key={city}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-green-900"
                    >
                      {city}
                    </span>
                  ))}
                </div>
              )}

              {crop.preferredMandis && crop.preferredMandis.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Priority Mandis:</span>
                  {crop.preferredMandis.map((m, idx) => (
                    <span
                      key={m}
                      className="rounded-full bg-green-800 text-white px-2.5 py-0.5 font-semibold"
                    >
                      #{idx + 1} {m}
                    </span>
                  ))}
                </div>
              )}

              {crop.localMarketPrices && crop.localMarketPrices.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5 text-[11px] text-amber-950">
                  <span className="font-semibold">Local Rates:</span>
                  {crop.localMarketPrices.slice(0, 3).map((lp) => (
                    <span key={lp.city} className="font-medium">
                      {lp.city}: <strong>{formatINR(lp.pricePerKg)}/kg</strong>
                    </span>
                  ))}
                </div>
              )}

              <BestMatchesPreview
                matches={crop.bestMatches}
                role="farmer"
                cropName={crop.cropName}
              />

              {crop.description && (
                <p className="text-sm text-slate-600 leading-relaxed">{crop.description}</p>
              )}

              <div className="flex flex-wrap gap-2 pt-1 mt-auto">
                <button onClick={() => openEdit(crop)} className="btn-secondary !py-2 text-sm">
                  <Edit3 className="h-4 w-4" />
                  Edit / Update Qty
                </button>
                {crop.status === 'active' ? (
                  <button
                    onClick={() => handleCloseListing(crop)}
                    className="btn-danger !py-2 text-sm"
                  >
                    <Archive className="h-4 w-4" />
                    Close Listing
                  </button>
                ) : (
                  <button
                    onClick={() => handleReopenListing(crop)}
                    className="btn-secondary !py-2 text-sm"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reopen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCrop ? `Edit ${editingCrop.cropName}` : 'Add New Crop Listing'}
        subtitle="Use clear units: quantity in kilograms (kg) and price in ₹/kg."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Crop Name <span className="text-rose-500">*</span>
              </label>
              <input
                list="farmer-crop-options"
                className="input-field"
                value={form.cropName}
                onChange={(e) => setForm({ ...form, cropName: e.target.value })}
                required
              />
              <datalist id="farmer-crop-options">
                {CROP_OPTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Quality / Grade (Optional)
              </label>
              <select
                className="input-field"
                value={form.qualityGrade}
                onChange={(e) => setForm({ ...form, qualityGrade: e.target.value })}
              >
                <option value="">Not specified</option>
                {QUALITY_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Available Quantity (kg) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={editingCrop ? 0 : 1}
                className="input-field"
                value={form.availableQtyKg}
                onChange={(e) => setForm({ ...form, availableQtyKg: e.target.value })}
                placeholder="e.g. 500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Expected Price (₹/kg) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                className="input-field"
                value={form.expectedPricePerKg}
                onChange={(e) => setForm({ ...form, expectedPricePerKg: e.target.value })}
                placeholder="e.g. 24"
                required
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-800 mb-2">Crop Location</p>
            <LocationFields
              value={form.location}
              onChange={(loc) => setForm({ ...form, location: loc })}
            />
          </div>

          <PreferredCitiesInput
            value={form.preferredCities}
            onChange={(next) => setForm({ ...form, preferredCities: next })}
            defaultCity={form.location.city || user?.location?.city}
          />

          <LocalMarketPricesPanel
            cropName={form.cropName}
            cities={
              form.preferredCities.length > 0
                ? form.preferredCities
                : [form.location.city || user?.location?.city || ''].filter(Boolean)
            }
          />

          <MandiPriceSuggestions
            cropName={form.cropName}
            targetPrice={form.expectedPricePerKg}
            role="farmer"
            preferredCities={form.preferredCities}
            onChangePreferredCities={(next) => setForm({ ...form, preferredCities: next })}
            prioritizedMandis={form.preferredMandis}
            onChangePrioritizedMandis={(next) => setForm({ ...form, preferredMandis: next })}
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Harvest / Availability Date (Optional)
            </label>
            <input
              type="date"
              className="input-field"
              value={form.harvestDate}
              onChange={(e) => setForm({ ...form, harvestDate: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Additional Description (Optional)
            </label>
            <textarea
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Variety, packing type, moisture level, pickup notes..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingCrop ? 'Save Changes' : 'Publish Crop'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
