import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Order, { type IOrderItem } from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { toOrderResponse } from '../utils/toOrderResponse.js';
import { toCartResponse } from '../utils/toCartResponse.js';
import type { CreateOrderDto } from '../dtos/OrderDtos.js';
import User from '../models/User.js';
import { sendOrderConfirmationEmail, sendShippingUpdateEmail } from '../services/emailService.js';
import { notifyOwnerNewOrder } from '../services/whatsappService.js';

// POST /api/orders - Support both authenticated user & guest checkout
export async function createOrder(req: Request, res: Response) {
  const userId = req.user?._id;
  const isGuest = !userId;
  const dto = req.body as CreateOrderDto & { guestEmail?: string; guestPhone?: string };

  let rawAddress = dto.shippingAddress;
  if (!rawAddress && req.user) {
    rawAddress = req.user.addresses.find((a) => a._id?.toString() === dto.addressId);
  }

  if (!rawAddress) {
    throw new AppError('Shipping address is required', 400);
  }

  if (isGuest && (!dto.guestEmail || !dto.guestPhone)) {
    if (!rawAddress.phone) {
      throw new AppError('Email and phone number are required for guest checkout', 400);
    }
  }

  const shippingAddress = {
    fullName: rawAddress.fullName,
    phone: rawAddress.phone,
    line1: rawAddress.line1,
    ...(rawAddress.line2 ? { line2: rawAddress.line2 } : {}),
    city: rawAddress.city,
    state: rawAddress.state,
    postalCode: rawAddress.postalCode,
    country: rawAddress.country || 'India',
  };

  let cart = userId ? await Cart.findOne({ userId }) : null;
  const directItems = req.body.items;

  let itemsToProcess = cart?.items || [];
  if (itemsToProcess.length === 0 && Array.isArray(directItems) && directItems.length > 0) {
    itemsToProcess = directItems;
  }

  if (itemsToProcess.length === 0) {
    throw new AppError('Your cart is empty', 400);
  }

  const paymentProvider = dto.paymentMethod || 'cod';

  const orderItems: IOrderItem[] = [];
  let subtotal = 0;
  const appliedDecrements: Array<{ productId: mongoose.Types.ObjectId; variantSku: string; quantity: number }> = [];

  try {
    for (const cartItem of itemsToProcess) {
      const qty = Number(cartItem.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        throw new AppError('Invalid item quantity', 400);
      }

      const product = await Product.findById(cartItem.productId);
      if (!product || !product.isActive) {
        throw new AppError('One or more products are no longer available', 409);
      }

      const variant = product.variants.find((v) => v.sku === cartItem.variantSku && v.isActive);
      if (!variant) {
        throw new AppError(`"${cartItem.variantSku}" is no longer available`, 409);
      }

      if (variant.stockQty < qty) {
        throw new AppError(`Only ${variant.stockQty} left in stock for "${variant.sku}"`, 409);
      }

      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: cartItem.productId,
          isActive: true,
          variants: {
            $elemMatch: {
              sku: cartItem.variantSku,
              isActive: true,
              stockQty: { $gte: qty },
            },
          },
        },
        { $inc: { 'variants.$[v].stockQty': -qty } },
        {
          arrayFilters: [{ 'v.sku': cartItem.variantSku }],
          returnDocument: 'after',
        }
      );

      if (!updatedProduct) {
        throw new AppError(`"${cartItem.variantSku}" no longer has enough stock available`, 409);
      }

      const freshVariant = updatedProduct.variants.find((v) => v.sku === cartItem.variantSku && v.isActive);
      if (!freshVariant) {
        appliedDecrements.push({ productId: updatedProduct._id, variantSku: cartItem.variantSku, quantity: qty });
        throw new AppError(`"${cartItem.variantSku}" is no longer available`, 409);
      }

      const unitPrice = freshVariant.price;
      subtotal += unitPrice * qty;
      appliedDecrements.push({ productId: updatedProduct._id, variantSku: cartItem.variantSku, quantity: qty });

      orderItems.push({
        productId: updatedProduct._id,
        productName: updatedProduct.name,
        variantSku: cartItem.variantSku,
        variantAttributes: freshVariant.attributes,
        quantity: qty,
        unitPrice,
      });
    }

    const shippingFee = 0;
    const totalAmount = subtotal + shippingFee;

    const guestEmailVal = dto.guestEmail || (req.user ? req.user.email : rawAddress.phone + '@guest.com');
    const guestPhoneVal = dto.guestPhone || rawAddress.phone;

    const createdOrder = await Order.create({
      ...(userId ? { userId } : {}),
      guestEmail: guestEmailVal,
      guestPhone: guestPhoneVal,
      isGuestOrder: isGuest,
      items: orderItems,
      shippingAddress,
      payment: {
        provider: paymentProvider,
        status: 'pending' as const,
        amount: totalAmount,
        currency: 'INR',
        ...((req.body as any).paymentProof ? { paymentProof: (req.body as any).paymentProof } : {}),
      },
      subtotal,
      shippingFee,
      totalAmount,
      status: 'placed' as const,
      statusHistory: [{ status: 'placed', changedAt: new Date(), note: 'Order placed successfully' }],
      ...(req.body.customizationNotes ? { customizationNotes: req.body.customizationNotes } : {}),
    });

    if (cart) {
      cart.items = [] as typeof cart.items;
      await cart.save();
    }

    const formattedOrder = toOrderResponse(createdOrder);
    sendOrderConfirmationEmail(req.user?.email || guestEmailVal, formattedOrder).catch((err) =>
      console.error('Order confirmation email error:', err)
    );
    notifyOwnerNewOrder(formattedOrder).catch((err) =>
      console.error('WhatsApp order notification error:', err)
    );

    return res.status(201).json({ success: true, data: { order: formattedOrder } });
  } catch (error) {
    if (appliedDecrements.length > 0) {
      await Promise.all(
        appliedDecrements.map((item) =>
          Product.findOneAndUpdate(
            {
              _id: item.productId,
              variants: { $elemMatch: { sku: item.variantSku, isActive: true } },
            },
            { $inc: { 'variants.$[v].stockQty': item.quantity } },
            {
              arrayFilters: [{ 'v.sku': item.variantSku }],
              returnDocument: 'after',
            }
          )
        )
      );
    }

    throw error;
  }
}

