import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import styles from "./bankTransfer.module.css";
import api from "../../../helper/Api";
import Toastify from "../../../helper/Toastify";
import {
    ORDERS_ROUTE,
    buildBillingDetails,
    getErrorMessage,
} from "../../../helper/paymentFlow";
import { useCurrency } from "../../../Website/context/CurrencyContext";
import {
    formatOrderAmount,
    getOrderCurrencyCountry,
    getOrderDeliveryCountryName,
} from "../../../helper/currency";

const CTX_KEY = "pj_bank_transfer_ctx";
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const WIRE_POINTS = [
    "Kindly complete your payment via wire transfer using the bank details provided below.",
    "Important: Payment must be received in the official currency of the destination country.",
    "For example, if the delivery destination is the USA, PAVITHRA JEWELS must receive the payment in USD (US Dollars). The same applies to other countries, where payment must be received in the respective country’s official currency.",
    "Once the transfer has been initiated, kindly upload the payment receipt or transaction confirmation PDF/screenshot.",
    "Once PAVITHRA JEWELS has received and verified your payment, our team will contact you via WhatsApp or email with further updates regarding your order and international delivery.",
];

const readContext = (state) => {
    if (state?.mode) {
        try {
            sessionStorage.setItem(CTX_KEY, JSON.stringify(state));
        } catch (e) {
            // Ignore session storage errors
        }
        return state;
    }

    try {
        return JSON.parse(sessionStorage.getItem(CTX_KEY));
    } catch (e) {
        return null;
    }
};

const clearContext = () => {
    try {
        sessionStorage.removeItem(CTX_KEY);
    } catch (e) {
        // Ignore session storage errors
    }
};

const toPaymentOption = (raw, fallbackAdvance) => {
    const s = String(raw ?? "").toLowerCase();

    if (/full/.test(s)) return "FULL";
    if (/ad|advance|50/.test(s)) return "ADVANCE";

    return fallbackAdvance ? "ADVANCE" : "FULL";
};

