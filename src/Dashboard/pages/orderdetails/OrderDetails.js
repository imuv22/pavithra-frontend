import React, { useEffect, useState } from 'react';
import styles from "./orderdetails.module.css"
import { Box, CircularProgress, Step, StepConnector, StepLabel, Stepper, Typography, useMediaQuery, useTheme } from '@mui/material';
import ReviewPopup from '../../components/reviewpopup/ReviewPopup';
import Myprofile from '../myprofile/Myprofile';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { getOrderDetailsThunk, setOrderRefresh } from '../../../redux/orderSlice';
import { formatedate, formatedateTime } from '../../../helper/utils';
import api from '../../../helper/Api';
import Toastify from '../../../helper/Toastify';
import { styled } from "@mui/system";
import CheckIcon from "@mui/icons-material/Check";
import { useCurrency } from '../../../Website/context/CurrencyContext';
import { formatOrderAmount, getOrderCurrencyCountry } from '../../../helper/currency';

// ---------- Tracking status helpers (match the app's labels) ----------
// Edit the labels here so they match exactly what the app displays.
const STATUS_LABELS = {
    NEW: 'Order received',
    PROCESSING: 'Processing',
    PACKED: 'Packed',
    SHIPPED: 'Shipped',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
};

// Unknown statuses show a readable version of their own name instead of "Delivered"
const getStatusLabel = (name) => {
    if (!name) return '';
    if (STATUS_LABELS[name]) return STATUS_LABELS[name];
    const readable = String(name).replace(/_/g, ' ').toLowerCase();
    return readable.charAt(0).toUpperCase() + readable.slice(1);
};

// Remove repeated statuses, keeping the first entry of each
const getUniqueStatuses = (statusArr = []) => {
    const seen = new Set();
    return (statusArr || []).filter((s) => {
        if (seen.has(s.name)) return false;
        seen.add(s.name);
        return true;
    });
};

// Custom Connector
const CustomConnector = styled(StepConnector)(({ theme }) => ({
    "&.MuiStepConnector-root": {
        top: 12,
        left: "calc(-50% + 20px)",
        right: "calc(50% + 20px)",
        [theme.breakpoints.down("sm")]: {
            top: 12,
            left: "calc(-50% + 16px)",
            right: "calc(50% + 16px)",
        },
    },
    "& .MuiStepConnector-line": {
        borderTopWidth: 4,
        borderColor: "#000",
        marginTop: "6px",
        [theme.breakpoints.down("sm")]: {
            borderTopWidth: 4,
            borderColor: "#000 !important",
        },
    },
}));

// Custom Step Icon
const CustomStepIcon = ({ active, completed, icon }) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    return (
        <div
            style={{
                width: isMobile ? 28 : 40,
                height: isMobile ? 28 : 40,
                borderRadius: "50%",
                backgroundColor: completed ? "green" : "black",
                color: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: isMobile ? 12 : 16,
                fontWeight: "bold",
            }}
        >
            {completed ? <CheckIcon fontSize={isMobile ? "small" : "medium"} /> : icon}
        </div>
    );
};