// POST /api/orders/guest-lookup - Guest track order using Order ID + Phone Number
export async function guestLookupOrder(req: Request, res: Response) {
  const { orderId, phone } = req.body;
  if (typeof orderId !== 'string' || typeof phone !== 'string' || !orderId.trim() || !phone.trim()) {
    throw new AppError('Order ID and Phone Number are required', 400);
  }

  const cleanPhone = phone.trim().replace(/\D/g, '');
  if (cleanPhone.length < 7) {
    throw new AppError('Please provide a valid phone number', 400);
  }
  const cleanOrderId = orderId.trim();

  const orConditions: Record<string, unknown>[] = [{ 'payment.providerOrderId': cleanOrderId }];
  if (mongoose.isValidObjectId(cleanOrderId)) {
    orConditions.push({ _id: new mongoose.Types.ObjectId(cleanOrderId) });
  }

  const order = await Order.findOne({ $or: orConditions });
  if (!order) {
    throw new AppError('No order found matching this Order ID and Phone number', 404);
  }

  const orderPhoneClean = (order.shippingAddress?.phone || order.guestPhone || '').replace(/\D/g, '');
  const matchesExact = orderPhoneClean === cleanPhone;
  const matchesLast10 =
    orderPhoneClean.length >= 10 &&
    cleanPhone.length >= 10 &&
    orderPhoneClean.slice(-10) === cleanPhone.slice(-10);

  if (!orderPhoneClean || (!matchesExact && !matchesLast10)) {
    throw new AppError('No order found matching this Order ID and Phone number', 404);
  }

  return res.status(200).json({
    success: true,
    data: { order: toOrderResponse(order) }
  });
}