const BankTransfer = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const {
        selectedCountry,
        setSelectedCountry,
        exchangeRates,
    } = useCurrency();

    const ctx = useMemo(
        () => readContext(location.state),
        [location.state]
    );

    const mode = ctx?.mode;
    const isInternational =
        mode === "order" && ctx?.international === true;

    const amountPayableNow =
        mode === "order"
            ? Number(ctx?.checkout?.amountPayableNow) || 0
            : Number(ctx?.amount) || 0;

    // "Pay remaining" and "resubmit" only receive the order id, so load the
    // order to find its delivery country.
    const [loadedOrder, setLoadedOrder] = useState(null);

    useEffect(() => {
        if (mode === "order" || !ctx?.orderId) return undefined;

        let active = true;
        setLoadedOrder(null);

        (async () => {
            let details = {};

            try {
                const res = await api.getOrderDetails(ctx.orderId);
                details = res?.data?.data?.data || {};
            } catch (e) {
                console.log("[BANK TRANSFER] order load failed:", e);
            }

            if (active) setLoadedOrder(details);
        })();

        return () => {
            active = false;
        };
    }, [mode, ctx?.orderId]);

    const orderForCurrency =
        mode === "order" ? ctx?.checkout?.values : loadedOrder;

    const hasDeliveryCountry = Boolean(
        getOrderDeliveryCountryName(orderForCurrency)
    );

    const currencyCountry = orderForCurrency
        ? getOrderCurrencyCountry(orderForCurrency, selectedCountry)
        : null;

    const countryName = currencyCountry?.name;
    const countryCurrency = currencyCountry?.currency;
    const countryCode = currencyCountry?.code?.toLowerCase();

    // Keep the navbar flag and currency in step with the delivery country.
    useEffect(() => {
        if (!hasDeliveryCountry || !countryCode) return;

        setSelectedCountry({
            name: countryName,
            currency: countryCurrency,
            code: countryCode,
        });
    }, [
        hasDeliveryCountry,
        countryName,
        countryCurrency,
        countryCode,
        setSelectedCountry,
    ]);

    const displayCurrency = countryCurrency || "";

    const convertedAmount = currencyCountry
        ? formatOrderAmount(amountPayableNow, currencyCountry, exchangeRates)
        : "--";

    const formattedAmount =
        convertedAmount === "--" ? "Loading amount..." : convertedAmount;

    const [step, setStep] = useState(
        isInternational ? "intro" : "details"
    );

    const [bankDetails, setBankDetails] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [referenceNumber, setReferenceNumber] = useState("");
    const [remarks, setRemarks] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const submittingRef = useRef(false);

    useEffect(() => {
        if (!ctx) {
            navigate("/cart", { replace: true });
        }
    }, [ctx, navigate]);

    const loadBankDetails = useCallback(async () => {
        setLoading(true);
        setError(false);

        try {
            const res = await api.getBankDetails();
            const data = res?.data?.data ?? res?.data;

            if (
                !data ||
                typeof data !== "object" ||
                !data.accountNumber ||
                !data.ifsc
            ) {
                throw new Error("Incomplete bank details");
            }

            setBankDetails({
                bankName: data.bankName ?? "",
                branch: data.branch ?? "",
                accountName: data.accountName ?? "",
                accountNumber: data.accountNumber ?? "",
                ifsc: data.ifsc ?? "",
                swift: data.swift ?? "",
            });
        } catch (e) {
            setBankDetails(null);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBankDetails();
    }, [loadBankDetails]);

    useEffect(() => {
        if (file && file.type?.startsWith("image/")) {
            const url = URL.createObjectURL(file);
            setPreviewUrl(url);

            return () => URL.revokeObjectURL(url);
        }

        setPreviewUrl("");
        return undefined;
    }, [file]);

    const handleCopy = async (value) => {
        if (!value) return;

        try {
            await navigator.clipboard.writeText(value);
            toast.success("Copied");
        } catch (e) {
            Toastify.error("Could not copy. Please copy it manually.");
        }
    };

    const handlePickFile = (e) => {
        const picked = e.target.files?.[0];
        e.target.value = "";

        if (!picked) return;

        const okType =
            picked.type?.startsWith("image/") ||
            picked.type === "application/pdf";

        if (!okType) {
            Toastify.error(
                "Please upload an image (JPEG / PNG) or a PDF."
            );
            return;
        }

        if (picked.size > MAX_FILE_BYTES) {
            Toastify.error(
                "The file is too large. Maximum size is 10 MB."
            );
            return;
        }

        setFile(picked);
    };

    const uploadReceipt = async () => {
        const safeName =
            file.name?.replace(/[^a-zA-Z0-9._-]/g, "_") ||
            `receipt_${Date.now()}`;

        const contentType =
            file.type || "application/octet-stream";

        const { data } = await api.getPutSignedUrl({
            key: `${Date.now()}_${safeName}`,
            fileName: safeName,
            fileType: contentType,
        });

        const signed = data?.data ?? data;

        if (!signed?.preSigned || !signed?.url) {
            throw new Error(
                "Could not get an upload URL for the receipt."
            );
        }

        await axios.put(signed.preSigned, file, {
            headers: { "Content-Type": contentType },
        });

        return signed.url;
    };

    const buildOrderBody = (receiptUrl) => {
        const {
            values,
            amountPayableNow: payable,
            actualCompletePrice,
        } = ctx.checkout;

        const complete = Number(actualCompletePrice) || 0;
        const fallbackAdvance =
            Number(payable) < complete - 0.01;

        const products = (values.products || []).map((p) => ({
            productId: String(p?.productId ?? "").trim(),
            productName: p?.productName,
            quantity: p?.quantity ?? 1,
            sellingPrice: p?.sellingPrice,
            paymentOption: toPaymentOption(
                p?.selectedPaymentType || values?.payment?.status,
                fallbackAdvance
            ),
        }));

        if (products.length === 0) {
            throw new Error(
                "Your order has no products. Please return to your cart and try again."
            );
        }

        const invalid = products.filter((p) => {
            const n = Number(p.productId);

            return (
                !/^\d+$/.test(p.productId) ||
                !Number.isSafeInteger(n) ||
                n <= 0
            );
        });

        if (invalid.length > 0) {
            throw new Error(
                "A product ID is missing or invalid. Please return to your cart and try again."
            );
        }

        const billingDetails = buildBillingDetails(values);

        if (!billingDetails) {
            throw new Error("Billing address is required.");
        }

        return {
            products,

            panImage: values.panImage || undefined,
            panNumber: values.panNumber || undefined,
            gstIN: values.gstIN ?? "",
            companyName: values.companyName ?? "",

            dlImage: values.dlImage || undefined,
            dlNumber: values.dlNumber || undefined,
            dlFileName: values.dlFileName ?? "",
            dlFileType: values.dlFileType ?? "",

            billingAddress: values.billingAddress,
            shippingAddress: values.shippingAddress,

            discount: 0,
            total: complete,
            grandTotal: Number(payable) || 0,
            termsAndCondition: Boolean(values.termsAndCondition),
            saveBillingAddress: Boolean(values.saveBillingAddress),

            payment_method: "BANK_TRANSFER",

            // Keep the existing backend amount and currency unchanged.
            currency: "INR",
            amountPaid: Number(payable) || 0,
            amount_payable_now: Number(payable) || 0,

            receiptUrl,
            bankTransferReceipt: receiptUrl,
            referenceNumber: referenceNumber.trim() || undefined,
            remarks: remarks.trim() || undefined,

            ...billingDetails,
        };
    };

    const handleSubmit = async () => {
        if (submittingRef.current) return;

        if (!file) {
            Toastify.error(
                "Please upload your payment receipt before continuing."
            );
            return;
        }

        if (!(amountPayableNow > 0)) {
            Toastify.error(
                "The payment amount could not be calculated. Please go back and try again."
            );
            return;
        }

        submittingRef.current = true;
        setSubmitting(true);

        try {
            const receiptUrl = await uploadReceipt();

            if (!receiptUrl) {
                throw new Error(
                    "Receipt upload failed. Please try again."
                );
            }

            const ref = referenceNumber.trim() || undefined;
            const note = remarks.trim() || undefined;

            if (mode === "order") {
                const resp = await api.submitBankTransferOrder(
                    buildOrderBody(receiptUrl)
                );

                const body = resp?.data;

                const orderId =
                    body?.orderId ??
                    body?.order?._id ??
                    body?.data?.orderId ??
                    body?.data?.order?._id;

                if (
                    (body?.success === true ||
                        body?.data?.success === true) &&
                    orderId
                ) {
                    toast.success(
                        "Order placed successfully. Your receipt has been submitted for verification."
                    );

                    clearContext();

                    setTimeout(
                        () =>
                            navigate(ORDERS_ROUTE, {
                                replace: true,
                            }),
                        1000
                    );

                    return;
                }

                Toastify.error(
                    body?.message ||
                    "The server did not confirm the order. Please check your Orders before retrying."
                );

                return;
            }

            if (mode === "remaining") {
                const resp =
                    await api.submitRemainingBankTransfer(
                        ctx.orderId,
                        {
                            amount: amountPayableNow,
                            paymentMethod: "BANK_TRANSFER",
                            receiptUrl,
                            referenceNumber: ref,
                            remarks: note,
                        }
                    );

                if (resp?.data?.success) {
                    toast.success(
                        "Receipt submitted. We will verify it shortly."
                    );

                    clearContext();

                    setTimeout(
                        () =>
                            navigate(
                                `/orderDetails/${ctx.orderId}`,
                                { replace: true }
                            ),
                        1000
                    );

                    return;
                }

                Toastify.error(
                    resp?.data?.message ||
                    "Could not submit your receipt. Please try again."
                );

                return;
            }

            if (mode === "resubmit") {
                const resp = await api.resubmitBankTransfer(
                    ctx.orderId,
                    {
                        receiptUrl,
                        referenceNumber: ref,
                        remarks: note,
                    }
                );

                if (resp?.data?.success) {
                    toast.success(
                        "Payment receipt resubmitted successfully."
                    );

                    clearContext();

                    setTimeout(
                        () =>
                            navigate(
                                `/orderDetails/${ctx.orderId}`,
                                { replace: true }
                            ),
                        1000
                    );

                    return;
                }

                Toastify.error(
                    resp?.data?.message ||
                    "Could not resubmit your receipt. Please try again."
                );
            }
        } catch (error) {
            console.error(
                "[BANK TRANSFER] submit failed:",
                error?.response?.data || error
            );

            Toastify.error(
                error?.response?.data?.message ||
                error?.response?.data?.error ||
                getErrorMessage(error) ||
                "Could not submit your receipt. Please try again."
            );
        } finally {
            submittingRef.current = false;
            setSubmitting(false);
        }
    };

    if (!ctx) return null;

    const title =
        mode === "remaining"
            ? "Pay Remaining Amount"
            : mode === "resubmit"
                ? "Resubmit Payment Receipt"
                : "Bank Transfer";

    const canProceed =
        !!bankDetails && !loading && !error;

    const canSubmit =
        !!file && !submitting && amountPayableNow > 0;

    const checkoutProducts =
        ctx?.checkout?.values?.products || [];

    const productLabel =
        checkoutProducts.length === 1
            ? checkoutProducts[0]?.productName || "—"
            : `${checkoutProducts.length} items`;

    const completePrice =
        Number(ctx?.checkout?.actualCompletePrice) || 0;

    const paymentTypeLabel =
        completePrice > 0 &&
        amountPayableNow >= completePrice - 0.01
            ? "Full Payment"
            : "Advance Payment";

    const handleBack = () => {
        if (step === "receipt") {
            setStep("details");
        } else if (step === "details" && isInternational) {
            setStep("intro");
        } else {
            navigate(-1);
        }
    };

    return (
        <div className={styles.page}>
            <div className={styles.card}>
                <div className={styles.header}>
                    <button
                        type="button"
                        className={styles.backBtn}
                        onClick={handleBack}
                        disabled={submitting}
                    >
                        ‹ Back
                    </button>

                    <h2 className={styles.title}>
                        {step === "receipt"
                            ? "Upload Payment Receipt"
                            : step === "intro"
                                ? "International Payment"
                                : title}
                    </h2>

                    <span className={styles.headerSpacer} />
                </div>

                {step === "intro" && (
                    <>
                        <p className={styles.intro}>
                            Pay for your Pavithra Jewels order through an international wire transfer.
                        </p>

                        <div className={styles.bankCard}>
                            <DetailRow
                                label="PRODUCT"
                                value={productLabel}
                            />

                            <DetailRow
                                label="PAYMENT TYPE"
                                value={paymentTypeLabel}
                            />

                            <DetailRow
                                label="AMOUNT PAYABLE NOW"
                                value={formattedAmount}
                                last
                            />
                        </div>

                        <h3 className={styles.sectionTitle}>
                            Payment Method
                        </h3>

<div className={styles.bankCard}>
    <DetailRow
        label="INTERNATIONAL WIRE TRANSFER"
        value={
            <>
                Transfer the payment directly from your bank account to the
                <br />
                <span style={{ display: "inline-block", marginTop: "5px" }}>
                    Pavithra Jewels bank account.
                </span>
            </>
        }
        last
    />
</div>

                        <h3 className={styles.sectionTitle}>
                            Wire Transfer Instructions
                        </h3>

                        {WIRE_POINTS.map((text, i) => (
                            <div key={text} className={styles.stepRow}>
                                <span className={styles.stepNumber}>
                                    {i + 1}
                                </span>

                                <span className={styles.stepText}>
                                    {text}
                                </span>
                            </div>
                        ))}

                        <button
                            type="button"
                            className={styles.cta}
                            onClick={() => setStep("details")}
                        >
                            View Bank Details
                        </button>
                    </>
                )}

                {step === "details" && (
                    <>
                        <div className={styles.amountBox}>
                            <span className={styles.amountLabel}>
                                AMOUNT TO PAY
                            </span>

                            <span className={styles.amountValue}>
                                {formattedAmount}
                            </span>

                            <span className={styles.amountHint}>
                                Currency: {displayCurrency}
                            </span>
                        </div>

                        <p className={styles.intro}>
                            Transfer the exact amount to the bank account below.
                        </p>

                        {loading && (
                            <div className={styles.stateBox}>
                                Loading bank details...
                            </div>
                        )}

                        {!loading && error && (
                            <div className={styles.stateBox}>
                                <p>
                                    Could not load bank details. Please check your connection and try again.
                                </p>

                                <button
                                    type="button"
                                    className={styles.retryBtn}
                                    onClick={loadBankDetails}
                                >
                                    Retry
                                </button>
                            </div>
                        )}

                        {canProceed && (
                            <div className={styles.bankCard}>
                                <DetailRow
                                    label="BANK NAME"
                                    value={bankDetails.bankName}
                                />

                                <DetailRow
                                    label="BRANCH"
                                    value={bankDetails.branch}
                                />

                                <DetailRow
                                    label="ACCOUNT NAME"
                                    value={bankDetails.accountName}
                                />

                                <DetailRow
                                    label="ACCOUNT NUMBER"
                                    value={bankDetails.accountNumber}
                                    onCopy={() =>
                                        handleCopy(
                                            bankDetails.accountNumber
                                        )
                                    }
                                />

                                <DetailRow
                                    label="IFSC"
                                    value={bankDetails.ifsc}
                                    onCopy={() =>
                                        handleCopy(bankDetails.ifsc)
                                    }
                                />

                                <DetailRow
                                    label="SWIFT"
                                    value={bankDetails.swift}
                                    onCopy={() =>
                                        handleCopy(bankDetails.swift)
                                    }
                                    last
                                />
                            </div>
                        )}

                        <h3 className={styles.sectionTitle}>
                            Transfer Instructions
                        </h3>

                        {[
                            "Transfer the exact payable amount.",
                            "Save the payment confirmation / receipt.",
                            "Upload the receipt in the next step.",
                            "Enter the transaction/reference number.",
                        ].map((text, i) => (
                            <div key={text} className={styles.stepRow}>
                                <span className={styles.stepNumber}>
                                    {i + 1}
                                </span>

                                <span className={styles.stepText}>
                                    {text}
                                </span>
                            </div>
                        ))}

                        <button
                            type="button"
                            className={styles.cta}
                            disabled={!canProceed}
                            onClick={() => setStep("receipt")}
                        >
                            I've Made the Transfer
                        </button>
                    </>
                )}

                {step === "receipt" && (
                    <>
                        <p className={styles.intro}>
                            Upload proof of your bank transfer to help us verify your payment.
                        </p>

                        <div className={styles.amountBanner}>
                            <span className={styles.amountBannerLabel}>
                                Amount to Pay
                            </span>

                            <span className={styles.amountBannerText}>
                                {formattedAmount}
                            </span>
                        </div>

                        <input
                            id="receiptFile"
                            type="file"
                            accept="image/jpeg,image/png,application/pdf"
                            style={{ display: "none" }}
                            onChange={handlePickFile}
                        />

                        {!file ? (
                            <label
                                htmlFor="receiptFile"
                                className={styles.uploadBox}
                            >
                                <span className={styles.uploadTitle}>
                                    Upload Receipt
                                </span>

                                <span className={styles.uploadSub}>
                                    JPEG, PNG or PDF (max 10 MB)
                                </span>
                            </label>
                        ) : (
                            <>
                                <div className={styles.previewBox}>
                                    {previewUrl ? (
                                        <img
                                            src={previewUrl}
                                            alt="Receipt preview"
                                            className={styles.previewImg}
                                        />
                                    ) : (
                                        <span className={styles.pdfIcon}>
                                            PDF
                                        </span>
                                    )}
                                </div>

                                <div className={styles.fileRow}>
                                    <span className={styles.fileName}>
                                        ✓ {file.name}
                                    </span>

                                    <label
                                        htmlFor="receiptFile"
                                        className={styles.replace}
                                    >
                                        Replace
                                    </label>
                                </div>
                            </>
                        )}

                        <label className={styles.fieldLabel}>
                            Transaction / Reference Number (Optional)
                        </label>

                        <input
                            className={styles.input}
                            type="text"
                            value={referenceNumber}
                            onChange={(e) =>
                                setReferenceNumber(
                                    e.target.value.toUpperCase()
                                )
                            }
                            placeholder="Enter reference number"
                        />

                        <label className={styles.fieldLabel}>
                            Remarks (Optional)
                        </label>

                        <textarea
                            className={`${styles.input} ${styles.textarea}`}
                            value={remarks}
                            onChange={(e) =>
                                setRemarks(e.target.value)
                            }
                            placeholder="Add notes here..."
                        />

                        <button
                            type="button"
                            className={styles.cta}
                            disabled={!canSubmit}
                            onClick={handleSubmit}
                        >
                            {submitting ? "Submitting..." : "Submit"}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

const DetailRow = ({ label, value, onCopy, last }) => (
    <div
        className={`${styles.detailRow} ${
            last ? "" : styles.detailRowBorder
        }`}
    >
        <div>
            <div className={styles.detailLabel}>
                {label}
            </div>

            <div className={styles.detailValue}>
                {value || "—"}
            </div>
        </div>

        {onCopy && (
            <button
                type="button"
                className={styles.copyBtn}
                onClick={onCopy}
            >
                Copy
            </button>
        )}
    </div>
);

export default BankTransfer;