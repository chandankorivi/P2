import React, { useEffect, useState } from 'react';
import {
  Plus,
  ClipboardList,
  Edit3,
  Archive,
  RotateCcw,
  MapPin,
  Calendar,
  Trash2,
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
import {
  CropThumbnail,
  EmptyState,
  LoadingState,
  LocationFields,
  Modal,
  RequirementItemsPills,
} from '../../components/UI';
import {
  BestMatchesPreview,
  LocalMarketPricesPanel,
  MandiPriceSuggestions,
  PreferredCitiesInput,
} from '../../components/CityTools';
import type { BuyerRequirement, LocationInfo } from '../../types';

interface ItemDraft {
  cropName: string;
  requiredQtyKg: string;
  offeredPricePerKg: string;
}

interface ReqFormState {
  isMulti: boolean;
  cropName: string;
  requiredQtyKg: string;
  offeredPricePerKg: string;
  items: ItemDraft[];
  location: LocationInfo;
  preferredCities: string[];
  preferredMandis: string[];
  qualityRequirements: string;
  deliveryDate: string;
  description: string;
}

export function BuyerRequirements() {
  const { user, refreshUser, notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [requirements, setRequirements] = useState<BuyerRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'closed' | 'all'>('active');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BuyerRequirement | null>(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = (): ReqFormState => ({
    isMulti: false,
    cropName: CROP_OPTIONS[0],
    requiredQtyKg: '',
    offeredPricePerKg: '',
    items: [
      { cropName: 'Onions', requiredQtyKg: '50', offeredPricePerKg: '29' },
      { cropName: 'Tomatoes', requiredQtyKg: '60', offeredPricePerKg: '25' },
    ],
    location: user?.location || { state: '', district: '', city: '' },
    preferredCities: user?.location?.city ? [user.location.city] : [],
    preferredMandis: [],
    qualityRequirements: 'Grade A',
    deliveryDate: '',
    description: '',
  });

  const [form, setForm] = useState<ReqFormState>(emptyForm());

  const loadReqs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ requirements: BuyerRequirement[] }>(
        '/api/buyer/requirements'
      );
      setRequirements(data.requirements);
    } catch (err: any) {
      notifyError(err.message || 'Could not load requirements.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReqs();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (item: BuyerRequirement) => {
    setEditing(item);
    setForm({
      isMulti: Boolean(item.items && item.items.length > 1),
      cropName: item.cropName,
      requiredQtyKg: String(item.requiredQtyKg),
      offeredPricePerKg: String(item.offeredPricePerKg),
      items:
        item.items && item.items.length > 0
          ? item.items.map((it) => ({
              cropName: it.cropName,
              requiredQtyKg: String(it.requiredQtyKg),
              offeredPricePerKg: String(it.offeredPricePerKg),
            }))
          : [{ cropName: item.cropName, requiredQtyKg: String(item.requiredQtyKg), offeredPricePerKg: String(item.offeredPricePerKg) }],
      location: item.location,
      preferredCities:
        item.preferredCities && item.preferredCities.length > 0
          ? item.preferredCities
          : item.location?.city
          ? [item.location.city]
          : [],
      preferredMandis: item.preferredMandis || [],
      qualityRequirements: item.qualityRequirements || '',
      deliveryDate: item.deliveryDate || '',
      description: item.description || '',
    });
    setModalOpen(true);
  };

  const updateItem = (idx: number, patch: Partial<ItemDraft>) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const addItemRow = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { cropName: CROP_OPTIONS[2], requiredQtyKg: '', offeredPricePerKg: '' }],
    }));
  };

  const removeItemRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload: any;
      if (form.isMulti && !editing) {
        const cleanItems = form.items
          .filter((it) => it.cropName.trim() && Number(it.requiredQtyKg) > 0)
          .map((it) => ({
            cropName: it.cropName.trim(),
            requiredQtyKg: Number(it.requiredQtyKg),
            offeredPricePerKg: Number(it.offeredPricePerKg) || 25,
          }));
        if (cleanItems.length < 2) {
          notifyError('Please add at least 2 crops with valid kg quantities for a list requirement.');
          setSaving(false);
          return;
        }
        payload = {
          items: cleanItems,
          location: form.location,
          preferredCities: form.preferredCities,
          preferredMandis: form.preferredMandis,
          qualityRequirements: form.qualityRequirements,
          deliveryDate: form.deliveryDate,
          description: form.description,
        };
      } else {
        payload = {
          cropName: form.cropName,
          requiredQtyKg: Number(form.requiredQtyKg),
          offeredPricePerKg: Number(form.offeredPricePerKg),
          location: form.location,
          preferredCities: form.preferredCities,
          preferredMandis: form.preferredMandis,
          qualityRequirements: form.qualityRequirements,
          deliveryDate: form.deliveryDate,
          description: form.description,
        };
      }

      if (editing) {
        await apiRequest(`/api/buyer/requirements/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notifySuccess('Requirement updated!');
      } else {
        await apiRequest('/api/buyer/requirements', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notifySuccess('New purchasing requirement published!');
      }
      setModalOpen(false);
      await loadReqs();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Could not save requirement.');
    } finally {
      setSaving(false);
    }
  };

  const closeReq = async (item: BuyerRequirement) => {
    try {
      await apiRequest(`/api/buyer/requirements/${item.id}/close`, { method: 'PATCH' });
      notifySuccess(`${item.cropName} requirement closed.`);
      await loadReqs();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Could not close requirement.');
    }
  };

  const reopenReq = async (item: BuyerRequirement) => {
    try {
      await apiRequest(`/api/buyer/requirements/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'active' }),
      });
      notifySuccess(`${item.cropName} requirement reopened.`);
      await loadReqs();
      await refreshUser();
    } catch (err: any) {
      notifyError(err.message || 'Increase quantity above 0 kg before reopening.');
    }
  };

  const visible = requirements.filter((r) => (tab === 'all' ? true : r.status === tab));
  const activeCount = requirements.filter((r) => r.status === 'active').length;
  const closedCount = requirements.filter((r) => r.status === 'closed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.myRequirementsTitle}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.myRequirementsSubtitle}</p>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus className="h-5 w-5" />
          {t.createRequirement}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {[
          { key: 'active', label: `Active (${activeCount})` },
          { key: 'closed', label: `Closed / Fulfilled (${closedCount})` },
          { key: 'all', label: `All (${requirements.length})` },
        ].map((tItem) => (
          <button
            key={tItem.key}
            onClick={() => setTab(tItem.key as any)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              tab === tItem.key
                ? 'border-green-700 text-green-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tItem.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading your requirements..." />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-7 w-7" />}
          title={tab === 'closed' ? 'No closed requirements' : 'No requirements published yet'}
          description={
            tab === 'closed'
              ? 'Fulfilled or closed requirements appear here.'
              : 'Post a single crop or a combined vegetable list (e.g., 50 kg Onions + 60 kg Tomatoes).'
          }
          action={
            <button onClick={openAdd} className="btn-primary">
              <Plus className="h-4 w-4" />
              {t.createRequirement}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((r) => (
            <div key={r.id} className="card-surface p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={r.cropName} items={r.items} size="md" />
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-slate-900 truncate">
                      {cropLabel(r.cropName)}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {formatLocation(r.location)}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border shrink-0 ${
                    r.status === 'active'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {r.status === 'active' ? 'Active' : 'Closed'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-green-50/60 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">{t.requiredQty}</p>
                  <p className="font-bold text-slate-900">{formatKg(r.requiredQtyKg)}</p>
                  {r.originalQtyKg && r.originalQtyKg > r.requiredQtyKg && (
                    <p className="text-[10px] text-slate-500">of {formatKg(r.originalQtyKg)}</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.offeredPrice}</p>
                  <p className="font-bold text-green-800">{formatINR(r.offeredPricePerKg)}/kg</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.quality}</p>
                  <p className="font-semibold text-slate-800">
                    {r.qualityRequirements || 'Any grade'}
                  </p>
                </div>
              </div>

              {r.items && r.items.length > 1 && <RequirementItemsPills items={r.items} />}

              {r.preferredCities && r.preferredCities.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Preferred Cities:</span>
                  {r.preferredCities.map((city) => (
                    <span
                      key={city}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-green-900"
                    >
                      {city}
                    </span>
                  ))}
                </div>
              )}

              {r.preferredMandis && r.preferredMandis.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-medium">Priority Mandis:</span>
                  {r.preferredMandis.map((m, idx) => (
                    <span
                      key={m}
                      className="rounded-full bg-green-800 text-white px-2.5 py-0.5 font-semibold"
                    >
                      #{idx + 1} {m}
                    </span>
                  ))}
                </div>
              )}

              {r.localMarketPrices && r.localMarketPrices.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5 text-[11px] text-amber-950">
                  <span className="font-semibold">Local Rates:</span>
                  {r.localMarketPrices.slice(0, 3).map((lp) => (
                    <span key={lp.city} className="font-medium">
                      {lp.city}: <strong>{formatINR(lp.pricePerKg)}/kg</strong>
                    </span>
                  ))}
                </div>
              )}

              <BestMatchesPreview
                matches={r.bestMatches}
                role="buyer"
                cropName={r.items && r.items.length > 0 ? r.items[0].cropName : r.cropName}
              />

              {r.deliveryDate && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Required Delivery: {formatShortDate(r.deliveryDate)}
                </p>
              )}

              {r.description && <p className="text-sm text-slate-600">{r.description}</p>}

              <div className="flex flex-wrap gap-2 pt-1 mt-auto">
                <button onClick={() => openEdit(r)} className="btn-secondary !py-2 text-sm">
                  <Edit3 className="h-4 w-4" />
                  Edit / Update Qty
                </button>
                {r.status === 'active' ? (
                  <button onClick={() => closeReq(r)} className="btn-danger !py-2 text-sm">
                    <Archive className="h-4 w-4" />
                    Close Requirement
                  </button>
                ) : (
                  <button onClick={() => reopenReq(r)} className="btn-secondary !py-2 text-sm">
                    <RotateCcw className="h-4 w-4" />
                    Reopen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.cropName} Requirement` : 'Publish Purchasing Requirement'}
        subtitle="Post one crop or a combined list like 50 kg Onions + 60 kg Tomatoes."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, isMulti: false })}
                className={`rounded-xl border p-2.5 text-sm font-semibold transition ${
                  !form.isMulti
                    ? 'border-green-700 bg-green-50 text-green-900'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Single Crop
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, isMulti: true })}
                className={`rounded-xl border p-2.5 text-sm font-semibold transition ${
                  form.isMulti
                    ? 'border-green-700 bg-green-50 text-green-900'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                Multiple Vegetables List
              </button>
            </div>
          )}

          {form.isMulti && !editing ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <div className="flex items-center gap-3">
                <CropThumbnail items={form.items.map((it) => ({ cropName: it.cropName, requiredQtyKg: Number(it.requiredQtyKg) || 0, offeredPricePerKg: Number(it.offeredPricePerKg) || 0 }))} size="sm" />
                <div>
                  <p className="text-sm font-bold text-green-900">Combined Vegetable Basket</p>
                  <p className="text-xs text-slate-600">
                    All-vegetables photo will be shown automatically alongside each item badge.
                  </p>
                </div>
              </div>
              {form.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end bg-white p-2.5 rounded-xl border border-emerald-100">
                  <div className="col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Crop</label>
                    <select
                      className="input-field !py-2 text-sm"
                      value={it.cropName}
                      onChange={(e) => updateItem(idx, { cropName: e.target.value })}
                    >
                      {CROP_OPTIONS.map((c) => (
                        <option key={c} value={c}>{cropLabel(c)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Qty (kg)</label>
                    <input
                      type="number"
                      min={1}
                      className="input-field !py-2 text-sm"
                      value={it.requiredQtyKg}
                      onChange={(e) => updateItem(idx, { requiredQtyKg: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">₹/kg</label>
                    <input
                      type="number"
                      min={1}
                      step="0.5"
                      className="input-field !py-2 text-sm"
                      value={it.offeredPricePerKg}
                      onChange={(e) => updateItem(idx, { offeredPricePerKg: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    {form.items.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                        title="Remove crop"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addItemRow}
                className="btn-secondary !py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Crop
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Crop Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    list="buyer-crop-options"
                    className="input-field"
                    value={form.cropName}
                    onChange={(e) => setForm({ ...form, cropName: e.target.value })}
                    required
                  />
                  <datalist id="buyer-crop-options">
                    {CROP_OPTIONS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Quality Requirements
                  </label>
                  <select
                    className="input-field"
                    value={form.qualityRequirements}
                    onChange={(e) => setForm({ ...form, qualityRequirements: e.target.value })}
                  >
                    <option value="">Any grade</option>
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
                    Required Quantity (kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={editing ? 0 : 1}
                    className="input-field"
                    value={form.requiredQtyKg}
                    onChange={(e) => setForm({ ...form, requiredQtyKg: e.target.value })}
                    placeholder="e.g. 2000"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Offered Price (₹/kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    className="input-field"
                    value={form.offeredPricePerKg}
                    onChange={(e) => setForm({ ...form, offeredPricePerKg: e.target.value })}
                    placeholder="e.g. 24"
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <p className="text-sm font-semibold text-slate-800 mb-2">Buyer / Delivery Location</p>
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
            cropName={
              form.isMulti && form.items.length > 0 ? form.items[0].cropName : form.cropName
            }
            cities={
              form.preferredCities.length > 0
                ? form.preferredCities
                : [form.location.city || user?.location?.city || ''].filter(Boolean)
            }
          />

          <MandiPriceSuggestions
            cropName={
              form.isMulti && form.items.length > 0 ? form.items[0].cropName : form.cropName
            }
            targetPrice={
              form.isMulti && form.items.length > 0
                ? form.items[0].offeredPricePerKg
                : form.offeredPricePerKg
            }
            role="buyer"
            preferredCities={form.preferredCities}
            onChangePreferredCities={(next) => setForm({ ...form, preferredCities: next })}
            prioritizedMandis={form.preferredMandis}
            onChangePrioritizedMandis={(next) => setForm({ ...form, preferredMandis: next })}
          />

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Required Delivery Date (Optional)
            </label>
            <input
              type="date"
              className="input-field"
              value={form.deliveryDate}
              onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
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
              placeholder="Packaging preferences, pickup availability, payment terms..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              {t.cancel}
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? t.saving : editing ? t.saveChanges : t.createRequirement}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