// GET /api/orders - Paginated order history (10 orders per page)
export async function listOrders(req: Request, res: Response) {
  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
  const skip = (page - 1) * limit;

  const [orders, totalOrders] = await Promise.all([
    Order.find({ userId: req.user!._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments({ userId: req.user!._id })
  ]);

  return res.status(200).json({
    success: true,
    data: {
      orders: orders.map((o) => toOrderResponse(o)),
      pagination: {
        page,
        limit,
        totalOrders,
        totalPages: Math.ceil(totalOrders / limit) || 1,
      }
    },
  });
}

// POST /api/orders/:id/cancel - Customer cancel order (Only if Placed or Confirmed)
export async function cancelOrderCustomer(req: Request, res: Response) {
  const orderId = req.params.id;
  const reasonText = typeof req.body?.reason === 'string' && req.body.reason.trim()
    ? req.body.reason.trim()
    : 'Cancelled by customer';

  const existing = await Order.findOne({ _id: orderId, userId: req.user!._id });
  if (!existing) {
    throw new AppError('Order not found', 404);
  }

  if (['in_production', 'shipped', 'delivered', 'refunded'].includes(existing.status)) {
    throw new AppError('This item is already being handcrafted or processed and can no longer be cancelled.', 400);
  }

  if (existing.status === 'cancelled') {
    throw new AppError('This order is already cancelled', 400);
  }

  // Atomic transition prevents concurrent cancel calls from double-restoring stock
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      userId: req.user!._id,
      status: { $in: ['pending', 'placed', 'confirmed', 'processing', 'paid'] },
    },
    {
      $set: {
        status: 'cancelled',
        cancelReason: reasonText,
      },
      $push: {
        statusHistory: {
          status: 'cancelled',
          changedAt: new Date(),
          note: `Order cancelled by customer. Reason: ${reasonText}`,
        },
      },
    },
    { new: true }
  );

  if (!order) {
    throw new AppError('Order could not be cancelled', 409);
  }

  // Restore inventory stocks for each item in the cancelled order
  for (const item of order.items) {
    await Product.findOneAndUpdate(
      {
        _id: item.productId,
        variants: { $elemMatch: { sku: item.variantSku } }
      },
      { $inc: { 'variants.$[v].stockQty': item.quantity } },
      { arrayFilters: [{ 'v.sku': item.variantSku }] }
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Order cancelled successfully',
    data: { order: toOrderResponse(order) }
  });
}

// POST /api/orders/:id/reorder - Add items from past order to active cart
export async function reorderCustomer(req: Request, res: Response) {
  const orderId = req.params.id;
  const userId = req.user!._id;

  const order = await Order.findOne({ _id: orderId, userId });
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }

  let addedCount = 0;
  for (const item of order.items) {
    const product = await Product.findById(item.productId);
    if (product && product.isActive) {
      const variant = product.variants.find((v) => v.sku === item.variantSku && v.isActive);
      if (variant && variant.stockQty > 0) {
        const existingCartItem = cart.items.find((i) => i.productId.toString() === item.productId.toString() && i.variantSku === item.variantSku);
        if (existingCartItem) {
          existingCartItem.quantity = Math.min(variant.stockQty, existingCartItem.quantity + item.quantity);
          existingCartItem.priceSnapshot = variant.price;
        } else {
          cart.items.push({
            productId: item.productId,
            variantSku: item.variantSku,
            quantity: Math.min(item.quantity, variant.stockQty),
            priceSnapshot: variant.price,
          } as any);
        }
        addedCount++;
      }
    }
  }

  await cart.save();

  return res.status(200).json({
    success: true,
    message: `Added ${addedCount} available item(s) from past order to your cart`,
    data: await toCartResponse(cart),
  });
}

// GET /api/orders/:id
export async function getOrderById(req: Request, res: Response) {
  const orderId = req.params.id;
  if (!orderId) {
    throw new AppError('Order id is required', 400);
  }
  const order = await Order.findOne({ _id: orderId, userId: req.user!._id });
  if (!order) {
    throw new AppError('Order not found', 404);
  }
  return res.status(200).json({ success: true, data: { order: toOrderResponse(order) } });
}

const ALLOWED_ORDER_STATUSES = new Set([
  'pending', 'placed', 'confirmed', 'processing', 'in_production',
  'shipped', 'delivered', 'cancelled', 'paid', 'refunded',
]);

// GET /api/orders/admin/all - Admin view all orders
export async function listAllOrdersAdmin(req: Request, res: Response) {
  const { status } = req.query;
  const filter: Record<string, unknown> = {};
  if (typeof status === 'string' && status !== 'all') {
    if (!ALLOWED_ORDER_STATUSES.has(status)) {
      throw new AppError('Invalid order status filter', 400);
    }
    filter.status = status;
  }
  const orders = await Order.find(filter).sort({ createdAt: -1 });
  return res.status(200).json({
    success: true,
    data: { orders: orders.map((o) => toOrderResponse(o, { includeStaffNotes: true })) },
  });
}

