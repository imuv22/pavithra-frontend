/**
 * src/helper/paymentFlow.js
 *
 * Web port of the logic in the React Native app's PaymentScreen.tsx.
 * Pure helpers + the "place the order after HDFC says paid" routine.
 */
import api from "./Api";

/* ---------------- constants (same values as the app) ---------------- */

export const RAZORPAY_MAX_AMOUNT = 1000000; // Razorpay is hidden above ₹10,00,000
export const PLACE_ORDER_MAX_ATTEMPTS = 8; // HDFC placeOrder retries (~16s)
export const PLACE_ORDER_RETRY_MS = 2000;
export const ORDER_REDIRECT_DELAY_MS = 2000; // success screen -> Orders

// TODO: set this to the real route of your Orders list page (see App.js).
export const ORDERS_ROUTE = "/orders";

// Statuses HDFC itself reports (via the backend) when the payment did not go through.
export const HDFC_GATEWAY_FAILED_STATUSES = [
    "AUTHORIZATION_FAILED",
    "AUTHENTICATION_FAILED",
    "FAILED",
    "CANCELLED",
    "CANCELED",
    "DECLINED",
    "JUSPAY_DECLINED",
    "NEW",
];

/* ---------------- small utils ---------------- */

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const normalizeStatus = (value) =>
    String(value ?? "").trim().toUpperCase();

export const getErrorMessage = (error) =>
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    "";

export const extractOrderId = (value) => {
    if (!value) return undefined;
    const candidate =
        value?.hdfc_order_id ??
        value?.hdfcOrderId ??
        value?.order_id ??
        value?.orderId ??
        value?._id ??
        value?.id;
    return candidate !== undefined && candidate !== null && String(candidate).trim()
        ? String(candidate).trim()
        : undefined;
};

export const extractHdfcPaymentUrl = (response) => {
    const d = response?.data;
    const candidates = [
        d?.paymentUrl, d?.payment_url, d?.paymentURL, d?.redirectUrl, d?.redirect_url, d?.url,
        d?.data?.paymentUrl, d?.data?.payment_url, d?.data?.paymentURL,
        d?.data?.redirectUrl, d?.data?.redirect_url, d?.data?.url,
        d?.data?.order?.paymentUrl, d?.data?.order?.payment_url,
        d?.data?.order?.redirectUrl, d?.data?.order?.redirect_url, d?.data?.order?.url,
        d?.order?.paymentUrl, d?.order?.payment_url,
        d?.order?.redirectUrl, d?.order?.redirect_url, d?.order?.url,
    ];
    return candidates.find((c) => typeof c === "string" && c.trim())?.trim();
};

export const validateHdfcPaymentUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return undefined;
    const url = value.trim();
    return url.startsWith("https://") || url.startsWith("http://") ? url : undefined;
};

/**
 * Billing fields the backend expects on placeOrder / saveOrderDraft.
 * Same mapping the website already used; falls back to the shipping address.
 */
export const buildBillingDetails = (values) => {
    const b = values?.billingAddress;
    const s = values?.shippingAddress;

    if (b?.firstName && b?.lastName && b?.pincode) {
        return {
            billing_customer_name: b.firstName,
            billing_last_name: b.lastName,
            billing_address: `${b.streetAddress}, ${b.unit}`,
            billing_city: b.city,
            billing_pincode: b.pincode,
            billing_state: b.state,
            billing_country: b.country,
            billing_phone: b.phone,
        };
    }
    if (s?.firstName && s?.pincode) {
        return {
            billing_customer_name: s.firstName,
            billing_last_name: s.lastName,
            billing_address: s.streetAddress,
            billing_city: s.city,
            billing_pincode: s.pincode,
            billing_state: s.state,
            billing_country: s.country,
            billing_phone: s.phone,
        };
    }
    return null;
};

/* ---------------- HDFC checkout stash ----------------
 * On the app, the HDFC WebView lives inside the checkout screen, so all the
 * order data is still in memory when payment finishes. On the web the browser
 * leaves the site and comes back, so we keep that data in localStorage until
 * the return page (/thankyouPopup or /paymentFailed) places the order.
 */

