import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Eye,
  RefreshCw,
  Clock,
  Truck,
  CheckCheck,
  Star,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  TRANSPORT_OPTIONS,
  formatINR,
  formatKg,
  formatLocation,
  formatShortDate,
  transportLabel,
} from '../lib/constants';
import {
  CropThumbnail,
  EmptyState,
  LoadingState,
  Modal,
  StatusBadge,
  TransportBreakdownCard,
} from '../components/UI';
import { RatingBadge, ReviewModal, UserProfileModal } from '../components/UserProfileModal';
import type { DealRequest, TransportArrangement } from '../types';

export function RequestsPage() {
  const { user, notifySuccess, notifyError } = useAuth();
  const { t, cropLabel } = useLanguage();
  const navigate = useNavigate();

  const [incoming, setIncoming] = useState<DealRequest[]>([]);
  const [outgoing, setOutgoing] = useState<DealRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'incoming' | 'outgoing'>('incoming');

  const [detailReq, setDetailReq] = useState<DealRequest | null>(null);
  const [counterReq, setCounterReq] = useState<DealRequest | null>(null);
  const [reviewReq, setReviewReq] = useState<DealRequest | null>(null);
  const [viewProfileId, setViewProfileId] = useState<string | null>(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterQty, setCounterQty] = useState('');
  const [counterTransport, setCounterTransport] = useState<TransportArrangement>('buyer_pickup');
  const [counterNote, setCounterNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ incoming: DealRequest[]; outgoing: DealRequest[] }>(
        '/api/requests'
      );
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err: any) {
      notifyError(err.message || 'Could not load requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const performAction = async (
    reqItem: DealRequest,
    action: 'accept' | 'reject' | 'cancel' | 'complete',
    note = ''
  ) => {
    setBusyId(reqItem.id);
    try {
      await apiRequest(`/api/requests/${reqItem.id}/action`, {
        method: 'PATCH',
        body: JSON.stringify({ action, note }),
      });
      const labels = {
        accept: 'Request accepted! Remaining crop quantity has been updated automatically.',
        reject: 'Request rejected.',
        cancel: 'Request cancelled. Any reserved quantity has been restored.',
        complete: 'Transaction marked completed!',
      };
      notifySuccess(labels[action]);
      setDetailReq(null);
      await loadRequests();
    } catch (err: any) {
      notifyError(err.message || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const openCounter = (reqItem: DealRequest) => {
    setCounterReq(reqItem);
    setCounterPrice(String(reqItem.proposedPricePerKg));
    setCounterQty(String(reqItem.quantityKg));
    setCounterTransport(reqItem.transportArrangement);
    setCounterNote('');
  };

  const submitCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterReq) return;
    setBusyId(counterReq.id);
    try {
      await apiRequest(`/api/requests/${counterReq.id}/action`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'counteroffer',
          proposedPricePerKg: Number(counterPrice),
          quantityKg: Number(counterQty),
          transportArrangement: counterTransport,
          note: counterNote,
        }),
      });
      notifySuccess('Counteroffer sent successfully!');
      setCounterReq(null);
      await loadRequests();
    } catch (err: any) {
      notifyError(err.message || 'Could not send counteroffer.');
    } finally {
      setBusyId(null);
    }
  };

  const list = tab === 'incoming' ? incoming : outgoing;
  const isFarmer = user?.role === 'farmer';
  const messagesBase = isFarmer ? '/farmer/messages' : '/buyer/messages';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">My Requests</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review offers, send counteroffers, communicate, and mark completed deliveries.
          </p>
        </div>
        <button onClick={loadRequests} className="btn-secondary !py-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-4 py-2.5 text-xs sm:text-sm text-emerald-900">
        When you <strong>Accept</strong> a request, your crop listing updates automatically
        (for example, 100 kg − 60 kg = <strong>40 kg left</strong>). If an accepted request is
        later cancelled, the quantity is restored automatically.
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab('incoming')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
            tab === 'incoming'
              ? 'border-green-700 text-green-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Incoming Requests ({incoming.length})
          <span className="hidden sm:inline text-xs font-normal ml-1.5 text-slate-500">
            {isFarmer ? 'from buyers' : 'from farmers'}
          </span>
        </button>
        <button
          onClick={() => setTab('outgoing')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
            tab === 'outgoing'
              ? 'border-green-700 text-green-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Outgoing Requests ({outgoing.length})
          <span className="hidden sm:inline text-xs font-normal ml-1.5 text-slate-500">
            {isFarmer ? 'sent to buyers' : 'sent to farmers'}
          </span>
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading requests..." />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="h-7 w-7" />}
          title={`No ${tab} requests yet`}
          description={
            tab === 'incoming'
              ? `Requests sent to you by ${isFarmer ? 'buyers' : 'farmers'} will appear here.`
              : `Go to ${isFarmer ? 'Find Buyers' : 'Find Farmers'} to send your first request.`
          }
          action={
            <button
              onClick={() => navigate(isFarmer ? '/farmer/find-buyers' : '/buyer/find-farmers')}
              className="btn-primary"
            >
              {isFarmer ? 'Find Buyers' : 'Find Farmers'}
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {list.map((r) => {
            const otherPartyName = isFarmer ? r.buyer?.companyName : r.farmer?.fullName;
            const otherLocation = isFarmer ? r.buyer?.location : r.farmer?.location;
            const awaitingMyAction =
              ['pending', 'counteroffer'].includes(r.status) && r.lastActionBy !== user?.role;
            const canCancel =
              r.status === 'pending' && r.initiatedBy === user?.role;

            return (
              <div key={r.id} className="card-surface p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CropThumbnail cropName={r.cropName} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-500">{r.code}</span>
                        <StatusBadge status={r.status} />
                        {awaitingMyAction && (
                          <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[11px] font-semibold">
                            Your turn to respond
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                        {cropLabel(r.cropName)} — {formatKg(r.quantityKg)} at {formatINR(r.proposedPricePerKg)}/kg
                      </h3>
                      <p className="text-sm text-slate-600 flex flex-wrap items-center gap-1.5">
                        <span>{isFarmer ? 'Buyer: ' : 'Farmer: '}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const id = isFarmer ? r.buyer?.id : r.farmer?.id;
                            if (id) setViewProfileId(id);
                          }}
                          className="font-bold text-slate-900 hover:text-green-800 hover:underline"
                        >
                          {otherPartyName}
                        </button>
                        <RatingBadge
                          avgRating={isFarmer ? r.buyer?.avgRating : r.farmer?.avgRating}
                          reviewCount={isFarmer ? r.buyer?.reviewCount : r.farmer?.reviewCount}
                          compact
                        />
                        <span>• {formatLocation(otherLocation)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right text-sm">
                    <p className="text-xs text-slate-500">Estimated Total Crop Value</p>
                    <p className="text-lg font-extrabold text-green-800">
                      {formatINR(r.breakdown?.cropValue)}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center sm:justify-end gap-1 mt-0.5">
                      <Truck className="h-3.5 w-3.5" />
                      {transportLabel(r.transportArrangement)} (~{formatINR(r.estimatedTransportCost)} est.)
                    </p>
                  </div>
                </div>

                {/* Key summary strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Farmer proceeds (est.)</span>
                    <p className="font-bold text-green-800 mt-0.5">
                      {formatINR(r.breakdown?.farmerEstimatedProceeds)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Buyer total (est.)</span>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {formatINR(r.breakdown?.buyerEstimatedTotal)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Request date</span>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {formatShortDate(r.createdAt)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Last updated</span>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {formatShortDate(r.updatedAt)}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {awaitingMyAction && (
                    <>
                      <button
                        disabled={busyId === r.id}
                        onClick={() => performAction(r, 'accept')}
                        className="btn-primary !py-2 text-sm"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept
                      </button>
                      <button
                        disabled={busyId === r.id}
                        onClick={() => openCounter(r)}
                        className="btn-secondary !py-2 text-sm"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Counteroffer
                      </button>
                      <button
                        disabled={busyId === r.id}
                        onClick={() => performAction(r, 'reject')}
                        className="btn-danger !py-2 text-sm"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                    </>
                  )}

                  {r.status === 'accepted' && (
                    <button
                      disabled={busyId === r.id}
                      onClick={() => performAction(r, 'complete')}
                      className="btn-primary !py-2 text-sm"
                    >
                      <CheckCheck className="h-4 w-4" />
                      Mark Transaction Completed
                    </button>
                  )}

                  {r.status === 'completed' && !r.myReview && (
                    <button
                      type="button"
                      onClick={() => setReviewReq(r)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold px-3.5 py-2 text-sm transition"
                    >
                      <Star className="h-4 w-4 fill-white" />
                      Rate &amp; Review
                    </button>
                  )}

                  {r.status === 'completed' && r.myReview && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-900">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                      You rated {r.myReview.rating}/5
                    </span>
                  )}

                  {canCancel && (
                    <button
                      disabled={busyId === r.id}
                      onClick={() => performAction(r, 'cancel')}
                      className="btn-danger !py-2 text-sm"
                    >
                      Cancel Request
                    </button>
                  )}

                  <button
                    onClick={() => navigate(`${messagesBase}?requestId=${r.id}`)}
                    className="btn-secondary !py-2 text-sm"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Messages {r.messageCount ? `(${r.messageCount})` : ''}
                  </button>

                  <button
                    onClick={() => setDetailReq(r)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <Eye className="h-4 w-4" />
                    View Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Counteroffer Modal */}
      <Modal
        open={Boolean(counterReq)}
        onClose={() => setCounterReq(null)}
        title="Submit Counteroffer"
        subtitle={
          counterReq ? `${counterReq.code} • ${counterReq.cropName}` : ''
        }
      >
        {counterReq && (
          <form onSubmit={submitCounter} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  New Quantity (kg)
                </label>
                <input
                  type="number"
                  min={1}
                  className="input-field"
                  value={counterQty}
                  onChange={(e) => setCounterQty(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  New Price (₹/kg)
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  className="input-field"
                  value={counterPrice}
                  onChange={(e) => setCounterPrice(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Transportation Arrangement
              </label>
              <select
                className="input-field"
                value={counterTransport}
                onChange={(e) => setCounterTransport(e.target.value as TransportArrangement)}
              >
                {TRANSPORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label} ({o.short})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Note (Optional)
              </label>
              <textarea
                rows={3}
                className="input-field"
                value={counterNote}
                onChange={(e) => setCounterNote(e.target.value)}
                placeholder="Explain your revised price, quantity, or transport suggestion..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCounterReq(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={busyId === counterReq.id} className="btn-primary">
                Send Counteroffer
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Details & History Modal */}
      <Modal
        open={Boolean(detailReq)}
        onClose={() => setDetailReq(null)}
        title={detailReq ? `Request Details — ${detailReq.code}` : 'Request Details'}
        subtitle={detailReq ? `${detailReq.cropName} • Status: ${detailReq.status}` : ''}
        maxWidth="max-w-2xl"
      >
        {detailReq && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Farmer</p>
                <p className="font-bold text-slate-900">{detailReq.farmer?.fullName}</p>
                <p className="text-slate-600">{formatLocation(detailReq.farmer?.location)}</p>
                <p className="text-slate-500 text-xs mt-1">Contact: {detailReq.farmer?.phone}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Buyer</p>
                <p className="font-bold text-slate-900">{detailReq.buyer?.companyName}</p>
                <p className="text-slate-600">{formatLocation(detailReq.buyer?.location)}</p>
                <p className="text-slate-500 text-xs mt-1">Contact: {detailReq.buyer?.phone}</p>
              </div>
            </div>

            {detailReq.breakdown && (
              <TransportBreakdownCard
                breakdown={detailReq.breakdown}
                distanceKm={detailReq.distanceKm}
              />
            )}

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-green-700" />
                Request History
              </h4>
              <div className="space-y-2 border-l-2 border-emerald-200 pl-4">
                {(detailReq.history || []).map((h, i) => (
                  <div key={i} className="text-sm">
                    <p className="font-semibold text-slate-800 capitalize">
                      {h.action} by {h.byName}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({h.byRole}) • {formatShortDate(h.at)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600">
                      {formatKg(h.quantityKg)} at {formatINR(h.pricePerKg)}/kg •{' '}
                      {transportLabel(h.transportArrangement)}
                    </p>
                    {h.note && <p className="text-xs text-slate-700 italic mt-0.5">&ldquo;{h.note}&rdquo;</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => navigate(`${messagesBase}?requestId=${detailReq.id}`)}
                className="btn-secondary"
              >
                <MessageSquare className="h-4 w-4" />
                Open Messages
              </button>
              <button onClick={() => setDetailReq(null)} className="btn-primary">
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <UserProfileModal
        userId={viewProfileId}
        onClose={() => setViewProfileId(null)}
      />

      <ReviewModal
        open={Boolean(reviewReq)}
        onClose={() => setReviewReq(null)}
        requestId={reviewReq?.id || null}
        partnerName={
          reviewReq
            ? isFarmer
              ? reviewReq.buyer?.companyName || 'Buyer'
              : reviewReq.farmer?.fullName || 'Farmer'
            : ''
        }
        cropName={reviewReq?.cropName || ''}
        onSubmitted={loadRequests}
      />
    </div>
  );
}
