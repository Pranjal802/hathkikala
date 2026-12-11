import { motion } from "framer-motion";
import { Camera } from "lucide-react";

// IMPORT GALLERY IMAGES
import greenBangles from "../assets/green_bangles.jpeg";
import redBangles from "../assets/red.jpeg";
import bridalBangles from "../assets/bridal_bangles.jpeg";
import banglesModel from "../assets/bangles_model.png";
import sareePin from "../assets/saree_pin.jpeg";
import blouse from "../assets/blouse.jpeg";
import purseModel from "../assets/purse_model.png";
import purse2Model from "../assets/purse2_model.png";

const GALLERY_ITEMS = [
  {
    id: 1,
    image: greenBangles,
    label: "Elegant Green Bangles",
    category: "Handmade Bangles",
    tall: false,
  },
  {
    id: 2,
    image: bridalBangles,
    label: "Bridal Bangles Collection",
    category: "Traditional Jewelry",
    tall: true,
  },
  {
    id: 3,
    image: redBangles,
    label: "Traditional Red Bangles",
    category: "Festival Collection",
    tall: false,
  },
  {
    id: 4,
    image: sareePin,
    label: "Designer Saree Pin",
    category: "Fashion Accessories",
    tall: false,
  },
  {
    id: 5,
    image: blouse,
    label: "Mirror Work Blouse",
    category: "Embroidery Design",
    tall: true,
  },
  {
    id: 6,
    image: purseModel,
    label: "Handstitched Velvet Clutch",
    category: "Artisanal Purses",
    tall: false,
  },
  {
    id: 7,
    image: purse2Model,
    label: "Royal Embroidered Model Purse",
    category: "Luxury Accessories",
    tall: true,
  },
  {
    id: 8,
    image: banglesModel,
    label: "Royal Model Bangle Collection",
    category: "Kundan Jewelry",
    tall: false,
  },
];

export default function GallerySection() {
  return (
    <section
      id="gallery"
      className="py-24 bg-gradient-to-b from-white to-[#F7F3EE] relative overflow-hidden"
    >
      {/* Decorative Glow */}
      <div className="absolute top-0 left-0 w-52 h-52 bg-[#EADFD3] opacity-30 blur-3xl rounded-full"></div>
      <div className="absolute bottom-0 right-0 w-60 h-60 bg-[#DCCFC0] opacity-20 blur-3xl rounded-full"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-20"
        >
          <span className="inline-flex items-center gap-2 text-sm tracking-[5px] uppercase text-[#6B8E7F] mb-4 font-medium">
            <Camera size={14} className="text-[#6B8E7F]" />
            Handmade Gallery
          </span>

          <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#3A3A3A] mb-6 leading-tight">
            A Collection Of <br />
            <span className="text-[#7A9B8C]">
              Beautiful Handmade Creations
            </span>
          </h2>

          <div className="w-24 h-1 bg-[#7A9B8C] mx-auto rounded-full mb-6"></div>

          <p className="text-[#5A5A5A] max-w-3xl mx-auto text-lg leading-relaxed font-light">
            Explore our handcrafted collection featuring elegant bangles,
            embroidery work, saree pins, purses, and traditional handmade
            accessories designed with creativity and love.
          </p>
        </motion.div>

        {/* Responsive Grid (uniform row heights on mobile/tablet, crisp cards on desktop) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {GALLERY_ITEMS.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              whileHover={{ y: -6 }}
              className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] shadow-md hover:shadow-2xl group"
            >
              {/* Image Container */}
              <div className="relative overflow-hidden aspect-[4/5]">
                <img
                  src={item.image}
                  loading="lazy"
                  alt={item.label}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />

                {/* Top Category Badge */}
                <div className="absolute top-4 left-4 bg-white/15 backdrop-blur-md border border-white/20 text-white text-[11px] px-3.5 py-1.5 rounded-full tracking-[2px] uppercase shadow-md">
                  {item.category}
                </div>

                {/* Bottom Content */}
                <div className="absolute bottom-0 left-0 w-full p-5 sm:p-6">
                  <h3 className="font-serif text-xl sm:text-2xl text-white mb-3 leading-snug">
                    {item.label}
                  </h3>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/85 text-xs sm:text-sm tracking-wide">
                      Handmade Collection
                    </span>

                    <a
                      href="https://www.instagram.com/hathkikala_shop/?hl=en"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${item.label} on Instagram`}
                      className="w-11 h-11 bg-white rounded-full flex items-center justify-center shadow-xl hover:scale-110 transition-transform shrink-0"
                      title="View on Instagram"
                    >
                      <Camera size={19} className="text-[#6B8E7F]" />
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}