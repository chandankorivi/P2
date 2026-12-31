import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, Wheat, MapPin, Phone, Mail } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatINR, formatKg, formatLocation, formatShortDate } from '../../lib/constants';
import { CropThumbnail, LanguageSwitcher, LocationFields } from '../../components/UI';
import { RatingBadge, StarsRow } from '../../components/UserProfileModal';
import type { CropListing, ReviewItem, UserProfile } from '../../types';

export function FarmerProfile() {
  const { user, updateUserLocal, notifySuccess, notifyError } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [farmSize, setFarmSize] = useState(user?.farmSize || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [location, setLocation] = useState(
    user?.location || { state: '', district: '', city: '' }
  );
  const [crops, setCrops] = useState<CropListing[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [ratingSummary, setRatingSummary] = useState({ avgRating: 0, reviewCount: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<{ crops: CropListing[] }>('/api/farmer/crops')
      .then((d) => setCrops(d.crops))
      .catch(() => {});
    if (user?.id) {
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
    }
  }, [user?.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, farmSize, bio, location }),
      });
      updateUserLocal(data.user);
      notifySuccess('Your profile has been updated!');
    } catch (err: any) {
      notifyError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">My Profile</h1>
          <p className="text-sm text-slate-600 mt-1">
            Keep your contact details and location up to date so buyers can find you easily.
          </p>
        </div>
        <LanguageSwitcher />
      </div>

      {/* Overview Card */}
      <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">{user?.fullName}</h2>
          <p className="text-sm text-slate-600 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-green-700" />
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

      {/* Edit Form */}
      <form onSubmit={handleSave} className="card-surface p-5 sm:p-6 space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Edit Personal Details</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input
              className="input-field"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contact Number
            </label>
            <input
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <input className="input-field bg-slate-50 text-slate-500" value={user?.email || ''} disabled />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Farm Size (Optional)
            </label>
            <input
              className="input-field"
              value={farmSize}
              onChange={(e) => setFarmSize(e.target.value)}
              placeholder="e.g. 5 Acres"
            />
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800 mb-2">Farm Location</p>
          <LocationFields value={location} onChange={setLocation} />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            About Your Farm (Optional)
          </label>
          <textarea
            rows={3}
            className="input-field"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share what crops you grow and how you grade or pack them..."
          />
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Crop Summary */}
      <div className="card-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wheat className="h-5 w-5 text-green-700" />
            My Crop Information ({crops.length})
          </h3>
          <Link to="/farmer/crops" className="btn-secondary !py-1.5 text-sm">
            Manage Crops
          </Link>
        </div>
        {crops.length === 0 ? (
          <p className="text-sm text-slate-500">You have not added any crops yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {crops.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-3 text-sm flex items-center gap-3">
                <CropThumbnail cropName={c.cropName} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{c.cropName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase shrink-0 ${
                        c.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {formatKg(c.availableQtyKg)} available • {formatINR(c.expectedPricePerKg)}/kg
                  </p>
                  {c.qualityGrade && (
                    <p className="text-xs text-slate-500 mt-0.5">Grade: {c.qualityGrade}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Received Ratings & Reviews */}
      <div className="card-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            My Ratings &amp; Reviews ({ratingSummary.reviewCount})
          </h3>
          <RatingBadge avgRating={ratingSummary.avgRating} reviewCount={ratingSummary.reviewCount} />
        </div>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">
            No buyer reviews yet. Reviews appear here after buyers rate completed deals with you.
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
