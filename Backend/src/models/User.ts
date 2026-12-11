import mongoose, { Schema, type HydratedDocument, Types } from 'mongoose';

// Embedded sub-shape: an address only makes sense inside a User.
export interface IAddress {
  _id?: Types.ObjectId;
  label: string; // e.g. "Home", "Work", "Other"
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

const AddressSchema = new Schema<IAddress>({
  label: { type: String, default: 'Home' },
  fullName: { type: String, required: true },
  phone: { type: String, required: true },
  line1: { type: String, required: true },
  line2: { type: String },
  landmark: { type: String },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
  country: { type: String, required: true, default: 'India' },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

export interface INotificationPreferences {
  orderUpdatesSms: boolean;
  orderUpdatesWhatsapp: boolean;
  orderUpdatesEmail: boolean;
  promotionalMessages: boolean;
}

// Plain data shape - use this everywhere except when you actually have
// a fetched Mongoose document in hand.
export interface IUser {
  // username: string;
  name: string;
  email: string;
  phone?: string;
  password: string;
  profilePhoto?: string;

  role: 'customer' | 'admin' | 'user';

  isEmailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  emailVerificationUsedToken?: string;

  isPhoneVerified: boolean;
  passwordResetToken?: string;
  passwordResetExpires?: Date;

  notificationPreferences: INotificationPreferences;

  refreshTokens: string[];

  addresses: IAddress[];

  isAnonymized?: boolean;
  anonymizedAt?: Date;

  isActive: boolean;
}

const userSchema = new Schema<IUser>({
  // username: { type: String, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: false, unique: true, sparse: true, trim: true },
  password: { type: String, required: true, select: false }, // store bcrypt hash, never plain text
  profilePhoto: { type: String },

  role: { type: String, enum: ['customer', 'admin', 'user'], default: 'customer' },

  isEmailVerified: { type: Boolean, default: false },
  emailVerificationToken: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },
  emailVerificationUsedToken: { type: String, select: false },

  isPhoneVerified: { type: Boolean, default: false },
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },

  notificationPreferences: {
    orderUpdatesSms: { type: Boolean, default: true },
    orderUpdatesWhatsapp: { type: Boolean, default: true },
    orderUpdatesEmail: { type: Boolean, default: true },
    promotionalMessages: { type: Boolean, default: false },
  },

  refreshTokens: [{ type: String, select: false }],

  addresses: [AddressSchema],

  isAnonymized: { type: Boolean, default: false },
  anonymizedAt: { type: Date },

  isActive: { type: Boolean, default: true },
}, { timestamps: true });

// Never leak sensitive fields when a user document is serialized to JSON
userSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    delete ret.password;
    delete ret.refreshTokens;
    delete ret.emailVerificationToken;
    delete ret.emailVerificationExpires;
    delete ret.emailVerificationUsedToken;
    delete ret.passwordResetToken;
    delete ret.passwordResetExpires;
    return ret;
  },
});

// Type to use whenever you have an actual fetched/saved document
export type UserDocument = HydratedDocument<IUser>;

export default mongoose.model('User', userSchema);