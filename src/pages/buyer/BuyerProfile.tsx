import React, { useEffect, useState } from 'react';
import { Save, Building2, MapPin, Phone, Mail } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { BUSINESS_CATEGORIES, formatLocation, formatShortDate } from '../../lib/constants';
import { LanguageSwitcher, LocationFields } from '../../components/UI';
import { RatingBadge, StarsRow } from '../../components/UserProfileModal';
import type { ReviewItem, UserProfile } from '../../types';

export function BuyerProfile() {
  const { user, updateUserLocal, notifySuccess, notifyError } = useAuth();

  const [companyName, setCompanyName] = useState(user?.companyName || user?.fullName || '');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [businessCategory, setBusinessCategory] = useState(
    user?.businessCategory || BUSINESS_CATEGORIES[0]
  );
  const [cropsCommonlyPurchased, setCropsCommonlyPurchased] = useState(
    (user?.cropsCommonlyPurchased || []).join(', ')
  );
  const [companyDescription, setCompanyDescription] = useState(
    user?.companyDescription || ''
  );
  const [location, setLocation] = useState(
    user?.location || { state: '', district: '', city: '' }
  );
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [ratingSummary, setRatingSummary] = useState({ avgRating: 0, reviewCount: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    apiRequest<{ profile: { avgRating: number; reviewCount: number }; reviews: ReviewItem[] }>(
      `/api/users/${user.id}/profile`
    )
      .then((d) => {
        setReviews(d.reviews || []);
        setRatingSummary({
          avgRating: d.profile.avgRating || 0,
          reviewCount: d.profile.reviewCount || 0,
        });
      })
      .catch(() => {});
  }, [user?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          companyName,
          fullName,
          phone,
          businessCategory,
          cropsCommonlyPurchased,
          companyDescription,
          location,
        }),
      });
      updateUserLocal(data.user);
      notifySuccess('Company profile updated successfully!');
    } catch (err: any) {
      notifyError(err.message || 'Could not update company profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Company Profile</h1>
          <p className="text-sm text-slate-600 mt-1">
            Provide clear company information so farmers understand who they are selling to.
          </p>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-green-700" />
            <h2 className="text-xl font-bold text-slate-900">
              {user?.companyName || user?.fullName}
            </h2>
          </div>
          <p className="text-sm font-medium text-green-800">{user?.businessCategory}</p>
          <p className="text-sm text-slate-600 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-slate-400" />
            {formatLocation(user?.location)}
          </p>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" /> {user?.phone}
            </span>
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3.5 w-3.5" /> {user?.email}
            </span>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-medium text-slate-500">Profile Completion</p>
          <p className="text-2xl font-extrabold text-green-700">
            {user?.profileCompletion ?? 80}%
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="card-surface p-5 sm:p-6 space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Edit Company Information</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Company Name <span className="text-rose-500">*</span>
            </label>
            <input
              className="input-field"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contact Person Name <span className="text-rose-500">*</span>
            </label>
            <input
              className="input-field"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contact Number <span className="text-rose-500">*</span>
            </label>
            <input
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Business Category
            </label>
            <select
              className="input-field"
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
            >
              {BUSINESS_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
          <input className="input-field bg-slate-50 text-slate-500" value={user?.email || ''} disabled />
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800 mb-2">Business Location</p>
          <LocationFields value={location} onChange={setLocation} />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Crops Commonly Purchased (comma separated)
          </label>
          <input
            className="input-field"
            value={cropsCommonlyPurchased}
            onChange={(e) => setCropsCommonlyPurchased(e.target.value)}
            placeholder="e.g. Tomatoes, Onions, Chillies"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Company Description
          </label>
          <textarea
            rows={4}
            className="input-field"
            value={companyDescription}
            onChange={(e) => setCompanyDescription(e.target.value)}
            placeholder="Describe your sourcing preferences, payment schedule, or pickup process..."
          />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </div>
      </form>

      {/* Received Ratings & Reviews */}
      <div className="card-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Company Ratings &amp; Reviews ({ratingSummary.reviewCount})
          </h3>
          <RatingBadge avgRating={ratingSummary.avgRating} reviewCount={ratingSummary.reviewCount} />
        </div>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">
            No farmer reviews yet. Reviews appear here after farmers rate completed deals with you.
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((rv) => (
              <div key={rv.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{rv.reviewerName}</p>
                    <p className="text-xs text-slate-500">
                      {rv.cropName} • {formatShortDate(rv.createdAt)}
                    </p>
                  </div>
                  <StarsRow value={rv.rating} />
                </div>
                {rv.comment && <p className="text-sm text-slate-700">&ldquo;{rv.comment}&rdquo;</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
