import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  Mail,
  RefreshCw,
  LogIn,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useStore } from '../context/StoreContext.jsx';

const verificationRequests = new Map();

function verifyTokenOnce(token) {
  if (!verificationRequests.has(token)) {
    const promise = api.verifyEmail({ token }).catch((err) => {
      throw err;
    });
    verificationRequests.set(token, promise);
  }
  return verificationRequests.get(token);
}

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setLoginOpen, showNotification } = useStore();

  const token = (searchParams.get('token') || '').trim();
  const initialEmail = (searchParams.get('email') || '').trim();

  const [status, setStatus] = useState(token ? 'verifying' : 'enter_code');
  const [detailMessage, setDetailMessage] = useState('');
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [codeInput, setCodeInput] = useState('');
  const [submittingCode, setSubmittingCode] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState(null);

  const runTokenVerification = useCallback(
    async (forceRetry = false) => {
      if (!token) return;
      if (forceRetry) {
        verificationRequests.delete(token);
      }

      setStatus('verifying');
      setDetailMessage('');

      try {
        const res = await verifyTokenOnce(token);
        setStatus('success');
        setDetailMessage(res?.message || 'Your Hathkikala account is now verified and ready.');
      } catch (err) {
        const code = err?.code;
        if (code === 'TOKEN_EXPIRED' || code === 'CODE_EXPIRED') {
          setStatus('expired');
          setDetailMessage(err.message);
        } else if (code === 'ALREADY_VERIFIED') {
          setStatus('already_verified');
          setDetailMessage(err.message);
        } else if (code === 'INVALID_TOKEN' || code === 'INVALID_CODE') {
          setStatus('invalid');
          setDetailMessage(err.message);
        } else {
          setStatus('error');
          setDetailMessage(err?.message || 'We could not complete verification right now.');
        }
      }
    },
    [token]
  );

  useEffect(() => {
    if (token) {
      runTokenVerification(false);
    }
  }, [token, runTokenVerification]);

  const handleGoToLogin = () => {
    navigate('/');
    setTimeout(() => setLoginOpen(true), 50);
  };

  const handleVerifyCodeSubmit = async (e) => {
    e.preventDefault();
    const email = emailInput.trim();
    const code = codeInput.replace(/\D/g, '').trim();

    if (!email) {
      showNotification('Please enter your registered email address.', 'error');
      return;
    }
    if (code.length !== 6) {
      showNotification('Please enter a valid 6-digit verification code.', 'error');
      return;
    }

    setSubmittingCode(true);
    setResendFeedback(null);
    try {
      const res = await api.verifyEmail({ email, code });
      setStatus('success');
      setDetailMessage(res?.message || 'Email verified successfully!');
      showNotification(res?.message || 'Email verified successfully!');
    } catch (err) {
      const codeErr = err?.code;
      if (codeErr === 'ALREADY_VERIFIED') {
        setStatus('already_verified');
        setDetailMessage(err.message);
      } else if (codeErr === 'CODE_EXPIRED') {
        setStatus('expired');
        setDetailMessage(err.message);
      } else {
        showNotification(err?.message || 'Verification failed', 'error');
        setResendFeedback({ type: 'error', text: err?.message || 'Invalid verification code.' });
      }
    } finally {
      setSubmittingCode(false);
    }
  };

  const handleResend = async (e) => {
    if (e) e.preventDefault();
    const email = emailInput.trim();
    if (!email) {
      showNotification('Please enter your email address.', 'error');
      return;
    }

    setResending(true);
    setResendFeedback(null);
    try {
      const res = await api.resendVerification(email);
      const msg = res?.message || 'A new 6-digit verification code has been sent.';
      setResendFeedback({ type: 'success', text: msg });
      showNotification(msg);
      if (status === 'expired' || status === 'invalid') {
        setStatus('enter_code');
        setCodeInput('');
      }
    } catch (err) {
      const msg = err?.message || 'Failed to resend verification code.';
      setResendFeedback({ type: 'error', text: msg });
      showNotification(msg, 'error');
    } finally {
      setResending(false);
    }
  };

  const showResendForm = status === 'expired' || status === 'invalid' || status === 'error';

  return (
    <div className="bg-[#FFF8F2] min-h-[75vh] py-16 px-4 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-[#EFE7DD] overflow-hidden">
        {/* Top Banner */}
        <div className="bg-gradient-to-br from-[#C97C5D] to-[#D8A7B1] px-8 py-7 text-center text-white">
          <span className="inline-block text-[11px] font-bold uppercase tracking-[3px] text-white/90 mb-1">
            Hath Ki Kala
          </span>
          <h1 className="font-serif text-3xl font-bold">Email Verification</h1>
        </div>

        <div className="p-8 text-center space-y-6">
          {status === 'enter_code' && (
            <form onSubmit={handleVerifyCodeSubmit} className="space-y-4 text-left">
              <div className="text-center space-y-2 pb-2">
                <div className="w-14 h-14 rounded-2xl bg-[#F5E6DA] flex items-center justify-center mx-auto">
                  <ShieldCheck size={28} className="text-[#C97C5D]" />
                </div>
                <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                  Enter Verification Code
                </h2>
                <p className="text-xs text-[#5C4033]/75">
                  Enter your email and the 6-digit verification code sent from hathkikalashop@gmail.com.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5C4033] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#C97C5D]"
                  />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#F5E6DA] pl-11 pr-4 py-3 rounded-2xl text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5C4033] mb-1.5">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full bg-[#F5E6DA] text-center tracking-[0.45em] text-2xl font-mono font-bold py-3.5 rounded-2xl border-2 border-rose-200 text-[#3E2C23] focus:outline-none focus:border-[#C97C5D]"
                />
              </div>

              {resendFeedback && (
                <p
                  className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                    resendFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {resendFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingCode || codeInput.length < 6}
                className="w-full bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white py-3.5 rounded-2xl font-bold text-sm shadow-md hover:shadow-lg transition disabled:opacity-50"
              >
                {submittingCode ? 'Verifying your email...' : 'Verify Email'}
              </button>

              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="text-[#C97C5D] font-bold hover:underline inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                  {resending ? 'Sending...' : 'Resend Verification Code'}
                </button>
                <button
                  type="button"
                  onClick={handleGoToLogin}
                  className="text-gray-500 hover:text-gray-700 font-semibold"
                >
                  Go to Sign In
                </button>
              </div>
            </form>
          )}

          {status === 'verifying' && (
            <div className="space-y-4 py-4">
              <div className="w-16 h-16 rounded-2xl bg-[#F5E6DA] flex items-center justify-center mx-auto">
                <Loader2 size={32} className="text-[#C97C5D] animate-spin" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Verifying your email...
              </h2>
              <p className="text-sm text-[#5C4033]/75">
                Please wait a moment while we confirm your verification.
              </p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4 py-2">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={34} className="text-emerald-600" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Email verified successfully!
              </h2>
              <p className="text-sm text-[#5C4033]/80">
                {detailMessage || 'Your account is verified. You can now sign in and start shopping.'}
              </p>
              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={handleGoToLogin}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white font-bold text-sm shadow-md hover:shadow-lg transition"
                >
                  <LogIn size={16} /> Go to Sign In
                </button>
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl bg-[#F5F1E8] text-[#3E2C23] font-bold text-sm hover:bg-[#E8DDD0] transition"
                >
                  Explore Shop
                </Link>
              </div>
            </div>
          )}

          {status === 'already_verified' && (
            <div className="space-y-4 py-2">
              <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center mx-auto">
                <Info size={34} className="text-sky-600" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Email already verified.
              </h2>
              <p className="text-sm text-[#5C4033]/80">
                {detailMessage || 'Your email address has already been verified. Please sign in to continue.'}
              </p>
              <div className="pt-2">
                <button
                  onClick={handleGoToLogin}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white font-bold text-sm shadow-md hover:shadow-lg transition"
                >
                  <LogIn size={16} /> Sign In Now
                </button>
              </div>
            </div>
          )}

          {status === 'expired' && (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                <Clock size={34} className="text-amber-600" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Verification code expired.
              </h2>
              <p className="text-sm text-[#5C4033]/80">
                Verification codes are valid for 30 minutes. Enter your email below to receive a fresh 6-digit code.
              </p>
            </div>
          )}

          {status === 'invalid' && (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
                <XCircle size={34} className="text-rose-500" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Invalid verification link.
              </h2>
              <p className="text-sm text-[#5C4033]/80">
                {detailMessage || 'This verification link is invalid or has been replaced by a newer code.'}
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
                <AlertTriangle size={34} className="text-rose-500" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#3E2C23]">
                Something went wrong.
              </h2>
              <p className="text-sm text-[#5C4033]/80">
                {detailMessage || 'We ran into a temporary issue while verifying your email.'}
              </p>
              <button
                onClick={() => runTokenVerification(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5F1E8] text-[#3E2C23] font-bold text-xs hover:bg-[#E8DDD0] transition"
              >
                <RefreshCw size={14} /> Try Again
              </button>
            </div>
          )}

          {showResendForm && (
            <form
              onSubmit={handleResend}
              className="mt-4 pt-6 border-t border-[#EFE7DD] text-left space-y-3"
            >
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5C4033]">
                Resend Verification Code
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#C97C5D]"
                />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full bg-[#F5E6DA] pl-11 pr-4 py-3 rounded-2xl text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                />
              </div>

              {resendFeedback && (
                <p
                  className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                    resendFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {resendFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={resending}
                className="w-full bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white py-3 rounded-2xl font-bold text-sm shadow-md hover:shadow-lg transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <RefreshCw size={15} className={resending ? 'animate-spin' : ''} />
                {resending ? 'Sending...' : 'Resend Verification Code'}
              </button>

              <p className="text-center text-[11px] text-gray-500 pt-2">
                Need help? Contact us at{' '}
                <a
                  href="mailto:hathkikalashop@gmail.com"
                  className="text-[#C97C5D] font-semibold hover:underline"
                >
                  hathkikalashop@gmail.com
                </a>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
