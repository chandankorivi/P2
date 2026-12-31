import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2, Send, MapPin } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR, formatKg, formatLocation } from '../../lib/constants';
import { CropThumbnail, EmptyState, LoadingState, MatchBadge } from '../../components/UI';
import { RequestModal } from '../../components/RequestModal';
import { RatingBadge, UserProfileModal } from '../../components/UserProfileModal';
import type { BuyerRequirement, CropListing } from '../../types';

interface SavedRow {
  savedId: string;
  savedAt: string;
  listing: CropListing;
}

export function BuyerSaved() {
  const { notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const [items, setItems] = useState<SavedRow[]>([]);
  const [myActiveRequirements, setMyActiveRequirements] = useState<BuyerRequirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);

  const loadSaved = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{
        items: SavedRow[];
        myActiveRequirements: BuyerRequirement[];
      }>('/api/saved');
      setItems(data.items);
      setMyActiveRequirements(data.myActiveRequirements);
    } catch (err: any) {
      notifyError(err.message || 'Could not load saved farmers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSaved();
  }, []);

  const removeBookmark = async (cropId: string) => {
    try {
      await apiRequest('/api/saved/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemType: 'crop', itemId: cropId }),
      });
      setItems((prev) => prev.filter((i) => i.listing.id !== cropId));
      notifySuccess('Removed from saved farmers.');
    } catch (err: any) {
      notifyError(err.message || 'Could not remove bookmark.');
    }
  };

  if (loading) return <LoadingState label="Loading saved farmers..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Saved Farmers</h1>
        <p className="text-sm text-slate-600 mt-1">
          Revisit bookmarked farmer profiles and crop listings anytime.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-7 w-7" />}
          title="No saved farmer listings yet"
          description="Bookmark promising crop listings in Find Farmers to compare or message them later."
          action={
            <Link to="/buyer/find-farmers" className="btn-primary">
              Find Farmers
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map(({ listing: c }) => (
            <div key={c.id} className="card-surface p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <CropThumbnail cropName={c.cropName} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => c.farmer?.id && setViewProfileId(c.farmer.id)}
                        className="text-lg font-bold text-slate-900 hover:text-green-800 hover:underline truncate text-left"
                      >
                        {c.farmer?.fullName}
                      </button>
                      <RatingBadge
                        avgRating={c.farmer?.avgRating}
                        reviewCount={c.farmer?.reviewCount}
                        compact
                      />
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {formatLocation(c.location)}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => removeBookmark(c.id)}
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 shrink-0"
                  title="Remove saved farmer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-green-50/70 p-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-500">Crop</p>
                  <p className="font-bold text-slate-900 leading-tight">{cropLabel(c.cropName)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.availableQty}</p>
                  <p className="font-bold text-slate-900">{formatKg(c.availableQtyKg)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">{t.expectedPrice}</p>
                  <p className="font-bold text-green-800">{formatINR(c.expectedPricePerKg)}/kg</p>
                </div>
              </div>

              <MatchBadge match={c.match} />

              <div className="pt-1 mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => c.farmer?.id && setViewProfileId(c.farmer.id)}
                  className="btn-secondary !py-2.5 text-sm"
                >
                  View Profile
                </button>
                <button
                  onClick={() => setSelectedListing(c)}
                  className="btn-primary flex-1"
                >
                  <Send className="h-4 w-4" />
                  Send Purchase Request
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <UserProfileModal userId={viewProfileId} onClose={() => setViewProfileId(null)} />

      <RequestModal
        open={Boolean(selectedListing)}
        onClose={() => setSelectedListing(null)}
        mode="buyer_to_farmer"
        cropListing={selectedListing}
        myActiveRequirements={myActiveRequirements}
        onSent={loadSaved}
      />
    </div>
  );
}
