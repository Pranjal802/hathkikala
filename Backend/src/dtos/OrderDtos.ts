import { z } from 'zod';
import { objectIdSchema } from './common.js';

const inlineAddressSchema = z.object({
  fullName: z.string().min(1),
  phone: z.string().min(10),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  postalCode: z.string().min(1),
  country: z.string().min(1),
});

// Either reference one of the user's saved addresses by id,
// or provide a full address inline (e.g. a one-off shipping address).
const inlineItemSchema = z.object({
  productId: objectIdSchema,
  variantSku: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(100),
});

export const createOrderSchema = z
  .object({
    addressId: objectIdSchema.optional(),
    shippingAddress: inlineAddressSchema.optional(),
    paymentMethod: z.enum(['cod', 'online', 'cashfree', 'upi_qr', 'razorpay', 'stripe', 'paypal']).optional(),
    paymentProof: z.string().trim().optional(),
    guestEmail: z.string().trim().email().optional(),
    guestPhone: z.string().trim().min(7).optional(),
    customizationNotes: z.string().trim().max(1000).optional(),
    items: z.array(inlineItemSchema).optional(),
  })
  .refine((data) => data.addressId || data.shippingAddress, {
    message: 'Provide either addressId or shippingAddress',
  });
export type CreateOrderDto = z.infer<typeof createOrderSchema>;
export type InlineAddressDto = z.infer<typeof inlineAddressSchema>;
