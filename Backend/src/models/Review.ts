import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IReview extends Document {
  productId?: Types.ObjectId;
  userId?: Types.ObjectId;
  customerName: string;
  customerEmail?: string;
  productName?: string;
  rating: number; // 1-5
  comment: string;
  status: 'approved' | 'pending' | 'rejected';
  adminReply?: string;
  isVerifiedPurchase: boolean;
  createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, trim: true, lowercase: true },
    productName: { type: String, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    status: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'approved' },
    adminReply: { type: String },
    isVerifiedPurchase: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IReview>('Review', reviewSchema);
