
import mongoose from "mongoose";

import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import messages from "../utils/messages.js";

import razorpay from "../config/razorpay.js";
import crypto from "crypto";



export const createOrder = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const userId = req.user.userId;
    const { address, paymentMethod } = req.body;

    // Validate payment method
    if (!["COD", "Razorpay"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: messages.INVALID_PAYMENT_METHOD
      });
    }

    // Validate address
    const requiredFields = [
      "name",
      "phone",
      "address",
      "city",
      "state",
      "pincode"
    ];

    const isAddressInvalid = requiredFields.some(
    (field) =>
        typeof address?.[field] !== "string" ||
        !address[field].trim()
    );

    if (isAddressInvalid) {
      return res.status(400).json({
        success: false,
        message: messages.INCOMPLETE_DELIVERY_ADDRESS
      });
    }

    let createdOrder;

    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ userId })
        .populate("items.productId")
        .session(session);

      if (!cart || cart.items.length === 0) {
        const error = new Error(messages.EMPTY_CART);
        error.statusCode = 400;
        throw error;
      }

      let subtotal = 0;
      const orderItems = [];

      // Validate products and stock
      for (const item of cart.items) {
        const product = item.productId;

        if (!product || product.deleted) {
          const error = new Error(messages.UNAVAILABLE_CART_PRODUCT);
          error.statusCode = 400;
          throw error;
        }

        if (product.stock < item.quantity) {
          const error = new Error(
            messages.ORDER_STOCK_LIMIT.replace("{stock}",product.stock).replace("{product}",product.name)
          );
          error.statusCode = 400;
          throw error;
        }

        // Reduce stock atomically
        const stockUpdate = await Product.updateOne(
          {
            _id: product._id,
            stock: { $gte: item.quantity },
            deleted: { $ne: true }
          },
          {
            $inc: { stock: -item.quantity }
          },
          { session }
        );

        if (stockUpdate.modifiedCount !== 1) {
          const error = new Error(
            messages.INSUFFICIENT_PRODUCT_STOCK.replace("{product}",product.name)
          );
          error.statusCode = 400;
          throw error;
        }

        // Calculate subtotal using database price
        subtotal += product.price * item.quantity;

        // Save product snapshot
        orderItems.push({
          productId: product._id,
          name: product.name,
          price: product.price,
          image: product.image || [],
          quantity: item.quantity
        });
      }

      // Shipping charge (currently free)
      const shippingCharge = 0;
      const total = subtotal + shippingCharge;

      // Create order
      const [order] = await Order.create(
        [
          {
            userId,
            items: orderItems,
            address,
            paymentMethod,
            subtotal,
            shippingCharge,
            total,
            paymentStatus:"Pending",
            stockReserved:true,
            reservationExpiresAt:
              paymentMethod ==="Razorpay"
                ? new Date(Date.now()+15*60*1000)
                :null
          }
        ],
        { session }
      );

      // COD: clear cart immediately.
      // Razorpay: keep cart until payment verification.
      if (paymentMethod === "COD") {
        cart.items = [];
        await cart.save({ session });
      }

      createdOrder = order;
    });

    // 4. COD doesn't need Razorpay
    if (paymentMethod === "COD") {
      return res.status(201).json({
        success: true,
        message: messages.ORDER_PLACED,
        order: createdOrder
      });
    }

    // 5. Create Razorpay order
    let razorpayOrder;

    try {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(createdOrder.total * 100),
        currency: "INR",
        receipt: `order_${createdOrder._id}`
      });
    } catch (razorpayError) {
      // Razorpay order creation failed.
      // Release the reserved stock.
      await session.withTransaction(async () => {
        const order = await Order.findById(createdOrder._id)
          .session(session);

        if (order && order.stockReserved) {
          for (const item of order.items) {
            await Product.updateOne(
              { _id: item.productId },
              { $inc: { stock: item.quantity } },
              { session }
            );
          }

          order.stockReserved = false;
          order.paymentStatus = "Failed";
          order.status = "Cancelled";
          order.reservationExpiresAt = null;

          await order.save({ session });
        }
      });

      throw Object.assign(
        new Error("Unable to create Razorpay order. Please try again."),
        { statusCode: 502 }
      );
    }

    // 6. Save Razorpay order ID and initial payment attempt
    createdOrder.paymentAttempts.push({
        razorpayOrderId: razorpayOrder.id,
        status: "Created"
    });

    await createdOrder.save();

    // 7. Send Razorpay details to frontend
    return res.status(201).json({
      success: true,
      message: "Order created. Complete your payment.",
      order: createdOrder,
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency
      }
    });

  } catch (error) {
    console.log("Create Order Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || messages.FAILED_TO_PLACE_ORDER
    });

  } finally {
    await session.endSession();
  }
};



export const getMyOrders = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const orders = await Order.find({ userId })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });

  } catch (error) {
    console.log("Get My Orders Error:", error);
    next(error);
  }
};


// export const getSingleOrder = async (req, res, next) => {
//   try {
//     const userId = req.user.userId;
//     const { orderId } = req.params;

