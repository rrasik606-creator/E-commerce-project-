import React from "react";
import { useQuery,useMutation,useQueryClient } from "@tanstack/react-query";
import { getMyOrders,cancelOrder,retryPayment,verifyRazorpayPayment  } from "../../services/order";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { ShoppingBag,CreditCard  } from "lucide-react";
import Swal from "sweetalert2";


const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};

const Orders = () => {
  const navigate = useNavigate();

  const user=useSelector((state)=>state.auth.user);
  const userId=user?.id

  const queryClient=useQueryClient();

  const {
    data: orders = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["orders", userId],
    queryFn: getMyOrders,
    enabled: !!userId,
  });

  const cancelOrderMutation = useMutation({
    mutationFn: (orderId) => cancelOrder(orderId),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["orders", userId],
      });

      Swal.fire({
        title: "Order cancelled",
        text: "Your order has been cancelled successfully.",
        icon: "success",
      });
    },

    onError: (error) => {
      Swal.fire({
        title: "Cancellation failed",
        text:
          error.response?.data?.message ||
          "Unable to cancel your order.",
        icon: "error",
      });
    },
  });

  const retryPaymentMutation = useMutation({
    mutationFn: retryPayment,

    onSuccess: async (data, orderId) => {
      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded) {
        Swal.fire({
          title: "Unable to load Razorpay",
          text: "Please try again.",
          icon: "error",
        });
        return;
      }

      const options = {
        key: data.razorpay.key,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: "VELORA",
        description: "Complete your pending order",
        order_id: data.razorpay.orderId,

        prefill: {
          name: orders.find((order) => order._id === orderId)?.address?.name || "",
          contact: orders.find((order) => order._id === orderId)?.address?.phone || "",
          email: user?.email || "",
        },

        theme: {
          color: "#000000",
        },

        handler: async (response) => {
          try {
            await verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            await queryClient.invalidateQueries({
              queryKey: ["orders", userId],
            });

            await queryClient.invalidateQueries({
              queryKey: ["cart", userId],
            });

            Swal.fire({
              title: "Payment successful",
              text: "Your payment has been verified.",
              icon: "success",
            });

          } catch (error) {
            Swal.fire({
              title: "Payment verification failed",
              text:
                error.response?.data?.message ||
                "Please check your order status.",
              icon: "error",
            });

            queryClient.invalidateQueries({
              queryKey: ["orders", userId],
            });
          }
        },

        modal: {
          ondismiss: () => {
            queryClient.invalidateQueries({
              queryKey: ["orders", userId],
            });
          },
        },
      };

      const razorpayInstance = new window.Razorpay(options);

      razorpayInstance.on("payment.failed", (response) => {
        Swal.fire({
          title: "Payment failed",
          text:
            response.error?.description ||
            "Please try again.",
          icon: "error",
        });
      });

      razorpayInstance.open();
    },

    onError: (error) => {
      Swal.fire({
        title: "Retry payment failed",
        text:
          error.response?.data?.message ||
          "Unable to retry payment.",
        icon: "error",
      });
    },
  });

  const handleCancelOrder=async(order)=>{
    const confirmCancel= await Swal.fire({
      title:"Cancel order?",
      text:`Are you sure you want to cancel order "${order._id}"?`,
      icon:"warning",
      showCancelButton:true,
      confirmButtonText:"Yes,Cancel",
      cancelButtonText:"Keep Order"
    })
    if(!confirmCancel.isConfirmed){
      return
    }
    cancelOrderMutation.mutate(order._id);
  };

  // Not logged in
  if (!userId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <ShoppingBag size={50} className="mb-4 text-gray-400" />

        <h2 className="text-xl font-semibold mb-2">
          Please login to view your orders
        </h2>

        <button
          onClick={() => navigate("/login")}
          className="bg-black text-white px-6 py-2 rounded-md"
        >
          Login
        </button>
      </div>
    );
  }

  // Loading
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading orders...</p>
      </div>
    );
  }

  // Error
  if (isError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-red-500">
          Failed to load orders
        </p>
      </div>
    );
  }

  // No orders
  if (orders.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <ShoppingBag size={50} className="mb-4 text-gray-400" />

        <h2 className="text-xl font-semibold mb-2">
          No orders yet
        </h2>

        <p className="text-gray-500 mb-5">
          You haven't placed any orders yet.
        </p>

        <button
          onClick={() => navigate("/products")}
          className="bg-black text-white px-6 py-2 rounded-md"
        >
          Start Shopping
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Heading */}
        <h1 className="text-3xl font-semibold mb-8">
          My Orders
        </h1>

        <div className="space-y-6">

          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-white rounded-lg shadow-sm border p-6"
            >

              {/* Order Header */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b pb-4">

                <div>
                  <p className="font-semibold">
                    Order ID: {order._id}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Order Date:{" "}
                    {order.orderDate
                      ? new Date(order.orderDate).toLocaleDateString(
                          "en-IN"
                        )
                      : "N/A"}
                  </p>
                </div>

                <div className="text-left md:text-right">

                  <p className="text-sm text-gray-500">
                    Payment: {order.paymentMethod}
                  </p>

                    <p className={`text-sm font-medium mt-1 ${
                      order.paymentStatus === "Paid"
                        ? "text-green-600"
                        : order.paymentStatus === "Failed"
                        ? "text-red-600"
                        : "text-orange-500"
                    }`}>
                      Payment Status: {order.paymentStatus}
                    </p>

                  <p className="text-sm font-medium mt-1">
                    Status: {order.status}
                  </p>

                </div>

              </div>

              {/* Items */}
              <div className="py-5 space-y-4">

                {order.items?.map((item) => (

                  <div
                    key={item._id||item.productId}
                    className="flex items-center gap-4"
                  >

                    {/* Product Image */}
                    <img
                      src={
                        Array.isArray(item.image)
                          ? item.image[0]
                          : item.image
                      }
                      alt={item.name}
                      className="w-20 h-20 object-contain rounded-md border"
                    />

                    {/* Product Details */}
                    <div className="flex-1">

                      <h3 className="font-medium">
                        {item.name}
                      </h3>

                      <p className="text-sm text-gray-500 mt-1">
                        Quantity: {item.quantity}
                      </p>

                      <p className="text-sm text-gray-500">
                        Price: ₹
                        {Number(item.price).toLocaleString("en-IN")}
                      </p>

                    </div>

                    {/* Item Total */}
                    <p className="font-medium">
                      ₹
                      {(
                        Number(item.price) * Number(item.quantity)
                      ).toLocaleString("en-IN")}
                    </p>

                  </div>

                ))}

              </div>

              {/* Address */}
              {order.address && (
                <div className="border-t pt-4">

                  <h3 className="font-semibold mb-2">
                    Delivery Address
                  </h3>

                  <p className="text-sm text-gray-600">
                    {order.address.name}
                  </p>

                  <p className="text-sm text-gray-600">
                    {order.address.phone}
                  </p>

                  <p className="text-sm text-gray-600">
                    {order.address.address}
                  </p>

                  <p className="text-sm text-gray-600">
                    {order.address.city},{" "}
                    {order.address.state} -{" "}
                    {order.address.pincode}
                  </p>

                </div>
              )}

              {/* Order Total */}
              <div className="border-t mt-5 pt-4 flex justify-between items-center">

                <span className="font-semibold">
                  Total
                </span>

                <span className="text-xl font-semibold">
                  ₹{Number(order.total).toLocaleString("en-IN")}
                </span>

              </div>

              {/* Retry Payment */}
              {order.paymentMethod === "Razorpay" &&
                order.paymentStatus !== "Paid" &&
                order.status === "Pending" && (
                  <div className="flex justify-end mt-5">
                    <button
                      onClick={() => retryPaymentMutation.mutate(order._id)}
                      disabled={retryPaymentMutation.isPending}
                      className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CreditCard size={16} />

                      {retryPaymentMutation.isPending
                        ? "Opening Payment..."
                        : "Retry Payment"}
                    </button>
                  </div>
              )}

              {/* Cancel order */}
              {order.status === "Pending" && !(order.paymentMethod === "Razorpay" && order.paymentStatus === "Paid") && (
                <div className="flex justify-end mt-5">
                  <button
                    onClick={() => handleCancelOrder(order)}
                    disabled={cancelOrderMutation.isPending}
                    className="px-5 py-2.5 text-sm font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 hover:border-red-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {cancelOrderMutation.isPending
                      ? "Cancelling..."
                      : "Cancel order"}
                  </button>
                </div>
              )}

            </div>
          ))}

        </div>
      </div>
    </div>
  );
};

export default Orders;