const STASH_KEY = "pj_hdfc_checkout";
const STASH_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export const saveHdfcStash = (data) => {
    try {
        localStorage.setItem(STASH_KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
    } catch (e) {
        console.log("[HDFC STASH] could not save", e);
    }
};

export const readHdfcStash = () => {
    try {
        const raw = localStorage.getItem(STASH_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.savedAt || Date.now() - parsed.savedAt > STASH_TTL_MS) {
            localStorage.removeItem(STASH_KEY);
            return null;
        }
        return parsed;
    } catch (e) {
        return null;
    }
};

export const clearHdfcStash = () => {
    try {
        localStorage.removeItem(STASH_KEY);
    } catch (e) {
        /* ignore */
    }
};

/** True when the stash belongs to the order id in the return URL (or the URL has none). */
export const stashMatches = (stash, urlOrderId) => {
    if (!stash) return false;
    if (!urlOrderId) return true;
    return [stash.gatewayOrderId, stash.draftOrderId]
        .filter(Boolean)
        .map(String)
        .includes(String(urlOrderId));
};

/* ---------------- place the order after HDFC ---------------- */

/**
 * Same behaviour as finishHdfcSuccess / placeHdfcOrder in the app:
 *  - calls /user/placeOrder with payment_method "HDFC" (backend verifies with HDFC
 *    and is idempotent per order_id)
 *  - retries up to 8 times, 2s apart, while HDFC has not reported CHARGED
 *  - when arriving from a failure URL it makes a single attempt
 *
 * Resolves to one of:
 *   { status: "placed", orderId }
 *   { status: "failed" }                  -> HDFC says the payment did not go through
 *   { status: "error", reason }           -> payment may have gone through, order not saved
 */
export const placeHdfcOrderWithRetry = async ({
    stash,
    urlOrderId,
    fromFailureUrl = false,
}) => {
    const gatewayOrderId = stash?.gatewayOrderId || urlOrderId;

    const body = {
        ...stash.payload,
        order_id: gatewayOrderId,
        hdfc_order_id: gatewayOrderId,
        draft_order_id: stash.draftOrderId,
        grandTotal: stash.actualCompletePrice,
        advancePaid: stash.amountPayableNow,
        pendingAmount: stash.pendingAmount,
        paidAmount: stash.amountPayableNow,
        currency: "INR",
        ...stash.billingDetails,
        // Last, so nothing above can overwrite it: the backend uses this to
        // choose the HDFC flow instead of the Razorpay one.
        payment_method: "HDFC",
    };

    const maxAttempts = fromFailureUrl ? 1 : PLACE_ORDER_MAX_ATTEMPTS;
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const response = await api.placeOrder(body);

            // The old web flow also treated { success: false } as a failure.
            if (response?.data?.success === false) {
                // eslint-disable-next-line no-throw-literal
                throw { response: { status: 409, data: response.data } };
            }

            const placed =
                response?.data?.data?.order ??
                response?.data?.order ??
                response?.data?.data ??
                response?.data;

            return { status: "placed", orderId: extractOrderId(placed) ?? gatewayOrderId };
        } catch (placeError) {
            lastError = placeError;
            console.log("[HDFC PLACE ORDER ERROR]", {
                attempt,
                status: placeError?.response?.status,
                response: placeError?.response?.data || placeError?.message,
            });

            const status = placeError?.response?.status;
            const gatewayStatus = normalizeStatus(placeError?.response?.data?.paymentStatus);

            // HDFC itself says the payment did not go through: stop.
            if (
                HDFC_GATEWAY_FAILED_STATUSES.includes(gatewayStatus) ||
                (fromFailureUrl && status === 409)
            ) {
                return { status: "failed" };
            }

            // 400 / 401 / 403 / 404 will not fix themselves by retrying.
            if (status && status < 500 && status !== 409) break;

            if (attempt < maxAttempts) await sleep(PLACE_ORDER_RETRY_MS);
        }
    }

    return { status: "error", reason: getErrorMessage(lastError), orderId: gatewayOrderId };
};