import React, { useEffect, useState } from 'react';
import {
  Star,
  MapPin,
  Phone,
  Building2,
  User,
  CheckCircle2,
  Wheat,
  ClipboardList,
  MessageSquareText,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatKg, formatLocation, formatShortDate } from '../lib/constants';
import { CropThumbnail, LoadingState, Modal } from './UI';
import type { PublicUserProfile, ReviewItem } from '../types';

export function RatingBadge({
  avgRating = 0,
  reviewCount = 0,
  compact = false,
}: {
  avgRating?: number;
  reviewCount?: number;
  compact?: boolean;
}) {
  if (!reviewCount) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-500">
        <Star className="h-3 w-3 text-slate-400" />
        New
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 font-bold text-amber-900 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
      {Number(avgRating).toFixed(1)}
      <span className="font-normal text-amber-800">
        ({reviewCount})
      </span>
    </span>
  );
}

export function StarsRow({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  const s = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${s} ${
            n <= Math.round(value)
              ? 'fill-amber-400 text-amber-500'
              : 'text-slate-300'
          }`}
        />
      ))}
    </div>
  );
}

export function UserProfileModal({
  userId,
  onClose,
}: {
  userId: string | null;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    setProfile(null);
    apiRequest<{ profile: PublicUserProfile; reviews: ReviewItem[] }>(
      `/api/users/${userId}/profile`
    )
      .then((res) => {
        setProfile(res.profile);
        setReviews(res.reviews || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  const isBuyer = profile?.role === 'buyer';
  const displayName = profile
    ? isBuyer
      ? profile.companyName || profile.fullName
      : profile.fullName
    : 'Profile';

  return (
    <Modal
      open={Boolean(userId)}
      onClose={onClose}
      title={displayName}
      subtitle={
        profile
          ? `${isBuyer ? profile.businessCategory || 'Crop Buyer' : 'Farmer'} • ${formatLocation(profile.location)}`
          : 'Loading profile...'
      }
      maxWidth="max-w-2xl"
    >
      {loading || !profile ? (
        <LoadingState label="Loading profile & reviews..." />
      ) : (
        <div className="space-y-5">
          {/* Header Stats Card */}
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#041d10] via-[#09371f] to-[#0f4e2c] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-12 w-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                {isBuyer ? (
                  <Building2 className="h-6 w-6 text-emerald-300" />
                ) : (
                  <User className="h-6 w-6 text-emerald-300" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-lg font-extrabold leading-tight">{displayName}</p>
                {isBuyer && profile.fullName !== profile.companyName && (
                  <p className="text-xs text-emerald-200">Contact: {profile.fullName}</p>
                )}
                <p className="text-xs text-emerald-100 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                  {formatLocation(profile.location)}
                  {profile.distanceKm !== undefined ? ` (~${profile.distanceKm} km est.)` : ''}
                </p>
                <p className="text-xs text-emerald-100 flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                  {profile.phone}
                </p>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end gap-2">
              <div className="rounded-xl bg-white/15 border border-white/20 px-3.5 py-2 text-center">
                <p className="text-2xl font-extrabold leading-none flex items-center justify-center gap-1">
                  <Star className="h-5 w-5 fill-amber-300 text-amber-300" />
                  {profile.reviewCount > 0 ? profile.avgRating.toFixed(1) : 'New'}
                </p>
                <p className="text-[11px] text-emerald-200 mt-1">
                  {profile.reviewCount} review{profile.reviewCount === 1 ? '' : 's'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                {profile.completedDealsCount} completed deal{profile.completedDealsCount === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* About / Farm or Company Info */}
          {(profile.bio || profile.companyDescription || profile.farmSize || profile.cropsCommonlyPurchased?.length) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-sm">
              <p className="font-bold text-slate-900">
                {isBuyer ? 'About Company' : 'About Farm'}
              </p>
              {(profile.companyDescription || profile.bio) && (
                <p className="text-slate-600 leading-relaxed">
                  {profile.companyDescription || profile.bio}
                </p>
              )}
              {profile.farmSize && (
                <p className="text-xs text-slate-600">
                  <strong>Farm Size:</strong> {profile.farmSize}
                </p>
              )}
              {profile.cropsCommonlyPurchased && profile.cropsCommonlyPurchased.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs font-medium text-slate-600">Commonly buys:</span>
                  {profile.cropsCommonlyPurchased.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-emerald-100 text-green-900 px-2.5 py-0.5 text-[11px] font-semibold"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Crops or Requirements */}
          {profile.activeListings && profile.activeListings.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                {isBuyer ? (
                  <ClipboardList className="h-4 w-4 text-green-700" />
                ) : (
                  <Wheat className="h-4 w-4 text-green-700" />
                )}
                {isBuyer ? 'Active Requirements' : 'Active Crop Listings'} ({profile.activeListings.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {profile.activeListings.slice(0, 4).map((item: any) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex items-center gap-3 text-xs"
                  >
                    <CropThumbnail cropName={item.cropName} items={item.items} size="sm" />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{item.cropName}</p>
                      <p className="text-slate-600">
                        {isBuyer
                          ? `${formatKg(item.requiredQtyKg)} @ ${formatINR(item.offeredPricePerKg)}/kg`
                          : `${formatKg(item.availableQtyKg)} @ ${formatINR(item.expectedPricePerKg)}/kg`}
                      </p>
                      {(item.qualityGrade || item.qualityRequirements) && (
                        <p className="text-[11px] text-slate-500">
                          {item.qualityGrade || item.qualityRequirements}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reviews & Ratings */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MessageSquareText className="h-4 w-4 text-green-700" />
              Ratings &amp; Reviews ({reviews.length})
            </h3>
            {reviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">
                No reviews yet. Be the first to review after completing a deal!
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
                {reviews.map((rv) => (
                  <div
                    key={rv.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{rv.reviewerName}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {rv.reviewerRole} • {rv.cropName} • {formatShortDate(rv.createdAt)}
                        </p>
                      </div>
                      <StarsRow value={rv.rating} />
                    </div>
                    {rv.comment && (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        &ldquo;{rv.comment}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button onClick={onClose} className="btn-primary">
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function ReviewModal({
  open,
  onClose,
  requestId,
  partnerName,
  cropName,
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  requestId: string | null;
  partnerName: string;
  cropName: string;
  onSubmitted?: () => void;
}) {
  const { notifySuccess, notifyError } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setRating(5);
      setComment('');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestId) return;
    setSubmitting(true);
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({ requestId, rating, comment }),
      });
      notifySuccess(`Thank you! Your ${rating}★ review for ${partnerName} has been submitted.`);
      onSubmitted?.();
      onClose();
    } catch (err: any) {
      notifyError(err.message || 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Rate & Review Experience"
      subtitle={`Share your experience with ${partnerName} (${cropName})`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            Your Rating
          </label>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`rounded-xl border p-2.5 transition ${
                  n <= rating
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
                aria-label={`${n} star`}
              >
                <Star
                  className={`h-7 w-7 ${
                    n <= rating
                      ? 'fill-amber-400 text-amber-500'
                      : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-sm font-bold text-slate-800">
              {rating} / 5
            </span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Write a Short Review (Optional)
          </label>
          <textarea
            rows={4}
            className="input-field"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="How was the crop quality, weight accuracy, pickup/delivery, or payment?"
            maxLength={600}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Star className="h-4 w-4" />
            {submitting ? 'Submitting...' : 'Submit Review'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