//     if (!mongoose.isValidObjectId(orderId)) {
//       return res.status(400).json({
//         success: false,
//         message: messages.INVALID_ORDER_ID
//       });
//     }

//     const order = await Order.findOne({
//       _id: orderId,
//       userId
//     });

//     if (!order) {
//       return res.status(404).json({
//         success: false,
//         message: messages.ORDER_NOT_FOUND
//       });
//     }

//     return res.status(200).json({
//       success: true,
//       order
//     });

//   } catch (error) {
//     console.log("Get Single Order Error:", error);
//     next(error);
//   }
// };


export const cancelOrder = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const userId = req.user.userId;
    const { orderId } = req.params;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: messages.INVALID_ORDER_ID
      });
    }

    let cancelledOrder;

    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        userId
      }).session(session);

      if (!order) {
        const error = new Error(messages.ORDER_NOT_FOUND);
        error.statusCode = 404;
        throw error;
      }

      if (order.status !== "Pending") {
        const error = new Error(
          messages.PENDING_ORDERS_ONLY
        );
        error.statusCode = 400;
        throw error;
      }

      // Prevent cancellation of already-paid online orders
      if (
          order.paymentMethod === "Razorpay" &&
          order.paymentStatus === "Paid"
      ) {
          const error = new Error(
              "Paid orders cannot be cancelled through this process."
          );
          error.statusCode = 400;
          throw error;
      }

      // Restore stock only if it was reserved
      if (order.stockReserved) {
          for (const item of order.items) {
              await Product.updateOne(
                  { _id: item.productId },
                  { $inc: { stock: item.quantity } },
                  { session }
              );
          }

          // Prevent restoring stock twice
          order.stockReserved = false;
      }

      // Mark unpaid Razorpay payment as failed
      if (order.paymentMethod === "Razorpay") {
          order.paymentStatus = "Failed";
      }

      order.reservationExpiresAt = null;
      order.status = "Cancelled";

      await order.save({ session });

      cancelledOrder = order;
    });

    return res.status(200).json({
      success: true,
      message: messages.ORDER_CANCELLED,
      order: cancelledOrder
    });

  } catch (error) {
    console.log("Cancel Order Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || messages.FAILED_TO_CANCEL_ORDER
    });

  } finally {
    await session.endSession();
  }
};


export const verifyRazorpayPayment = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const userId = req.user.userId;

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    // 1. Validate required payment details
    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details are incomplete."
      });
    }

    // 2. Find the VELORA order belonging to this user
    const order = await Order.findOne({
      userId,
      paymentMethod: "Razorpay",
      "paymentAttempts.razorpayOrderId": razorpay_order_id
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found."
      });
    }

    const paymentAttempt = order.paymentAttempts.find(
      (attempt) => attempt.razorpayOrderId === razorpay_order_id
    );

    if (!paymentAttempt) {
      return res.status(404).json({
        success: false,
        message: "Payment attempt not found."
      });
    }

    // 3. Prevent duplicate payment verification
    if (order.paymentStatus === "Paid") {
      if (paymentAttempt.razorpayPaymentId === razorpay_payment_id) {
        return res.status(200).json({
          success: true,
          message: "Payment already verified.",
          order
        });
      }

      return res.status(409).json({
        success: false,
        message: "This order has already been paid."
      });
    }

    if (
      order.status === "Cancelled" ||
      !order.stockReserved
    ) {
      return res.status(400).json({
        success: false,
        message: "This order is no longer available for payment."
      });
    }

    // 4. Generate the expected signature
    // Use the Razorpay order ID stored in our database.
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    // 5. Compare signatures safely
    const generatedBuffer = Buffer.from(generatedSignature, "hex");
    const receivedBuffer = /^[a-f0-9]{64}$/i.test(razorpay_signature)
      ? Buffer.from(razorpay_signature, "hex")
      : Buffer.alloc(0);

    if (
      generatedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(generatedBuffer, receivedBuffer)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature."
      });
    }

    // 6. Fetch actual payment details from Razorpay
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    // Confirm this payment belongs to our Razorpay order
    if (payment.order_id !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Payment does not belong to this order."
      });
    }

    // Verify amount and currency
    if (
      payment.amount !== Math.round(order.total * 100) ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount or currency does not match."
      });
    }

    // Only captured payments are considered successful
    if (payment.status !== "captured") {
      return res.status(400).json({
        success: false,
        message: `Payment is not captured. Current status: ${payment.status}`
      });
    }

    let verifiedOrder;

    // 7. Update order and cart in a transaction
    await session.withTransaction(async () => {
      // Fetch the latest order again inside the transaction
      const currentOrder = await Order.findOne({
        _id: order._id,
        userId
      }).session(session);

      if (!currentOrder) {
        const error = new Error("Order not found.");
        error.statusCode = 404;
        throw error;
      }

      const currentAttempt = currentOrder.paymentAttempts.find(
        (attempt) => attempt.razorpayOrderId === razorpay_order_id
      );

      if (!currentAttempt) {
        const error = new Error("Payment attempt not found.");
        error.statusCode = 404;
        throw error;
      }

      // Protect against duplicate or concurrent verification
      if (currentOrder.paymentStatus === "Paid") {
        if (
          currentAttempt.razorpayPaymentId === razorpay_payment_id
        ) {
          verifiedOrder = currentOrder;
          return;
        }

          const error = new Error("This order has already been paid.");
          error.statusCode = 409;
          throw error;
      }

      if (
        currentOrder.status === "Cancelled" ||
        !currentOrder.stockReserved
      ) {
        const error = new Error(
          "This order is no longer available for payment."
        );
        error.statusCode = 400;
        throw error;
      }

      // 8. Mark payment as successful
      currentOrder.paymentStatus = "Paid";
      currentOrder.razorpayPaymentId = razorpay_payment_id;

      currentAttempt.razorpayPaymentId = razorpay_payment_id;
      currentAttempt.status = "Paid";

      // Stock is now committed to a paid order.
      // It must not be restored by unpaid-order expiry logic.
      currentOrder.stockReserved = false;
      currentOrder.reservationExpiresAt = null;

      await currentOrder.save({ session });

      // 9. Remove only the purchased quantities from the cart
      const cart = await Cart.findOne({ userId }).session(session);

      if (cart) {
        for (const orderedItem of currentOrder.items) {
          const cartItem = cart.items.find(
            (item) =>
              item.productId.toString() ===
              orderedItem.productId.toString()
          );

          if (cartItem) {
            cartItem.quantity -= orderedItem.quantity;

            if (cartItem.quantity <= 0) {
              cart.items = cart.items.filter(
                (item) =>
                  item.productId.toString() !==
                  orderedItem.productId.toString()
              );
            }
          }
        }

        await cart.save({ session });
      }

      verifiedOrder = currentOrder;
    });

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      order: verifiedOrder
    });

  } catch (error) {
    console.log("Verify Razorpay Payment Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Payment verification failed."
    });

  } finally {
    await session.endSession();
  }
};

