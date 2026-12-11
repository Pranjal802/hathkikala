import crypto from 'crypto';
import type { Request, Response } from 'express';
import Cashfree from '../config/cashfree.js';
import Order from '../models/Order.js';
import { AppError } from '../utils/AppError.js';

function assertOrderPaymentAccess(order: any, req: Request) {
  const userId = req.user?._id?.toString();
  const isAdmin = req.user?.role === 'admin';
  const isOwner = order.userId && userId && order.userId.toString() === userId;
  if (!isAdmin && !isOwner) {
    throw new AppError('Unauthorized to access payment for this order', 403);
  }
}

// POST /api/payments/cashfree/create-order
export async function createCashfreeOrder(req: Request, res: Response) {
  const { orderId } = req.body;
  if (!orderId || typeof orderId !== 'string') {
    throw new AppError('Order ID is required', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404);
  }
  assertOrderPaymentAccess(order, req);

  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;

  // Fallback simulation mode if credentials are not set yet during development
  if (!appId || !secretKey || appId.includes('your_cashfree_app_id')) {
    const mockSessionId = `session_sim_${Date.now()}`;
    order.payment.provider = 'cashfree';
    order.payment.providerOrderId = `cf_order_sim_${Date.now()}`;
    await order.save();

    return res.status(200).json({
      success: true,
      isSimulationMode: true,
      paymentSessionId: mockSessionId,
      orderId: order._id.toString(),
      message: 'Cashfree initialized in simulation mode (Add CASHFREE_APP_ID & CASHFREE_SECRET_KEY in .env for production)',
    });
  }

  try {
    const frontendBase = (process.env.FRONTEND_URL || 'https://hathkikala-lwdc.vercel.app').replace(/\/+$/, '');
    const request = {
      order_id: order._id.toString(),
      order_amount: order.totalAmount,
      order_currency: 'INR',
      customer_details: {
        customer_id: order.userId ? order.userId.toString() : `guest_${order._id.toString()}`,
        customer_name: order.shippingAddress.fullName,
        customer_email: req.user?.email || order.guestEmail || 'customer@hathkikala.com',
        customer_phone: order.shippingAddress.phone.replace(/[^0-9]/g, '').slice(-10) || '9876543210',
      },
      order_meta: {
        return_url: `${frontendBase}/orders?cf_order_id={order_id}`,
      },
    };

    const response = await Cashfree.PGCreateOrder('2023-08-01', request as any);
    const data = response.data;

    order.payment.provider = 'cashfree';
    order.payment.providerOrderId = data.order_id;
    await order.save();

    return res.status(200).json({
      success: true,
      isSimulationMode: false,
      paymentSessionId: data.payment_session_id,
      orderId: order._id.toString(),
    });
  } catch (err: any) {
    console.error('Cashfree PGCreateOrder Error:', err?.response?.data || err?.message || err);
    throw new AppError('Payment gateway failed to create order. Please try again.', 502);
  }
}

// POST /api/payments/cashfree/verify
export async function verifyCashfreePayment(req: Request, res: Response) {
  const { orderId } = req.body;
  if (!orderId || typeof orderId !== 'string') {
    throw new AppError('Order ID is required', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404);
  }
  assertOrderPaymentAccess(order, req);

  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;

  // Handle simulation mode verification (only when Cashfree is unconfigured in non-production)
  if (!appId || !secretKey || appId.includes('your_cashfree_app_id')) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError('Payment gateway is not configured for production', 503);
    }
    order.payment.status = 'paid';
    order.payment.paidAt = new Date();
    order.status = 'confirmed';
    order.statusHistory.push({
      status: 'confirmed',
      changedAt: new Date(),
      note: 'Payment verified via Cashfree (Test/Simulation Mode)',
    });
    await order.save();

    return res.status(200).json({
      success: true,
      isSimulationMode: true,
      message: 'Cashfree payment verified (Simulation Mode)',
      data: { order },
    });
  }

  try {
    const response = await Cashfree.PGFetchOrder('2023-08-01', orderId);
    const cfOrder = response.data;

    if (cfOrder.order_status === 'PAID') {
      order.payment.status = 'paid';
      order.payment.paidAt = new Date();
      order.status = 'confirmed';
      order.statusHistory.push({
        status: 'confirmed',
        changedAt: new Date(),
        note: `Payment verified via Cashfree (Status: PAID)`,
      });
      await order.save();

      return res.status(200).json({
        success: true,
        message: 'Payment verified successfully!',
        data: { order },
      });
    } else {
      return res.status(400).json({
        success: false,
        message: `Payment status is ${cfOrder.order_status}`,
        orderStatus: cfOrder.order_status,
      });
    }
  } catch (err: any) {
    console.error('Cashfree PGFetchOrder Error:', err?.response?.data || err?.message || err);
    throw new AppError('Payment verification failed. Please try again.', 502);
  }
}

// POST /api/payments/cashfree/webhook
export async function cashfreeWebhook(req: Request, res: Response) {
  try {
    const secretKey = process.env.CASHFREE_SECRET_KEY;
    if (!secretKey || secretKey.includes('your_cashfree_secret_key')) {
      return res.status(503).json({ status: 'UNCONFIGURED' });
    }

    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    if (typeof signature !== 'string' || typeof timestamp !== 'string') {
      return res.status(401).json({ status: 'UNAUTHORIZED' });
    }

    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac('sha256', secretKey)
      .update(timestamp + rawBody)
      .digest('base64');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ status: 'INVALID_SIGNATURE' });
    }

    const payload = req.body;
    if (payload?.type === 'PAYMENT_SUCCESS_WEBHOOK' && payload?.data?.order?.order_id) {
      const orderId = payload.data.order.order_id;
      const order = await Order.findById(orderId);
      if (order && order.payment.status !== 'paid') {
        order.payment.status = 'paid';
        order.payment.paidAt = new Date();
        order.payment.providerPaymentId = payload.data.payment?.cf_payment_id;
        order.status = 'confirmed';
        order.statusHistory.push({
          status: 'confirmed',
          changedAt: new Date(),
          note: 'Payment verified via Cashfree Webhook',
        });
        await order.save();
      }
    }
    return res.status(200).json({ status: 'OK' });
  } catch (err) {
    console.error('Cashfree Webhook Error:', err);
    return res.status(500).json({ status: 'ERROR' });
  }
}
