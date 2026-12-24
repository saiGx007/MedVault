import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import { formatDate, formatTime, extractErrorMessage } from '../utils/format';

export default function PatientFeedback() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUnread } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get(`/api/appointments/${appointmentId}`)
      .then((res) => setAppointment(res.data))
      .catch((err) => {
        toast.error(extractErrorMessage(err, 'Could not load consultation.'));
        navigate('/patient/bookings');
      })
      .finally(() => setLoading(false));
  }, [appointmentId, navigate, toast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/api/feedbacks/submit', {
        appointmentId: String(appointmentId),
        doctorId: appointment?.doctor?.id,
        rating,
        comment: comment.trim(),
      });
      await refreshUnread();
      toast.success('Thank you for reviewing your consultation.');
      navigate('/patient/bookings');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not submit feedback.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#475569]">Loading consultation details...</p>;
  }

  return (
    <div className="max-w-xl space-y-6 animate-view">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-[#475569] hover:text-[#0f172a]"
      >
        <ArrowLeft size={15} />
        Back
      </button>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Rate your consultation</h1>
        <p className="text-sm text-[#475569] mt-1">Your review helps other patients choose care with confidence.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#e2e8f0] rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-3.5 pb-5 border-b border-[#eef2f6]">
          <Avatar name={appointment?.doctor?.user?.fullName} email={appointment?.doctor?.user?.email} size="md" />
          <div>
            <p className="text-sm font-semibold text-[#0f172a]">Dr. {appointment?.doctor?.user?.fullName}</p>
            <p className="text-xs text-[#475569] font-mono tabular-nums">
              {formatDate(appointment?.appointmentDate)} · {formatTime(appointment?.appointmentTime)}
            </p>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-[#0f172a] mb-3">Overall rating</p>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`Rate ${n} out of 5 stars`}
                className="p-1 transition-transform hover:scale-110"
              >
                <Star
                  size={28}
                  className={n <= rating ? 'text-[#a15206] fill-[#a15206]' : 'text-[#e2e8f0]'}
                />
              </button>
            ))}
            <span className="ml-2 text-sm font-mono tabular-nums text-[#475569]">{rating} / 5</span>
          </div>
        </div>

        <div>
          <label htmlFor="feedback-comment" className="block text-sm font-medium text-[#0f172a] mb-1.5">
            Comments (optional)
          </label>
          <textarea
            id="feedback-comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share how clear, punctual, and helpful the consultation felt."
            className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] resize-none focus:border-[#2563eb]"
          />
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/patient/bookings')}
            className="px-4 py-2 text-sm font-medium border border-[#e2e8f0] rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit review'}
          </button>
        </div>
      </form>
    </div>
  );
}