export const retryPayment = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const { orderId } = req.params;

        // 1. Find the existing order belonging to this user
        const order = await Order.findOne({
            _id: orderId,
            userId,
            paymentMethod: "Razorpay"
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        // 2. Check whether the order is already paid
        if (order.paymentStatus === "Paid") {
            return res.status(400).json({
                success: false,
                message: "This order has already been paid."
            });
        }

        // 3. Check whether the order is cancelled
        if (order.status === "Cancelled") {
            return res.status(400).json({
                success: false,
                message: "Cannot retry payment for a cancelled order."
            });
        }

        // 4. Check whether stock is still reserved
        if (!order.stockReserved) {
            return res.status(400).json({
                success: false,
                message: "Stock reservation is no longer available."
            });
        }

        // 5. Check reservation expiry
        if (
            !order.reservationExpiresAt ||
            order.reservationExpiresAt <= new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment reservation has expired."
            });
        }

        // 6. Get the existing Razorpay order ID
        const latestAttempt = order.paymentAttempts[
            order.paymentAttempts.length - 1
        ];

        if (!latestAttempt) {
            return res.status(400).json({
                success: false,
                message: "No Razorpay payment attempt found."
            });
        }

        // 7. Fetch payment history from Razorpay
        const razorpayOrderId = latestAttempt.razorpayOrderId;

        const paymentResponse = await razorpay.orders.fetchPayments(
            razorpayOrderId
        );

        const payments = paymentResponse.items || [];

        // 8. Check previous payment statuses
        const hasCapturedPayment = payments.some(
            (payment) => payment.status === "captured"
        );

        if (hasCapturedPayment) {
            return res.status(409).json({
                success: false,
                message: "A payment has already been captured. Please wait for payment verification."
            });
        }

        const hasUnresolvedPayment = payments.some(
            (payment) =>
                payment.status === "authorized" ||
                payment.status === "created"
        );

        if (hasUnresolvedPayment) {
            return res.status(409).json({
                success: false,
                message: "A previous payment is still being processed. Please wait."
            });
        }

        // 9. Fetch the existing Razorpay order details
        const razorpayOrder = await razorpay.orders.fetch(
            razorpayOrderId
        );

        // 10. Check Razorpay order status
        if (razorpayOrder.status === "paid") {
            return res.status(409).json({
                success: false,
                message: "This Razorpay order has already been paid. Payment reconciliation is required."
            });
        }

        // 11. Verify order amount and currency
        if (
            razorpayOrder.amount !== Math.round(order.total * 100) ||
            razorpayOrder.currency !== "INR"
        ) {
            return res.status(400).json({
                success: false,
                message: "Razorpay order amount or currency mismatch."
            });
        }

        // 12. Return details to frontend
        return res.status(200).json({
            success: true,
            message: "You can retry your payment.",
            orderId: order._id,
            razorpay: {
                key: process.env.RAZORPAY_KEY_ID,
                orderId: razorpayOrder.id,
                amount: razorpayOrder.amount,
                currency: razorpayOrder.currency
            }
        });

    } catch (error) {
        console.log("Retry Payment Error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Unable to retry payment."
        });
    }
};

