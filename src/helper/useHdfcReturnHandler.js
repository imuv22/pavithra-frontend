import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useLocation } from "react-router-dom";
import { setAllCarts } from "../redux/cartSlice";
import {
    clearHdfcStash,
    placeHdfcOrderWithRetry,
    readHdfcStash,
    stashMatches,
} from "./paymentFlow";

/**
 * Use on the pages HDFC sends the customer back to (/thankyouPopup and
 * /paymentFailed). Same job as finishHdfcSuccess in the app's PaymentScreen:
 * ask the backend to place the order (it verifies with HDFC and is idempotent),
 * even when the return URL looks like a failure.
 *
 * status: "checking" | "placed" | "failed" | "error"
 */
export default function useHdfcReturnHandler({ fromFailureUrl = false, enabled = true } = {}) {
    const dispatch = useDispatch();
    const { search } = useLocation();
    const startedRef = useRef(false);

    const params = new URLSearchParams(search);
    const urlOrderId = params.get("order_id") || params.get("orderId") || undefined;
    const needsPlacement = params.get("place") === "1";
    const urlReason = params.get("reason") || "";

    const [result, setResult] = useState({
        status: enabled ? "checking" : fromFailureUrl ? "failed" : "placed",
        orderId: urlOrderId,
        reason: urlReason,
    });

    useEffect(() => {
        if (!enabled || startedRef.current) return;
        startedRef.current = true;

        const stash = readHdfcStash();

        // Nothing to place from (Razorpay, pay-remaining, or another browser).
        if (!stash || !stashMatches(stash, urlOrderId)) {
            if (needsPlacement) {
                setResult({
                    status: "error",
                    orderId: urlOrderId,
                    reason:
                        "Your payment was received, but the order could not be completed in this browser. " +
                        "Please contact Pavithra Jewels support with the reference below. Do not pay again.",
                });
            } else {
                setResult({
                    status: fromFailureUrl ? "failed" : "placed",
                    orderId: urlOrderId,
                    reason: urlReason,
                });
            }
            return;
        }

        (async () => {
            const outcome = await placeHdfcOrderWithRetry({ stash, urlOrderId, fromFailureUrl });

            if (outcome.status === "placed") {
                clearHdfcStash();
                dispatch(setAllCarts([]));
                setResult({ status: "placed", orderId: outcome.orderId, reason: "" });
            } else if (outcome.status === "failed") {
                clearHdfcStash();
                setResult({ status: "failed", orderId: urlOrderId, reason: urlReason });
            } else {
                // Keep the stash so a refresh can try again.
                setResult({
                    status: "error",
                    orderId: outcome.orderId || urlOrderId,
                    reason: outcome.reason || "",
                });
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return result;
}