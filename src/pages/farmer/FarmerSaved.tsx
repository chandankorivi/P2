import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2, Send, MapPin } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatKg, formatLocation } from '../../lib/constants';
import {
  CropThumbnail,
  EmptyState,
  LoadingState,
  MatchBadge,
  RequirementItemsPills,
} from '../../components/UI';
import { RequestModal } from '../../components/RequestModal';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { BuyerRequirement, CropListing } from '../../types';

interface SavedRow {
  savedId: string;
  savedAt: string;
  requirement: BuyerRequirement;
}

export function FarmerSaved() {
  const { notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [items, setItems] = useState<SavedRow[]>([]);
  const [myActiveCrops, setMyActiveCrops] = useState<CropListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReq, setSelectedReq] = useState<BuyerRequirement | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadSaved = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ items: SavedRow[]; myActiveCrops: CropListing[] }>(
        '/api/saved'
      );
      setItems(data.items);
      setMyActiveCrops(data.myActiveCrops);
    } catch (err: any) {
      notifyError(err.message || 'Could not load saved opportunities.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSaved();
  }, []);

  const removeBookmark = async (reqId: string) => {
    try {
      await apiRequest('/api/saved/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'requirement', itemId: reqId }),
      });
      setItems((prev) => prev.filter((i) => i.requirement.id !== reqId));
      notifySuccess('Removed from saved opportunities.');
    } catch (err: any) {
      notifyError(err.message || 'Could not remove bookmark.');
    }
  };

  if (loading) return <LoadingState label="Loading saved opportunities..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Saved Opportunities</h1>
        <p className="text-sm text-slate-600 mt-1">
          Revisit buyer requirements you bookmarked earlier and send a selling request when ready.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-7 w-7" />}
          title="No saved opportunities yet"
          description="Tap the bookmark icon on any buyer requirement in Find Buyers to keep it here."
          action={
            <Link to="/farmer/find-buyers" className="btn-primary">
              Find Buyers
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map(({ requirement: r }) => (
            <div key={r.id} className="card-surface p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={r.cropName} items={r.items} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => r.buyer?.id && setViewProfileId(r.buyer.id)}
                        className="text-lg font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                      >
                        {r.buyer?.companyName}
                      </button>
                      <RatingBadge
                        avgRating={r.buyer?.avgRating}
                        reviewCount={r.buyer?.reviewCount}
                        compact
                      />
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {formatLocation(r.location)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => removeBookmark(r.id)}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 shrink-0"
                  title="Remove saved opportunity"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-green-50/70 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">{t.cropRequired}</p>
                  <p className="font-bold text-slate-900 leading-tight">{cropLabel(r.cropName)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.requiredQty}</p>
                  <p className="font-bold text-slate-900">{formatKg(r.requiredQtyKg)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.offeredPrice}</p>
                  <p className="font-bold text-green-800">{formatINR(r.offeredPricePerKg)}/kg</p>
                </div>
              </div>
              {r.items && r.items.length > 1 && <RequirementItemsPills items={r.items} />}

              <MatchBadge match={r.match} />

              <div className="pt-1 mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => r.buyer?.id && setViewProfileId(r.buyer.id)}
                  className="btn-secondary !py-2.5 text-sm"
                >
                  View Profile
                </button>
                <button
                  onClick={() => setSelectedReq(r)}
                  className="btn-primary flex-1"
                >
                  <Send className="h-4 w-4" />
                  Send Selling Request
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <UserProfileModal userId={viewProfileId} onClose={() => setViewProfileId(null)} />

      <RequestModal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        mode="farmer_to_buyer"
        requirement={selectedReq}
        myActiveCrops={myActiveCrops}
        onSent={loadSaved}
      />
    </div>
  );
}
