import { Mail, Phone, MapPin, Heart, Instagram } from 'lucide-react';
import { Link } from 'react-router-dom';

const QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/products' },
  { label: 'Collections', to: '/collections' },
  { label: 'About', to: '/about' },
  { label: 'My Orders', to: '/orders' },
  { label: 'Track Order', to: '/track-order' },
  { label: 'Contact', to: '/contact' },
];

const CATEGORIES_LIST = [
  'Crochet Toys',
  'Mirror Work',
  'Handmade Purses',
  'Artisan Bangles',
  'Custom Gifts',
];

export default function Footer() {
  return (
    <footer className="bg-[#3A3A3A] text-white overflow-hidden relative">
      {/* Top wave */}
      <div className="w-full overflow-hidden leading-none">
        <svg viewBox="0 0 1440 60" className="w-full h-10 sm:h-12 fill-[#F5F1E8]" aria-hidden="true">
          <path d="M0,60 C480,0 960,0 1440,60 L1440,0 L0,0 Z" />
        </svg>
      </div>

      {/* Decorative blobs */}
      <div className="absolute top-20 -left-20 w-48 h-48 bg-[#6B8E7F]/10 blob pointer-events-none" />
      <div className="absolute bottom-20 -right-20 w-56 h-56 bg-[#9D6B7F]/10 blob pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-12 sm:pb-16 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 sm:gap-12 mb-12">
          {/* Brand column */}
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-full bg-[#6B8E7F] flex items-center justify-center shadow-sm overflow-hidden shrink-0">
                <img src="/logo.png" alt="Hath Ki Kala Logo" loading="lazy" className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="font-serif text-2xl font-light text-[#A8C5B8] block leading-tight">हाथ की कला</span>
                <span className="font-serif text-xs sm:text-sm font-light text-white/80">Stories Woven By Hand</span>
              </div>
            </div>
            <p className="font-sans text-sm text-white/75 leading-relaxed mb-6 font-light">
              Curated handcrafted collections, crochet toys, mirror-work accessories, and custom artisanal gifts crafted with love across India.
            </p>
            <div className="flex gap-3">
              <a
                href="https://www.instagram.com/hathkikala_shop/?hl=en"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Hath Ki Kala on Instagram"
                className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center hover:bg-[#6B8E7F] hover:text-white transition-all"
              >
                <Instagram size={18} className="text-white/85" />
              </a>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="font-serif text-base font-medium text-white mb-4">Quick Links</h3>
            <ul className="space-y-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="font-sans text-sm text-white/75 hover:text-[#A8C5B8] transition-colors inline-flex items-center gap-2 py-1 group font-light"
                  >
                    <span className="w-0 h-0.5 bg-[#6B8E7F] rounded-full group-hover:w-3 transition-all duration-300" />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-serif text-base font-medium text-white mb-4">Shop Collections</h3>
            <ul className="space-y-2.5">
              {CATEGORIES_LIST.map((cat) => (
                <li key={cat}>
                  <Link
                    to="/collections"
                    className="font-sans text-sm text-white/75 hover:text-[#A8C5B8] transition-colors inline-flex items-center gap-2 py-1 group font-light"
                  >
                    <span className="w-0 h-0.5 bg-[#6B8E7F] rounded-full group-hover:w-3 transition-all duration-300" />
                    {cat}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-serif text-base font-medium text-white mb-4">Get in Touch</h3>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <div className="w-9 h-9 bg-[#6B8E7F]/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Mail size={15} className="text-[#A8C5B8]" />
                </div>
                <div className="min-w-0">
                  <div className="font-sans text-xs text-white/60 mb-0.5">Email</div>
                  <a
                    href="mailto:hathkikalashop@gmail.com"
                    className="font-sans text-sm text-white/85 hover:text-[#A8C5B8] transition-colors font-light break-all"
                  >
                    hathkikalashop@gmail.com
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-9 h-9 bg-[#6B8E7F]/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Phone size={15} className="text-[#A8C5B8]" />
                </div>
                <div>
                  <div className="font-sans text-xs text-white/60 mb-0.5">WhatsApp</div>
                  <a
                    href="tel:+919313729507"
                    className="font-sans text-sm text-white/85 hover:text-[#A8C5B8] transition-colors font-light"
                  >
                    +91 9313729507
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-9 h-9 bg-[#6B8E7F]/20 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MapPin size={15} className="text-[#A8C5B8]" />
                </div>
                <div>
                  <div className="font-sans text-xs text-white/60 mb-0.5">Based in</div>
                  <span className="font-sans text-sm text-white/85 font-light">
                    Mumbai, Maharashtra, India
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-white/15 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="font-sans text-xs text-white/75 flex flex-wrap items-center justify-center gap-1.5 font-light">
            Made with <Heart size={12} className="text-[#A8C5B8] fill-[#A8C5B8]" /> by Hath Ki Kala · © {new Date().getFullYear()} All rights reserved
          </p>
          <div className="flex flex-wrap justify-center gap-5">
            <Link to="/about" className="font-sans text-xs text-white/75 hover:text-[#A8C5B8] transition-colors font-light py-1">
              About Us
            </Link>
            <Link to="/track-order" className="font-sans text-xs text-white/75 hover:text-[#A8C5B8] transition-colors font-light py-1">
              Track Order
            </Link>
            <Link to="/contact" className="font-sans text-xs text-white/75 hover:text-[#A8C5B8] transition-colors font-light py-1">
              Shipping &amp; Custom Orders
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