// PATCH /api/orders/admin/:id/status - Admin update status, tracking & payment status
export async function updateOrderStatusAdmin(req: Request, res: Response) {
  const { id } = req.params;
  const { status, trackingNumber, courierName, trackingUrl, customizationNotes, note, paymentStatus, cancelReason } = req.body;

  if (status && (typeof status !== 'string' || !ALLOWED_ORDER_STATUSES.has(status))) {
    throw new AppError('Invalid order status', 400);
  }

  const order = await Order.findById(id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const prevStatus = order.status;

  if (status) {
    order.status = status as any;
    order.statusHistory.push({
      status,
      changedAt: new Date(),
      note: note || `Status updated to ${status}`,
    });

    if (status === 'paid' || status === 'delivered') {
      if (order.payment.status !== 'paid') {
        order.payment.status = 'paid';
        order.payment.paidAt = new Date();
      }
    } else if (status === 'cancelled' || status === 'refunded') {
      if (cancelReason) order.cancelReason = cancelReason;
      if (status === 'refunded') order.payment.status = 'refunded';
      if (status === 'cancelled' && prevStatus !== 'cancelled') {
        for (const item of order.items) {
          await Product.findOneAndUpdate(
            { _id: item.productId, variants: { $elemMatch: { sku: item.variantSku } } },
            { $inc: { 'variants.$[v].stockQty': item.quantity } },
            { arrayFilters: [{ 'v.sku': item.variantSku }] }
          );
        }
      }
    }
  }

  if (paymentStatus) {
    order.payment.status = paymentStatus;
    if (paymentStatus === 'paid' && !order.payment.paidAt) {
      order.payment.paidAt = new Date();
    }
  }

  if (trackingNumber !== undefined) {
    order.trackingNumber = trackingNumber;
    if (trackingNumber && ['pending', 'placed', 'confirmed', 'processing'].includes(order.status)) {
      order.status = 'shipped';
      order.statusHistory.push({
        status: 'shipped',
        changedAt: new Date(),
        note: `Auto-marked as Shipped (Tracking: ${trackingNumber})`,
      });
    }
  }
  if (courierName !== undefined) order.courierName = courierName;
  if (trackingUrl !== undefined) order.trackingUrl = trackingUrl;
  if (customizationNotes !== undefined) order.customizationNotes = customizationNotes;
  if (cancelReason !== undefined) order.cancelReason = cancelReason;

  await order.save();
  const formattedOrder = toOrderResponse(order, { includeStaffNotes: true });

  if (order.status === 'shipped' || trackingNumber) {
    let customerEmail = order.guestEmail;
    if (!customerEmail && order.userId) {
      const owner = await User.findById(order.userId).select('email');
      customerEmail = owner?.email;
    }
    if (customerEmail && !customerEmail.endsWith('@guest.com')) {
      sendShippingUpdateEmail(customerEmail, formattedOrder).catch((err) =>
        console.error('Shipping update email error:', err)
      );
    }
  }

  return res.status(200).json({
    success: true,
    message: 'Order updated successfully',
    data: { order: formattedOrder },
  });
}

// POST /api/orders/admin/:id/notes - Admin add staff note
export async function addOrderStaffNoteAdmin(req: Request, res: Response) {
  const { id } = req.params;
  const { note } = req.body;
  if (typeof note !== 'string' || !note.trim()) {
    throw new AppError('Note content is required', 400);
  }

  const order = await Order.findById(id);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (!order.staffNotes) order.staffNotes = [];
  order.staffNotes.push({
    note: note.trim(),
    author: req.user?.name || req.user?.email || 'Admin Staff',
    createdAt: new Date(),
  });

  await order.save();
  return res.status(200).json({
    success: true,
    message: 'Staff note added',
    data: { order: toOrderResponse(order, { includeStaffNotes: true }) },
  });
}

// GET /api/orders/admin/stats - Admin dashboard statistics
export async function getOrderStatsAdmin(req: Request, res: Response) {
  const [totalOrders, pendingOrders, completedOrders, revenueResult, lowStockProducts] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ status: { $in: ['pending', 'placed', 'confirmed', 'in_production'] } }),
    Order.countDocuments({ status: 'delivered' }),
    Order.aggregate([
      { $match: { status: { $nin: ['cancelled', 'refunded'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    Product.find({ isActive: true, variants: { $elemMatch: { isActive: true, stockQty: { $lte: 5 } } } }),
  ]);

  const totalRevenue = revenueResult[0]?.total || 0;

  return res.status(200).json({
    success: true,
    data: {
      totalOrders,
      pendingOrders,
      completedOrders,
      totalRevenue,
      lowStockCount: lowStockProducts.length,
      lowStockItems: lowStockProducts.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        stockQty: p.variants ? p.variants.reduce((sum, v) => sum + (v.isActive !== false ? v.stockQty : 0), 0) : 0,
      })),
    },
  });
}
