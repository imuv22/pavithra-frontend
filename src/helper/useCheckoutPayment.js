/**
 * src/helper/useCheckoutPayment.js
 *
 * Replaces handleRazorpayPayment / handleHdfcPayment inside Checkout.js with the
 * same flow the React Native app uses (PaymentScreen.tsx).
 */
import { useCallback, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import api from "./Api";
import Toastify from "./Toastify";
import { setAllCarts } from "../redux/cartSlice";
import {
    RAZORPAY_MAX_AMOUNT,
    buildBillingDetails,
    extractHdfcPaymentUrl,
    extractOrderId,
    getErrorMessage,
    saveHdfcStash,
    validateHdfcPaymentUrl,
} from "./paymentFlow";

const RAZORPAY_KEY = "rzp_live_0sPo86UGWBLY0z";

export default function useCheckoutPayment({
    values,
    token,
    amountPayableNow, // what the customer pays right now
    actualCompletePrice, // full order price
}) {
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const [processing, setProcessing] = useState(false); // "Starting payment..."
    const [verifying, setVerifying] = useState(false); // "Placing your order..."
    const razorpayHandledRef = useRef(false);

    const payable = Number(amountPayableNow) || 0;
    const complete = Number(actualCompletePrice) || 0;
    const pendingAmount = Math.max(0, complete - payable);

    // Same as the app: documents that were not collected (PAN for international
    // orders, government ID for India) are sent as undefined, not empty strings.
    const orderValues = {
        ...values,
        panImage: values?.panImage || undefined,
        panNumber: values?.panNumber || undefined,
        dlImage: values?.dlImage || undefined,
        dlNumber: values?.dlNumber || undefined,
    };

    /* ---------------- Razorpay ---------------- */

    const startRazorpay = async (billingDetails) => {
        if (payable > RAZORPAY_MAX_AMOUNT) {
            Toastify.error(
                "Orders above ₹10,00,000 cannot currently be paid via Razorpay. Please choose Pay with HDFC."
            );
            return;
        }

        const response = await api.paymentStepOne({
            grandTotal: payable,
            currency: "INR",
        });

        const order = response?.data?.data?.order;
        if (!order?.id) {
            throw new Error("Could not create Razorpay order. Please try again.");
        }

        razorpayHandledRef.current = false;

        const options = {
            key: RAZORPAY_KEY,
            amount: order.amount,
            currency: "INR",
            order_id: order.id,
            prefill: {
                email: values.billingAddress?.email,
                contact: values.billingAddress?.phone,
            },
            // Same as the app's "cancel payment?" dialog
            modal: { confirm_close: true },
            handler: async (rp) => {
                if (razorpayHandledRef.current) return;
                razorpayHandledRef.current = true;

                const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = rp;
                setVerifying(true);

                try {
                    const placeResp = await api.placeOrder({
                        ...orderValues,
                        razorpay_payment_id,
                        razorpay_order_id,
                        razorpay_signature,
                        grandTotal: payable,
                        orderTotal: complete,
                        pendingAmount,
                        paidAmount: payable,
                        payment_method: "RAZORPAY",
                        currency: "INR",
                        ...billingDetails,
                    });

                    if (placeResp?.data?.success === false) {
                        throw new Error(
                            placeResp?.data?.data?.message || placeResp?.data?.message || "Order was not saved"
                        );
                    }

                    const placed =
                        placeResp?.data?.data?.order ??
                        placeResp?.data?.order ??
                        placeResp?.data?.data ??
                        placeResp?.data;

                    const orderId = extractOrderId(placed) ?? razorpay_order_id;

                    dispatch(setAllCarts([]));
                    navigate(`/thankyouPopup?order_id=${encodeURIComponent(orderId)}`, { replace: true });
                } catch (error) {
                    console.log("[RAZORPAY PLACE ORDER ERROR]", error?.response?.data || error);
                    // "Your payment may have gone through, but the order was not saved..."
                    navigate(
                        `/paymentFailed?kind=error&src=rzp&ref=${encodeURIComponent(
                            razorpay_payment_id || ""
                        )}&reason=${encodeURIComponent(getErrorMessage(error))}`,
                        { replace: true }
                    );
                } finally {
                    setVerifying(false);
                }
            },
        };

        const razorpay = new window.Razorpay(options);
        razorpay.on("payment.failed", (resp) => {
            razorpayHandledRef.current = true;
            navigate(
                `/paymentFailed?src=rzp&reason=${encodeURIComponent(resp?.error?.description || "")}`
            );
        });
        razorpay.open();
    };

    /* ---------------- HDFC ---------------- */

    // returns true when the browser is being sent to HDFC
    const startHdfc = async (billingDetails) => {
        const response = await api.paymentStepOneHdfc({ amount: payable });

        const paymentUrl = validateHdfcPaymentUrl(extractHdfcPaymentUrl(response));

        const gatewayOrder =
            response?.data?.order ??
            response?.data?.data?.order ??
            response?.data?.data ??
            response?.data;

        const gatewayOrderId = extractOrderId(gatewayOrder);

        if (!gatewayOrderId) {
            throw new Error("HDFC gateway order ID was not returned. Cannot save the order draft.");
        }
        if (!paymentUrl) {
            throw new Error("Unable to initiate payment. HDFC payment URL was not returned.");
        }

        let draftOrderId;

        try {
            const draftResponse = await api.saveOrderDraft({
                ...orderValues,
                order_id: gatewayOrderId,
                grandTotal: complete,
                advancePaid: payable,
                pendingAmount,
                paidAmount: 0,
                payment_method: "HDFC",
                currency: "INR",
                ...billingDetails,
            });

            const savedDraft =
                draftResponse?.data?.data?.draft ??
                draftResponse?.data?.draft ??
                draftResponse?.data?.data?.order ??
                draftResponse?.data?.data ??
                draftResponse?.data?.order ??
                draftResponse?.data;

            draftOrderId =
                savedDraft?._id !== undefined && savedDraft?._id !== null
                    ? String(savedDraft._id)
                    : extractOrderId(savedDraft);
        } catch (draftError) {
            console.log("[HDFC DRAFT ERROR]", draftError?.response?.data || draftError);

            // A 400 means the order is invalid (e.g. PAN missing). Stop before the
            // customer is sent to pay for an order that cannot be placed.
            if (draftError?.response?.status === 400) throw draftError;

            // Anything else is not fatal: the backend can still create the order
            // from the placeOrder payload after the payment succeeds.
        }

        // Keep everything the return page needs to place the order.
        saveHdfcStash({
            gatewayOrderId,
            draftOrderId,
            payload: orderValues,
            billingDetails,
            actualCompletePrice: complete,
            amountPayableNow: payable,
            pendingAmount,
        });

        window.location.href = paymentUrl;
        return true;
    };

    /* ---------------- Pay ---------------- */

    const startPayment = useCallback(async () => {
        if (processing || verifying) return;

        const method = values?.payment?.method;
        if (!method) {
            Toastify.error("Please select a payment method");
            return;
        }
        if (!token) {
            Toastify.error("Please login to your account");
            return;
        }

        const billingDetails = buildBillingDetails(values);
        if (!billingDetails) {
            Toastify.error("No valid billing address available.");
            return;
        }
        if (!(payable > 0)) {
            Toastify.error("The amount payable is ₹0, so payment cannot be started. Please check the product price.");
            return;
        }

        setProcessing(true);
        let redirecting = false;

        try {
            const pinCheck = await api.pinCodeValidation({
                pincode: String(values.billingAddress.pincode),
            });

            // The API's own flag is in response.data (the old web code looked at
            // the HTTP status object, so this check never fired).
            if (pinCheck?.data?.status === false) {
                Toastify.error("Delivery is not available for this address. Please enter a different address.");
                return;
            }

            if (method === "RAZORPAY") {
                await startRazorpay(billingDetails);
            } else if (method === "HDFC") {
                redirecting = await startHdfc(billingDetails);
            } else if (method === "BANK_TRANSFER" || method === "INTERNATIONAL_WIRE") {
                // Same as the app: go to the bank details + receipt upload step.
                // The order is created there, after the receipt is uploaded.
                // International wire first shows the wire instructions (the app's
                // International Payment screen), then the same bank details step.
                navigate("/bankTransfer", {
                    state: {
                        mode: "order",
                        international: method === "INTERNATIONAL_WIRE",
                        checkout: {
                            values,
                            amountPayableNow: payable,
                            actualCompletePrice: complete,
                        },
                    },
                });
            }
        } catch (error) {
            console.log("[PAYMENT ERROR]", error?.response?.data || error);
            Toastify.error(
                getErrorMessage(error) || "Something went wrong while starting payment. Please try again."
            );
        } finally {
            if (!redirecting) setProcessing(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [values, token, payable, complete, processing, verifying]);

    return { startPayment, processing, verifying };
}