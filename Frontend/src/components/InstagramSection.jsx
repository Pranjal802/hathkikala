import { motion } from 'framer-motion';
import { Camera, ExternalLink, Heart, ShoppingBag, Sparkles, Gift, Scissors, Flower2 } from 'lucide-react';

const INSTAGRAM_URL = 'https://www.instagram.com/hathkikala_shop/?hl=en';

const INSTAGRAM_POSTS = [
  { Icon: Flower2, bg: 'from-[#D8A7B1] to-[#edc5cc]', likes: '1.2k', label: 'New drop!' },
  { Icon: Sparkles, bg: 'from-[#9CAF88] to-[#b8c9a8]', likes: '876', label: 'Artisan craft' },
  { Icon: ShoppingBag, bg: 'from-[#C97C5D] to-[#d99a80]', likes: '2.1k', label: 'Mirror magic' },
  { Icon: Gift, bg: 'from-[#D4A373] to-[#e0b98a]', likes: '934', label: 'Gift ready!' },
  { Icon: Scissors, bg: 'from-[#D8A7B1] to-[#C97C5D]', likes: '756', label: 'Process reel' },
  { Icon: Heart, bg: 'from-[#9CAF88] to-[#D4A373]', likes: '1.8k', label: 'Festive collection' },
];

export default function InstagramSection() {
  return (
    <section className="py-16 sm:py-24 bg-[#F5E6DA]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10 sm:mb-12"
        >
          <div className="inline-flex items-center gap-2 mb-4">
            <Camera size={20} className="text-[#C97C5D]" />
            <span className="font-sans text-sm font-medium text-[#C97C5D] bg-white px-4 py-1.5 rounded-full shadow-soft">
              @hathkikala_shop
            </span>
          </div>
          <h2 className="font-serif text-3xl sm:text-5xl font-bold text-[#3E2C23] mb-4">
            Follow Our <span className="text-gradient italic">Handmade Journey</span>
            <Heart size={22} className="inline-block ml-2 text-[#C97C5D] fill-[#C97C5D] align-middle" />
          </h2>
          <p className="font-sans text-sm sm:text-base text-[#5C4033]/75 max-w-xl mx-auto">
            Behind the scenes, new launches, and happy unboxings — join our cozy community!
          </p>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {INSTAGRAM_POSTS.map((post, i) => {
            const Icon = post.Icon;
            return (
              <motion.a
                key={i}
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${post.label} on Instagram`}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
                className="group relative rounded-2xl overflow-hidden aspect-square shadow-soft hover:shadow-hover block"
              >
                <div className={`w-full h-full bg-gradient-to-br ${post.bg} flex flex-col items-center justify-center gap-2`}>
                  <div className="w-12 h-12 bg-white/25 rounded-xl flex items-center justify-center">
                    <Icon size={26} className="text-white" />
                  </div>
                  <span className="font-sans text-[11px] font-medium text-white/90">{post.label}</span>
                </div>

                <div className="absolute inset-0 bg-[#3E2C23]/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                  <Camera size={20} className="text-white" />
                  <span className="font-sans text-xs text-white font-medium flex items-center gap-1">
                    <Heart size={12} className="fill-white text-white" /> {post.likes}
                  </span>
                  <ExternalLink size={14} className="text-white/80" />
                </div>
              </motion.a>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-center mt-8"
        >
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 min-h-[48px] bg-white border-2 border-[#D8A7B1] text-[#3E2C23] px-7 py-3 rounded-full font-sans font-semibold hover:bg-[#D8A7B1] hover:text-white transition-all shadow-soft hover:shadow-card"
          >
            <Camera size={17} />
            Follow @hathkikala_shop
          </a>
        </motion.div>
      </div>
    </section>
  );
}
