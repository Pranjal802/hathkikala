import { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Sparkles, CheckCircle2 } from "lucide-react";
import { api } from "../services/api.js";
import { useStore } from "../context/StoreContext.jsx";

export default function NewsletterSection() {
  const { showNotification } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubscribe = async (e) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      await api.createSupportTicket({
        customerName: cleaned.split("@")[0] || "Subscriber",
        email: cleaned,
        subject: "Newsletter Subscription",
        message: "Subscribed to Hath Ki Kala handmade updates and festive launches.",
      });
      setSubscribed(true);
      setEmail("");
      showNotification("Subscribed! Watch your inbox for handmade launches.");
    } catch (err) {
      const msg = err?.message || "Could not subscribe right now. Please try again.";
      setErrorMsg(msg);
      showNotification(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="newsletter" className="relative overflow-hidden bg-gradient-to-b from-white to-[#F7F3EE] py-14 sm:py-20">
      {/* Decorative Glow */}
      <div className="absolute top-10 left-10 h-44 w-44 rounded-full bg-[#EADFD3] opacity-30 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 h-60 w-60 rounded-full bg-[#DCCFC0] opacity-20 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative overflow-hidden rounded-[28px] sm:rounded-[36px] bg-gradient-to-br from-[#6B8E7F] via-[#7A9B8C] to-[#8AA89A] px-5 py-10 sm:px-12 sm:py-14 text-white shadow-2xl"
        >
          {/* Decorative Elements */}
          <div className="absolute top-0 right-0 h-64 w-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 h-52 w-52 rounded-full bg-[#F5EBDD]/20 blur-3xl pointer-events-none" />

          {/* Top Icon */}
          <div className="mx-auto mb-6 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-white/20 bg-white/15 backdrop-blur-md">
            <Sparkles size={26} className="text-[#F5EBDD]" />
          </div>

          {/* Heading */}
          <div className="mx-auto max-w-3xl text-center">
            <span className="mb-3 inline-flex items-center gap-2 text-xs sm:text-sm font-medium uppercase tracking-[3px] sm:tracking-[4px] text-[#F5EBDD]">
              <Sparkles size={12} className="text-[#F5EBDD]" /> Stay Connected
            </span>

            <h2 className="font-serif text-2xl sm:text-4xl lg:text-5xl leading-tight mb-4">
              Get Exclusive Handmade
              <br />
              Collections &amp; Updates
            </h2>

            <p className="mb-8 text-sm sm:text-lg leading-relaxed text-white/90">
              Subscribe to receive updates about our latest handmade collections,
              festive launches, exclusive accessories, and handcrafted designs.
            </p>
          </div>

          {subscribed ? (
            <div className="mx-auto max-w-xl rounded-2xl bg-white/15 border border-white/25 p-5 text-center space-y-2 backdrop-blur-md">
              <CheckCircle2 size={28} className="mx-auto text-[#F5EBDD]" />
              <p className="font-semibold text-base">Thank you for subscribing!</p>
              <p className="text-xs sm:text-sm text-white/85">
                You are on our list for new handmade drops and festive offers.
              </p>
              <button
                type="button"
                onClick={() => setSubscribed(false)}
                className="text-xs underline text-[#F5EBDD] hover:text-white pt-1"
              >
                Subscribe another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} noValidate className="mx-auto max-w-2xl">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <div className="relative flex-1">
                  <label htmlFor="newsletter-email" className="sr-only">
                    Email address
                  </label>
                  <Mail
                    className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 text-white/80 pointer-events-none"
                    size={18}
                  />
                  <input
                    id="newsletter-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    placeholder="Enter your email address"
                    className="w-full min-h-[48px] rounded-full border border-white/25 bg-white/15 py-3.5 pl-12 sm:pl-14 pr-5 text-sm sm:text-base text-white placeholder:text-white/75 backdrop-blur-md transition-all duration-300 focus:border-[#F5EBDD] focus:outline-none focus:ring-2 focus:ring-[#F5EBDD]/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] whitespace-nowrap rounded-full bg-[#F5EBDD] px-7 py-3.5 font-semibold text-[#3E2C23] shadow-xl transition-all duration-300 hover:bg-white disabled:opacity-60"
                >
                  {submitting ? "Subscribing..." : "Subscribe Now"}
                </button>
              </div>
              {errorMsg && (
                <p className="mt-2.5 text-center text-xs font-semibold text-rose-100 bg-rose-900/30 rounded-xl py-1.5 px-3">
                  {errorMsg}
                </p>
              )}
            </form>
          )}

          <div className="mt-6 text-center">
            <p className="text-xs sm:text-sm tracking-wide text-white/85 flex items-center justify-center gap-2">
              <Sparkles size={14} className="text-white/85 shrink-0" /> No spam, only handmade updates &amp; special offers.
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
