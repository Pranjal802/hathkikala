import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  Heart,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '525544862520-i9nt4oigpkl7gmddbe1jimrb306jc541.apps.googleusercontent.com';

export default function LoginModal() {
  const { loginOpen, setLoginOpen, login, signup, googleLogin, showNotification } = useStore();
  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'verify-pending'
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [verificationNotice, setVerificationNotice] = useState('');
  const [emailSentOk, setEmailSentOk] = useState(true);
  const [loginUnverifiedPrompt, setLoginUnverifiedPrompt] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  useEffect(() => {
    if (!loginOpen) {
      setLoginUnverifiedPrompt(false);
    }
  }, [loginOpen]);

  // Initialize Google Sign-In SDK
  useEffect(() => {
    if (!loginOpen || tab === 'verify-pending') return;

    const initGoogle = () => {
      if (window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (response) => {
              if (response.credential) {
                setLoading(true);
                try {
                  await googleLogin(response.credential);
                } catch (err) {
                  showNotification(err.message || 'Google Authentication failed', 'error');
                } finally {
                  setLoading(false);
                }
              }
            },
          });

          const container = document.getElementById('google-signin-container');
          if (container) {
            container.innerHTML = '';
            const btnWidth = Math.min(320, Math.max(220, window.innerWidth - 96));
            window.google.accounts.id.renderButton(container, {
              theme: 'outline',
              size: 'large',
              width: btnWidth,
              text: tab === 'login' ? 'signin_with' : 'signup_with',
              shape: 'pill',
            });
          }
        } catch (e) {
          console.warn('Google Auth init note:', e);
        }
      }
    };

    if (!window.google?.accounts?.id) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.body.appendChild(script);
    } else {
      setTimeout(initGoogle, 100);
    }
  }, [loginOpen, tab, googleLogin, showNotification]);

  if (!loginOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginUnverifiedPrompt(false);

    try {
      if (tab === 'login') {
        await login(form.email, form.password);
      } else if (tab === 'register') {
        const res = await signup({
          name: form.name || form.email.split('@')[0],
          email: form.email,
          phone: form.phone,
          password: form.password,
        });

        if (res?.requiresVerification) {
          setUnverifiedEmail(res.email || form.email);
          setVerificationCode('');
          setEmailSentOk(res.emailSent !== false);
          setVerificationNotice(
            res.message ||
              'Your account has been created successfully! Please check your email for the 6-digit verification code.'
          );
          setTab('verify-pending');
          showNotification(
            res.message ||
              'Your account has been created successfully! Please check your email for the 6-digit verification code.',
            res.emailSent === false ? 'error' : 'success'
          );
        }
      }
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        const targetEmail = err.data?.email || form.email;
        setUnverifiedEmail(targetEmail);
        setLoginUnverifiedPrompt(true);
        showNotification('Please verify your email address before logging in.', 'error');
      } else if (err.code === 'EMAIL_EXISTS_UNVERIFIED') {
        const targetEmail = err.data?.email || form.email;
        setUnverifiedEmail(targetEmail);
        setVerificationCode('');
        setEmailSentOk(true);
        setVerificationNotice(err.message);
        setTab('verify-pending');
        showNotification(err.message, 'info');
      } else {
        showNotification(err.message || 'Authentication failed', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    const cleanCode = verificationCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      showNotification('Please enter the 6-digit verification code.', 'error');
      return;
    }

    setVerifying(true);
    try {
      const res = await api.verifyEmail({ email: unverifiedEmail, code: cleanCode });
      showNotification(res?.message || 'Email verified successfully! You can now sign in.');
      setVerificationCode('');
      setForm((prev) => ({ ...prev, email: unverifiedEmail }));
      setLoginUnverifiedPrompt(false);
      setTab('login');
    } catch (err) {
      if (err.code === 'ALREADY_VERIFIED') {
        showNotification('Your email is already verified. Please sign in.', 'info');
        setForm((prev) => ({ ...prev, email: unverifiedEmail }));
        setTab('login');
      } else {
        showNotification(err.message || 'Invalid or expired verification code', 'error');
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResendVerification = async () => {
    const emailToSend = (unverifiedEmail || form.email || '').trim();
    if (!emailToSend) {
      showNotification('Please enter your email address first.', 'error');
      return;
    }

    setResending(true);
    try {
      const res = await api.resendVerification(emailToSend);
      setEmailSentOk(true);
      setVerificationCode('');
      setVerificationNotice(
        res.message || `A new 6-digit verification code has been sent to ${emailToSend}.`
      );
      showNotification(res.message || `Verification code sent to ${emailToSend}`);
    } catch (err) {
      showNotification(err.message || 'Failed to resend verification code', 'error');
    } finally {
      setResending(false);
    }
  };

  return (
    <AnimatePresence>
      {loginOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLoginOpen(false)}
            className="fixed inset-0 bg-[#3E2C23]/50 backdrop-blur-sm z-50"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          >
            <div className="bg-[#FFF8F2] rounded-4xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto border border-rose-100 my-auto custom-scrollbar">
              {/* Header */}
              <div className="relative bg-gradient-to-br from-[#C97C5D] to-[#D8A7B1] p-6 sm:p-7 text-center overflow-hidden">
                <button
                  id="login-close-btn"
                  onClick={() => setLoginOpen(false)}
                  aria-label="Close login modal"
                  className="absolute top-3.5 right-3.5 w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-white hover:bg-white/40 transition-all"
                >
                  <X size={16} />
                </button>
                <div className="relative">
                  <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-2">
                    {tab === 'verify-pending' ? (
                      <ShieldCheck size={24} className="text-white" />
                    ) : (
                      <Sparkles size={22} className="text-white" />
                    )}
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-white mb-1 flex items-center justify-center gap-2">
                    {tab === 'verify-pending' ? (
                      <>Verify Your Email</>
                    ) : tab === 'login' ? (
                      <><Sparkles size={20} /> Welcome Back!</>
                    ) : (
                      <><Heart size={20} className="fill-white" /> Join Our Family</>
                    )}
                  </h2>
                  <p className="font-sans text-xs text-white/90">
                    {tab === 'verify-pending'
                      ? `Enter the 6-digit code sent to ${unverifiedEmail}`
                      : tab === 'login'
                      ? 'Sign in to access your cart & orders'
                      : 'Create your handmade account'}
                  </p>
                </div>
              </div>

              {/* Tab switcher */}
              {tab !== 'verify-pending' && (
                <div className="flex mx-6 mt-4 bg-[#F5E6DA] rounded-2xl p-1">
                  {[
                    ['login', 'Sign In'],
                    ['register', 'Register'],
                  ].map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => {
                        setTab(val);
                        setLoginUnverifiedPrompt(false);
                      }}
                      className={`flex-1 py-2 rounded-xl font-sans text-xs font-bold transition-all duration-300 ${
                        tab === val
                          ? 'bg-white text-[#C97C5D] shadow-sm'
                          : 'text-[#5C4033]/60 hover:text-[#5C4033]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* Form Views */}
              {tab === 'verify-pending' ? (
                <form className="px-6 py-6 space-y-4 text-center" onSubmit={handleVerifyCode}>
                  <div
                    className={`p-3.5 rounded-2xl border text-left flex items-start gap-2.5 ${
                      emailSentOk
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    {emailSentOk ? (
                      <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                    )}
                    <p className="text-xs leading-relaxed font-semibold">
                      {verificationNotice ||
                        'Your account has been created successfully! Please check your email for the 6-digit verification code.'}
                    </p>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="block text-xs font-bold text-[#5C4033] uppercase tracking-wider text-center">
                      Enter 6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                      className="w-full bg-[#F5E6DA] text-center tracking-[0.45em] text-2xl font-mono font-bold py-3.5 rounded-2xl border-2 border-rose-200 text-[#3E2C23] focus:outline-none focus:border-[#C97C5D]"
                    />
                    <p className="text-[11px] text-center text-[#5C4033]/70">
                      Code expires in 30 minutes.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={verifying || verificationCode.length < 6}
                    className="w-full bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white py-3.5 rounded-2xl font-sans font-bold text-sm shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                  >
                    {verifying ? 'Verifying Code...' : 'Verify Email'}
                  </button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={resending}
                      className="text-[#C97C5D] font-bold hover:underline flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                      {resending ? 'Sending...' : 'Resend Code'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTab('login');
                        setLoginUnverifiedPrompt(false);
                      }}
                      className="text-gray-500 hover:text-gray-700 flex items-center gap-1"
                    >
                      <ArrowLeft size={13} /> Back to Sign In
                    </button>
                  </div>
                </form>
              ) : (
                <div className="px-6 py-5 space-y-4">
                  {/* Google Login Section */}
                  <div className="flex flex-col items-center space-y-2 pb-1 border-b border-rose-100">
                    <div
                      id="google-signin-container"
                      className="flex justify-center w-full min-h-[44px]"
                    ></div>
                    <div className="relative w-full text-center my-2">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-gray-200"></div>
                      </div>
                      <span className="relative bg-[#FFF8F2] px-3 text-[11px] font-bold text-gray-400 uppercase">
                        or continue with email
                      </span>
                    </div>
                  </div>

                  {tab === 'login' && loginUnverifiedPrompt && (
                    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            Please verify your email address before logging in.
                          </p>
                          <p className="text-amber-800/80 mt-0.5">
                            Enter the 6-digit code sent to {unverifiedEmail} or request a new one.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setVerificationCode('');
                            setEmailSentOk(true);
                            setVerificationNotice(
                              `Enter the 6-digit verification code sent to ${unverifiedEmail}.`
                            );
                            setTab('verify-pending');
                          }}
                          className="text-[#3E2C23] font-bold underline hover:text-[#C97C5D]"
                        >
                          Enter Verification Code
                        </button>
                        <button
                          type="button"
                          onClick={handleResendVerification}
                          disabled={resending}
                          className="inline-flex items-center gap-1.5 text-[#C97C5D] font-bold hover:underline disabled:opacity-50"
                        >
                          <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                          {resending ? 'Sending...' : 'Resend Code'}
                        </button>
                      </div>
                    </div>
                  )}

                  <form className="space-y-3" onSubmit={handleSubmit}>
                    {tab === 'register' && (
                      <>
                        <div className="relative">
                          <User
                            size={16}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D8A7B1]"
                          />
                          <input
                            type="text"
                            placeholder="Full Name"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            required
                            className="w-full bg-[#F5E6DA] pl-11 pr-4 py-3 rounded-2xl font-sans text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                          />
                        </div>

                        <div className="relative">
                          <User
                            size={16}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D8A7B1]"
                          />
                          <input
                            type="tel"
                            placeholder="Phone Number"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            required
                            className="w-full bg-[#F5E6DA] pl-11 pr-4 py-3 rounded-2xl font-sans text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                          />
                        </div>
                      </>
                    )}

                    <div className="relative">
                      <Mail
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D8A7B1]"
                      />
                      <input
                        type="email"
                        placeholder="Email address"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        required
                        className="w-full bg-[#F5E6DA] pl-11 pr-4 py-3 rounded-2xl font-sans text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                      />
                    </div>

                    <div className="relative">
                      <Lock
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[#D8A7B1]"
                      />
                      <input
                        type={showPass ? 'text' : 'password'}
                        placeholder="Password"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        required
                        minLength={tab === 'register' ? 6 : undefined}
                        className="w-full bg-[#F5E6DA] pl-11 pr-11 py-3 rounded-2xl font-sans text-sm text-[#3E2C23] placeholder-[#5C4033]/40 focus:outline-none focus:ring-2 focus:ring-[#D8A7B1]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#D8A7B1] hover:text-[#C97C5D] transition-colors"
                      >
                        {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full bg-gradient-to-r from-[#C97C5D] to-[#D8A7B1] text-white py-3.5 rounded-2xl font-sans font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50 mt-2"
                    >
                      {loading
                        ? tab === 'login'
                          ? 'Signing In...'
                          : 'Creating Account...'
                        : tab === 'login'
                        ? 'Sign In'
                        : 'Create Account'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
