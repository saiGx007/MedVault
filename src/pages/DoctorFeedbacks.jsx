import React, { useEffect, useState, useMemo } from 'react';
import { MessageSquare, Star } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, extractErrorMessage } from '../utils/format';

export default function DoctorFeedbacks() {
  const toast = useToast();
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/feedbacks/doctor/my-reviews')
      .then((res) => setFeedbacks(res.data || []))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load reviews.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const avg = useMemo(() => {
    if (!feedbacks.length) return null;
    const sum = feedbacks.reduce((acc, f) => acc + (f.rating || 0), 0);
    return (sum / feedbacks.length).toFixed(1);
  }, [feedbacks]);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Patient reviews</h1>
          <p className="text-sm text-[#475569] mt-1">
            {avg ? `${avg} average rating across ${feedbacks.length} reviews` : 'Verified feedback from completed consultations.'}
          </p>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : feedbacks.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          description="Patient ratings will appear here once completed consultations are reviewed."
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
          {feedbacks.map((fb) => (
            <div key={fb.id} className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={fb.patient?.user?.fullName} email={fb.patient?.user?.email} size="md" />
                  <div>
                    <p className="text-sm font-semibold text-[#0f172a]">{fb.patient?.user?.fullName}</p>
                    <div className="flex items-center gap-0.5 mt-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={13}
                          className={s <= fb.rating ? 'text-[#a15206] fill-[#a15206]' : 'text-[#e2e8f0]'}
                        />
                      ))}
                      <span className="ml-1.5 text-xs font-mono tabular-nums text-[#475569]">{fb.rating}.0</span>
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono text-[#64748b] whitespace-nowrap">{formatDate(fb.createdAt)}</span>
              </div>
              {fb.comment && (
                <p className="text-sm text-[#475569] leading-relaxed pl-13">
                  {fb.comment}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}