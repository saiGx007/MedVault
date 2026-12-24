import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CreditCard, Smartphone, Landmark, CheckCircle2, Lock, ArrowLeft, Loader2 } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, extractErrorMessage } from '../utils/format';
import MedVaultLogo from '../components/MedVaultLogo';

const METHODS = [
  { id: 'UPI', label: 'UPI', sub: 'Instant transfer via UPI app', icon: Smartphone },
  { id: 'Card', label: 'Card', sub: 'Visa, Mastercard, or RuPay', icon: CreditCard },
  { id: 'Netbanking', label: 'Netbanking', sub: 'Supported Indian banks', icon: Landmark },
];

export default function PaymentGateway() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { refreshUnread } = useAuth();
  const { appointmentId, amount, doctorName } = location.state || {};

  const [method, setMethod] = useState('UPI');
  const [step, setStep] = useState('select');
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!appointmentId) {
      navigate('/patient/bookings', { replace: true });
    }
  }, [appointmentId, navigate]);

  const handlePay = async () => {
    setStep('processing');
    try {
      const res = await api.post(`/api/appointments/pay/${appointmentId}`, { method });
      setReceipt(res.data);
      await refreshUnread();
      setStep('success');
      toast.success('Payment confirmed.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Payment could not be completed.'));
      setStep('select');
    }
  };

  if (!appointmentId) return null;

  return (
    <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-2xl card-surface overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-view">
        {/* Summary Column */}
        <div className="md:col-span-5 bg-[#0f172a] text-white p-7 flex flex-col justify-between gap-8">
          <div>
            <div className="mb-6">
              <MedVaultLogo size={26} theme="dark" wordmarkClass="text-base" />
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/bookings')}
              className="inline-flex items-center gap-1.5 text-xs text-white/70 hover:text-white mb-6"
            >
              <ArrowLeft size={14} />
              Back to bookings
            </button>
            <p className="text-xs text-white/60">Consultation fee</p>
            <p className="text-3xl font-mono tabular-nums font-semibold mt-1">
              {formatCurrency(receipt?.amountPaid ?? amount)}
            </p>
            <p className="text-sm text-white/80 mt-4">Dr. {doctorName || 'Specialist'}</p>
            <p className="text-xs font-mono text-white/60 mt-1">Appointment #MV-{appointmentId}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-white/65 border-t border-white/10 pt-4">
            <Lock size={13} />
            <span>Demo checkout · No real card charged</span>
          </div>
        </div>

        {/* Action Column */}
        <div className="md:col-span-7 p-7 flex flex-col justify-center">
          {step === 'select' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold text-[#0f172a]">Select payment method</h1>
                <p className="text-xs text-[#475569] mt-1">
                  Amount is verified by the server before recording your receipt.
                </p>
              </div>

              <div className="divide-y divide-[#eef2f6] border border-[#e2e8f0] rounded-xl overflow-hidden">
                {METHODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition-colors ${
                      method === m.id ? 'bg-[#eff6ff]/60' : 'bg-white hover:bg-[#f4f6fa]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <m.icon size={18} className={method === m.id ? 'text-[#2563eb]' : 'text-[#475569]'} />
                      <div>
                        <p className="text-sm font-medium text-[#0f172a]">{m.label}</p>
                        <p className="text-xs text-[#475569]">{m.sub}</p>
                      </div>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border ${
                        method === m.id ? 'border-[#2563eb] border-[5px]' : 'border-[#cbd5e1]'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handlePay}
                className="w-full py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg transition-colors"
              >
                Confirm {formatCurrency(amount)} payment
              </button>
            </div>
          )}

          {step === 'processing' && (
            <div className="py-12 text-center space-y-3">
              <Loader2 size={28} className="animate-spin text-[#2563eb] mx-auto" />
              <p className="text-sm font-medium text-[#0f172a]">Confirming payment...</p>
              <p className="text-xs text-[#475569]">Please wait a moment.</p>
            </div>
          )}

          {step === 'success' && (
            <div className="py-6 text-center space-y-4">
              <CheckCircle2 size={36} className="text-[#157347] mx-auto" />
              <h2 className="text-xl font-semibold text-[#0f172a]">Payment complete</h2>
              <p className="text-xs text-[#475569] font-mono tabular-nums">
                Receipt {receipt?.receiptNumber} · {receipt?.paymentMethod}
              </p>
              <button
                type="button"
                onClick={() => navigate('/patient/bookings')}
                className="px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg"
              >
                Return to my bookings
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}