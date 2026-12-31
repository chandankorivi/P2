import React, { useState, useEffect } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { TRANSPORT_OPTIONS, formatINR, formatKg, formatLocation } from '../lib/constants';
import { CropThumbnail, Modal, RequirementItemsPills, TransportBreakdownCard } from './UI';
import type { BuyerRequirement, CropListing, DealBreakdown, TransportArrangement } from '../types';

interface RequestModalProps {
  open: boolean;
  onClose: () => void;
  onSent?: () => void;
  mode: 'farmer_to_buyer' | 'buyer_to_farmer';
  requirement?: BuyerRequirement | null;
  cropListing?: CropListing | null;
  myActiveCrops?: CropListing[];
  myActiveRequirements?: BuyerRequirement[];
}

export function RequestModal({
  open,
  onClose,
  onSent,
  mode,
  requirement,
  cropListing,
  myActiveCrops = [],
  myActiveRequirements = [],
}: RequestModalProps) {
  const { notifySuccess, notifyError } = useAuth();

  const [selectedCropId, setSelectedCropId] = useState('');
  const [selectedReqId, setSelectedReqId] = useState('');
  const [quantityKg, setQuantityKg] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [transport, setTransport] = useState<TransportArrangement>('buyer_pickup');
  const [note, setNote] = useState('');
  const [breakdown, setBreakdown] = useState<DealBreakdown | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'farmer_to_buyer' && requirement) {
      const matchingCrop =
        myActiveCrops.find(
          (c) => c.cropName.toLowerCase() === requirement.cropName.toLowerCase()
        ) || myActiveCrops[0];
      setSelectedCropId(matchingCrop?.id || '');
      const suggestedQty = matchingCrop
        ? Math.min(matchingCrop.availableQtyKg, requirement.requiredQtyKg)
        : Math.min(100, requirement.requiredQtyKg);
      setQuantityKg(String(suggestedQty > 0 ? suggestedQty : 100));
      setPricePerKg(String(requirement.offeredPricePerKg || matchingCrop?.expectedPricePerKg || 20));
      setTransport('buyer_pickup');
      setNote('');
    } else if (mode === 'buyer_to_farmer' && cropListing) {
      const matchingReq = myActiveRequirements.find(
        (r) => r.cropName.toLowerCase() === cropListing.cropName.toLowerCase()
      );
      setSelectedReqId(matchingReq?.id || '');
      const suggestedQty = matchingReq
        ? Math.min(matchingReq.requiredQtyKg, cropListing.availableQtyKg)
        : cropListing.availableQtyKg;
      setQuantityKg(String(suggestedQty > 0 ? suggestedQty : 100));
      setPricePerKg(String(cropListing.expectedPricePerKg || 20));
      setTransport('buyer_pickup');
      setNote('');
    }
  }, [open, mode, requirement, cropListing, myActiveCrops, myActiveRequirements]);

  useEffect(() => {
    if (!open) return;
    const qty = Number(quantityKg);
    const price = Number(pricePerKg);
    if (!qty || qty <= 0 || !price || price <= 0) {
      setBreakdown(null);
      return;
    }

    const dist =
      mode === 'farmer_to_buyer' ? requirement?.distanceKm : cropListing?.distanceKm;

    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<DealBreakdown & { distanceKm: number }>(
          '/api/utils/estimate-transport',
          {
            method: 'POST',
            body: JSON.stringify({
              quantityKg: qty,
              pricePerKg: price,
              distanceKm: dist,
              locationA: cropListing?.location,
              locationB: requirement?.location,
              transportArrangement: transport,
            }),
          }
        );
        setBreakdown(res);
      } catch {
        // silent preview fallback
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [open, quantityKg, pricePerKg, transport, mode, requirement, cropListing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantityKg);
    const price = Number(pricePerKg);
    if (!qty || qty <= 0) {
      notifyError('Please enter a valid quantity in kg.');
      return;
    }
    if (!price || price <= 0) {
      notifyError('Please enter a valid price per kg.');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === 'farmer_to_buyer'
          ? {
              requirementId: requirement?.id,
              cropListingId: selectedCropId || null,
              quantityKg: qty,
              proposedPricePerKg: price,
              transportArrangement: transport,
              note,
            }
          : {
              cropListingId: cropListing?.id,
              requirementId: selectedReqId || null,
              quantityKg: qty,
              proposedPricePerKg: price,
              transportArrangement: transport,
              note,
            };

      const data = await apiRequest<{ request: { code: string } }>('/api/requests', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      notifySuccess(
        `${mode === 'farmer_to_buyer' ? 'Selling' : 'Purchase'} request ${data.request.code} sent successfully!`
      );
      onSent?.();
      onClose();
    } catch (err: any) {
      notifyError(err.message || 'Could not send request.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'farmer_to_buyer' ? 'Send Selling Request' : 'Send Purchase Request';
  const subtitle =
    mode === 'farmer_to_buyer' && requirement
      ? `To ${requirement.buyer?.companyName} • Needs ${formatKg(requirement.requiredQtyKg)} ${requirement.cropName}`
      : cropListing
      ? `To ${cropListing.farmer?.fullName} • Has ${formatKg(cropListing.availableQtyKg)} ${cropListing.cropName}`
      : '';

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Context Summary */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <CropThumbnail
                cropName={mode === 'farmer_to_buyer' ? requirement?.cropName : cropListing?.cropName}
                items={mode === 'farmer_to_buyer' ? requirement?.items : undefined}
                size="sm"
              />
              <div>
                <p className="font-semibold text-slate-900">
                  {mode === 'farmer_to_buyer' ? requirement?.cropName : cropListing?.cropName}
                </p>
                <p className="text-xs text-slate-600">
                  Location:{' '}
                  {formatLocation(
                    mode === 'farmer_to_buyer' ? requirement?.location : cropListing?.location
                  )}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-semibold text-green-800">
                {mode === 'farmer_to_buyer'
                  ? `${formatINR(requirement?.offeredPricePerKg)}/kg offered`
                  : `${formatINR(cropListing?.expectedPricePerKg)}/kg expected`}
              </p>
              <p className="text-xs text-slate-600">
                {mode === 'farmer_to_buyer'
                  ? `${formatKg(requirement?.requiredQtyKg)} needed`
                  : `${formatKg(cropListing?.availableQtyKg)} available`}
              </p>
            </div>
          </div>
          {mode === 'farmer_to_buyer' && requirement?.items && requirement.items.length > 1 && (
            <RequirementItemsPills items={requirement.items} />
          )}
        </div>

        {/* Link own listing / requirement */}
        {mode === 'farmer_to_buyer' && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Link Your Crop Listing {myActiveCrops.length > 0 ? '(Recommended)' : ''}
            </label>
            {myActiveCrops.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                You don&apos;t have an active crop listing yet. You can still send a request, or add a crop in &quot;My Crops&quot; first so inventory auto-updates on completion.
              </p>
            ) : (
              <select
                className="input-field"
                value={selectedCropId}
                onChange={(e) => setSelectedCropId(e.target.value)}
              >
                <option value="">-- Don&apos;t link a specific listing --</option>
                {myActiveCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cropName} — {formatKg(c.availableQtyKg)} available ({formatINR(c.expectedPricePerKg)}/kg)
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {mode === 'buyer_to_farmer' && myActiveRequirements.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Link Your Requirement (Optional)
            </label>
            <select
              className="input-field"
              value={selectedReqId}
              onChange={(e) => setSelectedReqId(e.target.value)}
            >
              <option value="">-- Direct purchase (no linked requirement) --</option>
              {myActiveRequirements.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.cropName} — {formatKg(r.requiredQtyKg)} needed ({formatINR(r.offeredPricePerKg)}/kg)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Quantity & Price */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Quantity (kg) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              step="1"
              className="input-field"
              value={quantityKg}
              onChange={(e) => setQuantityKg(e.target.value)}
              required
            />
            {cropListing && (
              <p className="text-xs text-slate-500 mt-1">
                Max available: {formatKg(cropListing.availableQtyKg)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Proposed Price (₹/kg) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              className="input-field"
              value={pricePerKg}
              onChange={(e) => setPricePerKg(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Transportation Arrangement */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Transportation Arrangement
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TRANSPORT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTransport(opt.value)}
                className={`rounded-xl border p-3 text-left transition ${
                  transport === opt.value
                    ? 'border-green-600 bg-green-50 ring-2 ring-green-600/20'
                    : 'border-slate-200 bg-white hover:border-green-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{opt.label}</p>
                <p className="text-xs text-slate-600 mt-0.5">{opt.short}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Breakdown preview */}
        {breakdown && (
          <TransportBreakdownCard
            breakdown={breakdown}
            distanceKm={breakdown.distanceKm}
          />
        )}

        {/* Message / Note */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Message / Details (Optional)
          </label>
          <textarea
            rows={3}
            className="input-field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Share crop quality, packing, preferred pickup/delivery date..."
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" />
            {submitting ? 'Sending...' : title}
          </button>
        </div>
      </form>
    </Modal>
  );
}