const OrderDetails = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm")); // screens <600px
    const isDesktop = useMediaQuery(theme.breakpoints.up("sm"));
    const [isPopupVisible, setIsPopupVisible] = useState(false); // Popup hidden initially
    const { orderDetails, isLoading, isRefresh } = useSelector(state => state.orders)
    const orderData = orderDetails?.data
    console.log('orderdata================', orderData);

    const { id } = useParams()
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const [selectedProduct, setSelectedProduct] = useState(null)

    // Show every amount in the currency of the delivery country chosen while ordering
    // (converted from INR with the live exchange rates, same as the Orders list).
    const { exchangeRates } = useCurrency();
    const currencyCountry = orderData ? getOrderCurrencyCountry(orderData) : undefined;
    const fmt = (amount) => {
        const n = Number(amount) || 0;
        let out = '';
        try {
            out = formatOrderAmount(n, currencyCountry, exchangeRates);
        } catch (err) {
            console.error('formatOrderAmount failed:', err);
        }
        // formatOrderAmount returns '--' while rates are missing; fall back to INR so an amount is never blank
        return out && out !== '--' ? out : `₹ ${n.toLocaleString('en-IN')}`;
    };
    console.log('currency debug:', { currencyCountry, exchangeRates, shipping: orderData?.shippingAddress, billing: orderData?.billingAddress });

    const totalPriceAfterDiscount = orderData?.total + orderData?.discount;

    const handleSignupClick = (product) => {
        setSelectedProduct(product)
        setIsPopupVisible(true);
    };

    useEffect(() => {
        dispatch(getOrderDetailsThunk(id))
    }, [isRefresh, id, dispatch])


    if (isLoading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 20 }}>
                <CircularProgress />
            </div>
        )
    }


    const handleRazorpayPayment = async (pendingamount) => {
        try {

            const paymentResponse = await api.paymentStepOne({
                grandTotal: pendingamount,
                currency: 'INR',
            });
            const { order } = paymentResponse.data.data;
            if (orderData?.isMutlipleOrder === false) {
                const options = {
                    key: "rzp_live_0sPo86UGWBLY0z",
                    amount: order.amount,
                    currency: 'INR',
                    order_id: order.id,
                    handler: async function (response) {
                        const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = response;

                        const apiResSinlge = await api.payRemainingprice({
                            razorpay_payment_id,
                            razorpay_order_id,
                            razorpay_signature,
                            id
                        });

                        if (apiResSinlge?.data?.success) {
                            const orderId = orderData?.hdfc_order_id || orderData?._id;
                            navigate(`/thankyouPopup?order_id=${orderId}`);
                        } else {
                            const reason = apiResSinlge?.data?.message || 'Unknown error';
                            navigate(`/paymentFailed?reason=${encodeURIComponent(reason)}`);
                        }
                        dispatch(setOrderRefresh())
                    },
                };

                // Open Razorpay payment gateway
                const razorpay = new window.Razorpay(options);

                razorpay.on("payment.failed", () => {
                    navigate(`/paymentFailed`);
                });

                razorpay.open();
            } else if (orderData?.isMutlipleOrder === true) {
                const options = {
                    key: "rzp_live_0sPo86UGWBLY0z",
                    amount: order.amount,
                    currency: 'INR',
                    order_id: order.id,
                    handler: async function (response) {
                        const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = response;

                        const apiResMultiple = await api.payRemainingpriceForMultiplleProduct({
                            razorpay_payment_id,
                            razorpay_order_id,
                            razorpay_signature,
                            id
                        });

                        if (apiResMultiple?.data?.success) {
                            const orderId = orderData?.hdfc_order_id || orderData?._id;
                            navigate(`/thankyouPopup?order_id=${orderId}`);
                        } else {
                            const reason = apiResMultiple?.data?.message || 'Unknown error';
                            navigate(`/paymentFailed?reason=${encodeURIComponent(reason)}`);
                        }
                        dispatch(setOrderRefresh());
                    },
                };

                // Open Razorpay payment gateway
                const razorpay = new window.Razorpay(options);

                razorpay.on("payment.failed", () => {
                    navigate(`/paymentFailed`);
                });

                razorpay.open();
            }
        } catch (error) {
            console.error("Payment error:", error);
            navigate(`/paymentFailed`);
        }
    };

    const payPendingAmountHDFC = async (pendingamount) => {
        try {

            const paymentResponse = await api.payPendingAmountHdfc({
                amount: pendingamount,
                originalOrderId: orderData?.hdfc_order_id,
            });
            const { paymentUrl, order } = paymentResponse.data;
            console.log('paymentResponse.data.data', paymentResponse.data);

            // Redirect to HDFC payment gateway
            if (paymentUrl) {
                window.location.href = paymentUrl;
            } else {
                Toastify.error("Payment URL not found.");
            }
            const options = {
                amount: order.sdk_payload.payload.amount,
                currency: 'INR',
                order_id: order.order_id
            };
        } catch (error) {
            console.error("Payment error:", error);
            Toastify.error("Payment failed, please try again.");
        }
    };

    const totalAdvancePayment = orderData?.products?.reduce((sum, item) => sum + (item.adPaymentAmount || 0), 0)
    const totalPendingAmount = orderData?.products?.reduce((sum, item) => sum + (item.pendingAmount || 0), 0)

    // ----- bank transfer helpers -----
    const bankTransfer = orderData?.bankTransfer;
    const isBankTransfer = orderData?.payment?.method === 'BANK_TRANSFER';
    const btStatus = bankTransfer?.verificationStatus;
    // advance not verified yet -> nothing is paid, so don't offer "pay pending"
    const awaitingBankVerification = isBankTransfer && btStatus !== 'VERIFIED';
    const hasPendingReceipt = (orderData?.remainingPayments || []).some(
        (r) => r.status === 'PENDING_VERIFICATION'
    );
    const paymentMethodLabel =
        orderData?.payment?.method === 'HDFC' ? 'HDFC'
            : isBankTransfer ? 'Bank Transfer'
                : orderData?.payment?.method === 'INTERNATIONAL_WIRE' ? 'International Wire'
                    : 'razorpay';

    const goBankTransferRemaining = (amount) => {
        navigate('/bankTransfer', { state: { mode: 'remaining', orderId: id, amount } });
    };
    const goBankTransferResubmit = () => {
        navigate('/bankTransfer', {
            state: { mode: 'resubmit', orderId: id, amount: bankTransfer?.amountExpected || orderData?.grandTotal },
        });
    };



    return (
        <>
            <Myprofile >

                <div className={styles.ordetailsContainer}>
                    <div className={styles.ordetailsheader}>
                        <div className={styles.ordetails_status}>
                            <h2>Order Details</h2>
                            <div className={styles.status}>
                                &nbsp;{formatedate(orderData?.updatedAt)}&nbsp; &nbsp;
                                {orderData?.products?.length} {orderData?.products?.length === 1 ? 'Product' : 'Products'}
                            </div>
                        </div>
                        <button className={styles.editButton} onClick={() => navigate(-1)} >
                            Back to List
                        </button>
                    </div>


                    <div className={styles.profilebodyContent}>
                        {orderData?.products?.map((product, productIndex) => {
                            // De-duplicated tracking steps (each status shown once)
                            const arr = getUniqueStatuses(product?.status);
                            const lastValue = arr?.at(-1);
                            return (
                                <React.Fragment key={product?._id || productIndex}>
                                    <div className={styles.container} style={{ cursor: "pointer" }} onClick={() => navigate(`/prodDescription/${product.productId?._id}`)}>
                                        <div style={{
                                            display: 'flex', gap: '20px', alignItems: 'center',
                                        }}>
                                            <img
                                                src={product?.productId?.featurerdImage}
                                                className={styles.productImage}
                                                alt='featuredImage'
                                            />
                                            <div style={{
                                                display: 'flex', gap: '10px',
                                                alignItems: 'flex-start',
                                                flexDirection: 'column'
                                            }}>
                                                <div className={styles.orderTypeStyle}>{product?.orderType}
                                                </div>
                                                <Box>
                                                    <p className={styles.productNameText}>
                                                        {product?.productId?.productName}
                                                    </p>
                                                    <Box sx={{ display: 'flex', gap: '8px', marginTop: '5px' }}>
                                                        <p className={styles.sellingPriceText}>
                                                            {fmt(product?.sellingPrice)}
                                                        </p>
                                                        {product?.discount === 0 ? (
                                                            null
                                                        ) : (
                                                            <p
                                                                style={{
                                                                    textDecoration: 'line-through', color: 'gray',
                                                                    fontSize: '14px',
                                                                    fontFamily: 'karla'
                                                                }}
                                                            >
                                                                {fmt(product?.totalPrice)}
                                                            </p>
                                                        )}
                                                    </Box>
                                                </Box>
                                            </div>
                                        </div>

                                        <div style={{
                                            display: 'flex', gap: '10px',
                                            alignItems: 'flex-start',
                                            justifyContent: 'space-around',
                                            flexDirection: 'column'
                                        }}>
                                            <p className={styles.orderStatusText}>
                                                {getStatusLabel(lastValue?.name)} on {formatedate(lastValue?.date)}
                                            </p>
                                            {lastValue?.name === 'DELIVERED' && (
                                                <button style={{
                                                    color: '#FE671F',
                                                    fontSize: '16px',
                                                    textDecoration: "underline",
                                                    fontFamily: 'karla'
                                                }} onClick={(e) => { e.stopPropagation(); handleSignupClick(product); }}>
                                                    Write a review
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className={styles.ordetailsbody}>
                                        <div className={styles.progress_container}>
                                            <Stepper
                                                alternativeLabel={isDesktop}
                                                orientation={isMobile ? "vertical" : "horizontal"}
                                                activeStep={arr.length - 1}
                                                connector={<CustomConnector />}
                                                sx={{ width: "100%" }}
                                            >
                                                {arr.map((step, stepIndex) => (
                                                    <Step key={step._id || `${step.name}-${stepIndex}`} completed>
                                                        <StepLabel
                                                            StepIconComponent={CustomStepIcon}
                                                            sx={{ padding: '0px !important' }}
                                                        >
                                                            <div style={{ textAlign: isMobile ? "left" : "center" }}>
                                                                <p style={{
                                                                    margin: 0,
                                                                    fontWeight: 400,
                                                                    fontFamily: 'Karla',
                                                                    fontSize: isMobile ? 12 : 14,
                                                                    color: '#000000'
                                                                }}>
                                                                    {getStatusLabel(step.name)}
                                                                </p>
                                                                <small style={{
                                                                    fontWeight: 400,
                                                                    fontFamily: 'Karla',
                                                                    fontSize: isMobile ? 9 : 10,
                                                                    color: '#999999'
                                                                }}>
                                                                    {formatedateTime(step?.date)}
                                                                </small>
                                                            </div>
                                                        </StepLabel>
                                                    </Step>
                                                ))}
                                            </Stepper>
                                        </div>

                                    </div>
                                </React.Fragment>
                            );
                        })
                        }
                    </div>
                    <div className={styles.ordetailsaddress}>
                        {/*  Billing and Shipping Addresses  */}
                        <div className={styles.address_container}>
                            <div style={{ display: 'flex', flexDirection: "column", gap: '20px' }}>
                                <div className={styles.display}>
                                    <div className={styles.address_box}>
                                        <div className={styles.h3}>Billing Address</div>
                                        <div className={styles.address_deets}>
                                            <p><strong>{orderData?.billingAddress?.firstName} {orderData?.billingAddress?.lastName ? orderData?.billingAddress?.lastName : ""}</strong></p>
                                            <p>{orderData?.billingAddress?.unit && `${orderData?.billingAddress?.unit},`} {orderData?.billingAddress?.streetAddress && `${orderData?.billingAddress?.streetAddress},`} {orderData?.billingAddress?.city && `${orderData?.billingAddress?.city},`} {orderData?.billingAddress?.state}-{orderData?.billingAddress?.pincode}</p> <br />
                                            <p><strong>Phone: </strong>{orderData?.billingAddress?.phone}</p>
                                        </div>
                                    </div>
                                    <div className={styles.address_box}>
                                        <div className={styles.h3}>Shipping Address</div>
                                        <div className={styles.address_deets}>
                                            <p><strong>{orderData?.shippingAddress?.firstName} {orderData?.shippingAddress?.lastName ? orderData?.shippingAddress?.lastName : ""}</strong></p>
                                            <p>{orderData?.shippingAddress?.unit && `${orderData?.shippingAddress?.unit},`} {orderData?.shippingAddress?.streetAddress && `${orderData?.shippingAddress?.streetAddress},`} {orderData?.shippingAddress?.city && `${orderData?.shippingAddress?.city},`} {orderData?.shippingAddress?.state}-{orderData?.shippingAddress?.pincode}</p> <br />
                                            <p><strong>Phone: </strong>{orderData?.shippingAddress?.phone}</p>
                                        </div>
                                    </div>
                                </div>
                                {orderData?.isMutlipleOrder === false ? (
                                    <>
                                        {orderData?.weigthStatus &&
                                            <div className={styles.rejection}>
                                                <h3 style={{ padding: "0px 20px" }}>Notes</h3>
                                                <hr style={{ background: '#E6E6E6' }} />
                                                <div className={styles.order_deets}>
                                                    <p>Weight status<strong>{orderData?.weigthStatus}</strong> </p>
                                                    <p>Weight in grams<strong>{orderData?.extraWeight}g</strong> </p>
                                                    <p>Notes<strong style={{ width: '70%', textAlign: 'right' }}>{orderData?.customerNote}</strong> </p>
                                                </div>
                                            </div>
                                        }
                                    </>
                                ) : (
                                    <>
                                        {orderData?.products.map((item, itemIndex) => (
                                            <React.Fragment key={item?._id || itemIndex}>
                                                {item?.weigthStatus && (
                                                    <div className={styles.rejection}>
                                                        <h3 style={{ padding: "0px 20px", letterSpacing: '-0.5px' }}>Product Name : {item?.productName}</h3>
                                                        <hr style={{ background: '#E6E6E6' }} />
                                                        <div className={styles.order_deets}>
                                                            <p>Weight status<strong>{item?.weigthStatus}</strong> </p>
                                                            <p>Weight in grams<strong>{item?.extraWeight}g</strong> </p>
                                                            <p>Pending amount<strong>{fmt(item?.pendingAmount)}</strong> </p>
                                                            <p>Notes<strong style={{ width: '70%', textAlign: 'right' }}>{item?.customerNote}</strong> </p>
                                                        </div>
                                                    </div>
                                                )}
                                            </React.Fragment>
                                        ))
                                        }
                                    </>
                                )}
                            </div>
                        </div>
                        <div className={styles.order_summary}>
                            <div className={styles.order_head}>
                                <div>Order ID: <br /><strong>#{orderData?._id}</strong> </div>
                                <div>Payment Method:<br /><strong>{paymentMethodLabel}</strong></div>
                            </div>
                            {isBankTransfer && (
                                <div className={styles.order_deets}>
                                    <p>
                                        Bank transfer status
                                        <strong>
                                            {btStatus === 'VERIFIED' ? 'Verified'
                                                : btStatus === 'REJECTED' ? 'Rejected'
                                                    : 'Pending verification'}
                                        </strong>
                                    </p>
                                    {btStatus === 'REJECTED' && bankTransfer?.rejectionReason && (
                                        <p>Reason<strong style={{ width: '70%', textAlign: 'right' }}>{bankTransfer.rejectionReason}</strong></p>
                                    )}
                                    {btStatus === 'REJECTED' && (
                                        <strong
                                            style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }}
                                            onClick={goBankTransferResubmit}
                                        >
                                            Resubmit receipt
                                        </strong>
                                    )}
                                </div>
                            )}
                            <div className={styles.order_deets}>
                                <p>Total:<span className={styles.total_price}>{fmt(totalPriceAfterDiscount)}</span> </p>
                                {orderData?.discount === 0 ? (
                                    null
                                ) : (
                                    <p>Discount:<strong>{fmt(orderData?.discount)}</strong> </p>
                                )}

                                {orderData?.isMutlipleOrder === false && orderData?.advancePaid !== 0 ? (
                                    <p>Advance paid<strong>{fmt(orderData?.advancePaid)}</strong> </p>
                                ) : orderData?.isMutlipleOrder === true && totalAdvancePayment !== 0 ? (
                                    <p>
                                        Advance paid: <strong>
                                            {fmt(totalAdvancePayment)}
                                        </strong>
                                    </p>
                                ) : null}
                                <p>Shipping:<strong>Free</strong> </p>
                                <hr style={{ backgroundColor: '#E6E6E6 !important' }} />
                                <p><strong>Grand Total:</strong> <span className={styles.total_price}>{fmt(orderData?.grandTotal)}</span></p>
                            </div>
                            {orderData?.isMutlipleOrder === false && orderData?.pendingAmount !== 0 && !awaitingBankVerification ? (
                                <div className={styles.order_head} style={{ border: "1px solid #E6E6E6" }}>
                                    <div>Pending amount <br /><strong>{fmt(orderData?.pendingAmount)}</strong> </div>
                                    <div className={styles.paybox}>
                                        <strong style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }} onClick={() => payPendingAmountHDFC(orderData?.pendingAmount)}>Pay with HDFC
                                        </strong>

                                        <strong style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }} onClick={() => handleRazorpayPayment(orderData?.pendingAmount)}>Pay with Razorpay
                                        </strong>

                                        {hasPendingReceipt ? (
                                            <span style={{ fontSize: 13, color: '#6b6b6b' }}>Receipt submitted – awaiting verification</span>
                                        ) : (
                                            <strong
                                                style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }}
                                                onClick={() => goBankTransferRemaining(orderData?.pendingAmount)}
                                            >
                                                Pay via Bank Transfer
                                            </strong>
                                        )}
                                    </div>
                                </div>
                            ) : orderData?.isMutlipleOrder === true && totalPendingAmount !== 0 && !awaitingBankVerification ? (
                                <div className={styles.order_head} style={{ border: "1px solid #E6E6E6" }}>
                                    <div>Pending amount <br /><strong>{fmt(totalPendingAmount)}</strong> </div>
                                    <div className={styles.paybox}>
                                        <div
                                            style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }}
                                            onClick={() => payPendingAmountHDFC(totalPendingAmount)}>Pay with HDFC
                                        </div>

                                        <div
                                            style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }}
                                            onClick={() => handleRazorpayPayment(totalPendingAmount)}>Pay With Razorpay
                                        </div>

                                        {hasPendingReceipt ? (
                                            <span style={{ fontSize: 13, color: '#6b6b6b' }}>Receipt submitted – awaiting verification</span>
                                        ) : (
                                            <div
                                                style={{ color: "#34A853", textDecoration: "underline", fontSize: "14px", cursor: 'pointer' }}
                                                onClick={() => goBankTransferRemaining(totalPendingAmount)}
                                            >
                                                Pay via Bank Transfer
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>
            </Myprofile>

            {isPopupVisible && (
                <ReviewPopup onClose={() => setIsPopupVisible(false)} selectedProduct={selectedProduct} id={id} />
            )}

        </>
    );
};

export default OrderDetails;