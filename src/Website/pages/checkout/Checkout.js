import React, { useEffect, useState, useMemo, useRef } from "react";
import styles from "./checkout.module.css";
import { Edit } from "../../../Svg";
import { useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as yup from "yup";
import axios from "axios";
import { Country, State, City } from "country-state-city";
import { isValidPhoneNumber } from "libphonenumber-js";
import Toastify from "../../../helper/Toastify";
import api from "../../../helper/Api";
import { getGoldRate } from "../../../redux/homeSlice";
import { getTermsAndCondition } from "../../../redux/productsSlice";
import CustomSeparator from "../../components/maincomps/breadcrumbs/Breadcrumbs";
import breadcrumbStyle from "../../components/maincomps/breadcrumbs/breadcrumbs.module.css";
import DeleteModal from "../../../Dashboard/components/deleteAddress/DeleteAddress";
import { Delete, AccountBalance, Public } from "@mui/icons-material";
import { deleteBillingAddress } from "../../../redux/userSlice";
import useCheckoutPayment from "../../../helper/useCheckoutPayment";
import {
    cleanDl,
    getDlRule,
    readTextFromImage,
    detectForeignDoc,
    getDlMatchState,
} from "../../../helper/governmentId";
import { readTextAllAngles, matchIdNumber } from "../../../helper/idMatch";
import { RAZORPAY_MAX_AMOUNT } from "../../../helper/paymentFlow";
import { useCurrency } from "../../context/CurrencyContext";

// Same 29 supported countries as the app.
const SUPPORTED_COUNTRY_CODES = [
    "IN", "US", "AU", "BH", "BE", "CA", "CN", "DK", "FI", "FR",
    "DE", "HK", "IT", "JP", "KR", "KW", "LI", "MO", "MY", "NL",
    "RU", "SG", "ZA", "ES", "CH", "TW", "TH", "AE", "GB",
];

// Country-to-currency mapping.
const COUNTRY_CURRENCY_MAP = {
    IN: { name: "India", currency: "INR", flag: "🇮🇳" },
    US: { name: "United States", currency: "USD", flag: "🇺🇸" },
    AU: { name: "Australia", currency: "AUD", flag: "🇦🇺" },
    BH: { name: "Bahrain", currency: "BHD", flag: "🇧🇭" },
    BE: { name: "Belgium", currency: "EUR", flag: "🇧🇪" },
    CA: { name: "Canada", currency: "CAD", flag: "🇨🇦" },
    CN: { name: "China", currency: "CNY", flag: "🇨🇳" },
    DK: { name: "Denmark", currency: "DKK", flag: "🇩🇰" },
    FI: { name: "Finland", currency: "EUR", flag: "🇫🇮" },
    FR: { name: "France", currency: "EUR", flag: "🇫🇷" },
    DE: { name: "Germany", currency: "EUR", flag: "🇩🇪" },
    HK: { name: "Hong Kong", currency: "HKD", flag: "🇭🇰" },
    IT: { name: "Italy", currency: "EUR", flag: "🇮🇹" },
    JP: { name: "Japan", currency: "JPY", flag: "🇯🇵" },
    KR: { name: "South Korea", currency: "KRW", flag: "🇰🇷" },
    KW: { name: "Kuwait", currency: "KWD", flag: "🇰🇼" },
    LI: { name: "Liechtenstein", currency: "CHF", flag: "🇱🇮" },
    MO: { name: "Macau", currency: "MOP", flag: "🇲🇴" },
    MY: { name: "Malaysia", currency: "MYR", flag: "🇲🇾" },
    NL: { name: "Netherlands", currency: "EUR", flag: "🇳🇱" },
    RU: { name: "Russia", currency: "RUB", flag: "🇷🇺" },
    SG: { name: "Singapore", currency: "SGD", flag: "🇸🇬" },
    ZA: { name: "South Africa", currency: "ZAR", flag: "🇿🇦" },
    ES: { name: "Spain", currency: "EUR", flag: "🇪🇸" },
    CH: { name: "Switzerland", currency: "CHF", flag: "🇨🇭" },
    TW: { name: "Taiwan", currency: "TWD", flag: "🇹🇼" },
    TH: { name: "Thailand", currency: "THB", flag: "🇹🇭" },
    AE: { name: "United Arab Emirates", currency: "AED", flag: "🇦🇪" },
    GB: { name: "United Kingdom", currency: "GBP", flag: "🇬🇧" },
};

const RAZORPAY_LIMIT = RAZORPAY_MAX_AMOUNT;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

// Resolve country name or ISO code.
const getCountryIsoCode = (countryValue) => {
    const normalizedCountry = String(countryValue || "").trim().toLowerCase();

    if (!normalizedCountry) return undefined;

    const country = Country.getAllCountries().find(
        (item) =>
            item.isoCode.toLowerCase() === normalizedCountry ||
            item.name.toLowerCase() === normalizedCountry
    );

    return country?.isoCode;
};

// Validate phone number according to selected country.
const validateCountryPhone = (phone, countryValue) => {
    const phoneValue = String(phone || "").trim();

    if (!phoneValue) return false;

    const countryIsoCode = getCountryIsoCode(countryValue);

    if (!countryIsoCode) return false;

    try {
        return isValidPhoneNumber(phoneValue, countryIsoCode);
    } catch (error) {
        return false;
    }
};

// Postal code format and example for each supported country.
const POSTAL_CODE_RULES = {
    IN: [/^[1-9]\d{5}$/, "560025"],
    US: [/^\d{5}(-\d{4})?$/, "30301"],
    AU: [/^\d{4}$/, "2000"],
    BH: [/^\d{3,4}$/, "317"],
    BE: [/^\d{4}$/, "1000"],
    CA: [/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i, "K1A 0B1"],
    CN: [/^\d{6}$/, "100000"],
    DK: [/^\d{4}$/, "2100"],
    FI: [/^\d{5}$/, "00100"],
    FR: [/^\d{5}$/, "75001"],
    DE: [/^\d{5}$/, "10115"],
    IT: [/^\d{5}$/, "00118"],
    JP: [/^\d{3}-?\d{4}$/, "100-0001"],
    KR: [/^\d{5}$/, "04524"],
    KW: [/^\d{5}$/, "13001"],
    LI: [/^\d{4}$/, "9490"],
    MY: [/^\d{5}$/, "50000"],
    NL: [/^\d{4} ?[A-Z]{2}$/i, "1012 AB"],
    RU: [/^\d{6}$/, "101000"],
    SG: [/^\d{6}$/, "238823"],
    ZA: [/^\d{4}$/, "8001"],
    ES: [/^\d{5}$/, "28001"],
    CH: [/^\d{4}$/, "8001"],
    TW: [/^\d{3}(\d{2,3})?$/, "100"],
    TH: [/^\d{5}$/, "10200"],
    GB: [/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, "SW1A 1AA"],
};

// These countries do not use postal codes.
const NO_POSTAL_CODE = ["AE", "HK", "MO"];

// ---------------------------------------------------------------------------
// DELIVERY ADDRESS HELPERS
// ---------------------------------------------------------------------------

const emptyAddress = {
    firstName: "",
    lastName: "",
    country: "",
    streetAddress: "",
    unit: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    landmark: "",
};

// Get the first non-empty value from possible backend field names.
const getAddressName = (...values) => {
    const value = values.find(
        (item) => item !== undefined &&
            item !== null &&
            String(item).trim() !== ""
    );

    return String(value ?? "").trim();
};

// Normalize address fields before saving, selecting, editing or validating.
const normalizeAddress = (address = {}) => ({
    ...emptyAddress,
    ...address,

    firstName: getAddressName(
        address?.firstName,
        address?.first_name,
        address?.firstname
    ),

    lastName: getAddressName(
        address?.lastName,
        address?.last_name,
        address?.lastname
    ),

    country: String(address?.country ?? "").trim(),

    streetAddress: String(address?.streetAddress ?? "").trim(),

    unit: String(address?.unit ?? "").trim(),

    city: String(address?.city ?? "").trim(),

    state: String(address?.state ?? "").trim(),

    pincode: String(
        address?.pincode ??
        address?.pinCode ??
        ""
    ).trim(),

    phone: String(address?.phone ?? "").trim(),

    email: String(address?.email ?? "").trim(),

    landmark: String(address?.landmark ?? "").trim(),
});

const normalizeSignaturePart = (value) =>
    String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/[.,#]/g, "")
        .replace(/\s+/g, " ");

const addressSignature = (a) =>
    [
        normalizeSignaturePart(a?.streetAddress),
        normalizeSignaturePart(a?.unit),
        normalizeSignaturePart(a?.city),
        normalizeSignaturePart(a?.state),
        normalizeSignaturePart(a?.country),
        String(a?.pincode ?? a?.pinCode ?? "")
            .trim()
            .toUpperCase()
            .replace(/\s+/g, ""),
    ].join("|");

const isSameAddress = (a, b) => {
    if (!a || !b) return false;
    if (a._id && b._id) return a._id === b._id;
    return addressSignature(a) === addressSignature(b);
};

const Checkout = () => {
    const dispatch = useDispatch();
    const location = useLocation();

    const {
        selectedCountry,
        setSelectedCountry,
        formatPrice,
    } = useCurrency();

    const { user } = useSelector((state) => state.user);
    const { goldRateData } = useSelector((state) => state.appearances);
    const { termsAndConditionData } = useSelector((state) => state.products);

    const token = localStorage.getItem("token");

    const [hoveredCategory, setHoveredCategory] = useState(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [datas, setData] = useState([]);

    // Delivery address form.
    const [showForm, setShowForm] = useState(false);
    const [addressForm, setAddressForm] = useState({
        ...emptyAddress,
        country: "India",
    });
    const [addressErrors, setAddressErrors] = useState({});
    const [saveInfo, setSaveInfo] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const autoSelectedRef = useRef(false);

    // Government ID upload.
    const [idUploading, setIdUploading] = useState(false);
    const [idError, setIdError] = useState("");
    const [dlOcrText, setDlOcrText] = useState(undefined);
    const [dlPreviewUrl, setDlPreviewUrl] = useState("");

    // PAN upload.
    const [panUploading, setPanUploading] = useState(false);
    const [panError, setPanError] = useState("");
    const [panOcrText, setPanOcrText] = useState(undefined);

    const isIndiaRef = useRef(true);
    const dlRuleRef = useRef(getDlRule(""));

    const item = location?.state;
    const selectedValue = item?.selectedValue;
    const advancePayment = item?.advancePayment;
    const quantity = item?.quantity || 1;
    const product = item?.product || [];
    const orderType = item?.orderType;
    const grandTotalFromCart = item?.grandTotal || 0;
    const priceFromCart = item?.price || 0;

    useEffect(() => {
        dispatch(getGoldRate());
    }, [dispatch]);

    const prod = product?.map((i) => ({
        productId: i?.product?._id,
        productName: i?.product?.productName,
        quantity: i?.quantity,
        totalPrice: i?.totalPrice,
        sellingPrice: i?.sellingPrice,
        discount: i?.totalPrice - i?.sellingPrice,
        orderType: i.product?.gold?.orderType,
        totalWeight: i?.product?.pricing?.totalWeight?.value,
        stoneCharges: i?.product?.pricing?.stoneCharges?.value,
        makingCharges: i?.product?.pricing?.makingCharges?.value,
        gst: i?.product?.pricing?.gst?.value,
        polkiCarat: i?.product?.pricing?.polkiCarat?.value,
        polkiPerCarat: i?.product?.pricing?.polkiPerCarat?.value,
        polkiCost: i?.product?.pricing?.polkiCost?.value,
        diamondCarat: i?.product?.pricing?.diamondCarat?.value,
        diamondPerCarat: i?.product?.pricing?.diamondPerCarat?.value,
        diamondCost: i?.product?.pricing?.diamondCost?.value,
        goldRate: i?.product?.pricing?.goldRate?.value,
        goldWeight: i?.product?.pricing?.goldWeight?.value,
        goldType: i?.product?.gold?.type,
        adPaymentAmount: i?.adPaymentAmount || 0,
        selectedPaymentType: i?.selectedPaymentType || "",
        extraWeight: 0,
        pendingAmount: i?.adPaymentAmount || 0,
    }));

    const appliedCouponPrice =
        selectedValue === "Ad Paid"
            ? advancePayment
            : item?.state?.sellingPrice;

    const amountPayableNow =
        grandTotalFromCart !== 0
            ? grandTotalFromCart
            : appliedCouponPrice;

    const cartFullPrice = (product || []).reduce(
        (sum, i) => sum + Number(i?.sellingPrice || 0),
        0
    );

    const actualCompletePrice =
        Number(
            item?.state?.sellingPrice ??
            Math.max(cartFullPrice, Number(amountPayableNow) || 0)
        ) || 0;

    // -----------------------------------------------------------------------
    // ADDRESS VALIDATION
    // -----------------------------------------------------------------------

    const addressFieldsSchema = yup.object().shape({
        firstName: yup
            .string()
            .transform((value) => String(value ?? "").trim())
            .required("First name is required"),

        lastName: yup
            .string()
            .transform((value) => String(value ?? "").trim())
            .required("Last name is required"),

        country: yup
            .string()
            .transform((value) => String(value ?? "").trim())
            .required("Country is required"),

        streetAddress: yup
            .string()
            .transform((value) => String(value ?? "").trim())
            .required("Address Line 1 is required"),

        unit: yup.string(),

        email: yup
            .string()
            .trim()
            .email("Invalid email format")
            .required("Email is required"),

        city: yup
            .string()
            .trim()
            .required("City is required"),

        state: yup
            .string()
            .trim()
            .required("State is required"),

        pincode: yup
            .string()
            .transform((value) => String(value ?? "").trim())
            .test("valid-postal-code", function (value) {
                const code = getCountryIsoCode(this.parent?.country);

                if (NO_POSTAL_CODE.includes(code)) return true;

                if (!value) {
                    return this.createError({
                        message: "Postal code is required",
                    });
                }

                const rule = POSTAL_CODE_RULES[code];

                if (!rule || rule[0].test(value)) return true;

                return this.createError({
                    message: `Invalid postal code. Example: ${rule[1]}`,
                });
            }),

        phone: yup
            .string()
            .trim()
            .required("Phone number is required")
            .test(
                "valid-country-phone",
                "Invalid phone number for the selected country",
                function (value) {
                    if (!value) return false;

                    return validateCountryPhone(
                        value,
                        this.parent?.country
                    );
                }
            ),
    });

    const schema = yup.object().shape({
        panImage: yup
            .string()
            .test(
                "panImage",
                "PAN Image is required",
                (v) => !isIndiaRef.current || !!v
            ),

        panNumber: yup
            .string()
            .test(
                "panNumber",
                "Invalid PAN number",
                (v) => !isIndiaRef.current || PAN_REGEX.test(v || "")
            ),

        dlImage: yup
            .string()
            .test(
                "dlImage",
                "Government ID proof is required",
                (v) => isIndiaRef.current || !!v
            ),

        dlNumber: yup
            .string()
            .test(
                "dlNumber",
                "Invalid government ID number",
                (v) =>
                    isIndiaRef.current ||
                    dlRuleRef.current.regex.test(cleanDl(v))
            ),

        billingAddress: addressFieldsSchema,
        shippingAddress: addressFieldsSchema,
    });

    const {
        errors,
        values,
        touched,
        handleChange,
        setFieldValue,
        setValues,
        handleSubmit,
    } = useFormik({
        initialValues: {
            products: prod,
            orderType: orderType
                ? orderType
                : item?.state?.product?.gold?.orderType,

            panImage: "",
            panNumber: "",
            gstIN: "",
            companyName: "",

            dlImage: "",
            dlNumber: "",
            dlFileName: "",
            dlFileType: "",

            billingAddress: {
                ...emptyAddress,
                pincode: "",
            },

            saveBillingAddress: false,

            shippingAddress: {
                ...emptyAddress,
                pincode: "",
            },

            payment: {
                status: selectedValue ? selectedValue : "Fully Paid",
                method: "",
            },

            discount: item?.state?.mrpdiscount,
            total: item?.state?.totalPrice,
            shippingRate: 0,
            grandTotal: item?.state?.sellingPrice,

            paidAmount:
                grandTotalFromCart !== 0
                    ? grandTotalFromCart
                    : appliedCouponPrice,

            extraWeight: 0,

            advancePaid:
                selectedValue === "Ad Paid" ? advancePayment : 0,

            pendingAmount:
                selectedValue === "Ad Paid" ? advancePayment : 0,

            goldRate18k: goldRateData?.k18,
            goldRate22k: goldRateData?.k22,
            termsAndCondition: "",
        },

        validationSchema: schema,

        onSubmit: async (formValues) => {
            console.log("Form submitted", formValues);
            proceedTOPay(formValues);
        },
    });

    // -----------------------------------------------------------------------
    // AUTOMATIC CURRENCY UPDATE
    // -----------------------------------------------------------------------

    useEffect(() => {
        const countryValue = values.billingAddress?.country;
        if (!countryValue) return;

        const countryCode = getCountryIsoCode(countryValue);
        const countryCurrency = COUNTRY_CURRENCY_MAP[countryCode];
        if (!countryCurrency) return;

        const code = countryCode.toLowerCase(); // "SG" -> "sg"

        if (
            selectedCountry?.code !== code ||
            selectedCountry?.currency !== countryCurrency.currency
        ) {
            setSelectedCountry({ ...countryCurrency, code });
            localStorage.setItem(
                "selectedCountry",
                JSON.stringify({ ...countryCurrency, code })
            );
        }
    }, [
        values.billingAddress?.country,
        selectedCountry?.code,
        selectedCountry?.currency,
        setSelectedCountry,
    ]);

    const countries = useMemo(() => {
        const supported = new Set(SUPPORTED_COUNTRY_CODES);

        return Country.getAllCountries()
            .filter((country) => supported.has(country.isoCode))
            .map((country) => ({
                label: country.name,
                value: country.isoCode,
                fullName: country.name,
            }));
    }, []);

    // Shipping address follows the selected billing/delivery address.
    useEffect(() => {
        setFieldValue(
            "shippingAddress",
            normalizeAddress(values.billingAddress)
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [values.billingAddress]);

    const formStates = useMemo(() => {
        if (!addressForm.country) return [];

        const countryObj = Country.getAllCountries().find(
            (c) => c.name === addressForm.country
        );

        return State.getStatesOfCountry(countryObj?.isoCode).map(
            (state) => ({
                label: state.name,
                value: state.isoCode,
            })
        );
    }, [addressForm.country]);

    const formCities = useMemo(() => {
        if (!addressForm.state || !addressForm.country) return [];

        const countryObj = Country.getAllCountries().find(
            (c) => c.name === addressForm.country
        );

        const stateObj = State.getStatesOfCountry(
            countryObj?.isoCode
        ).find((s) => s.name === addressForm.state);

        return City.getCitiesOfState(
            countryObj?.isoCode,
            stateObj?.isoCode
        ).map((city) => ({
            label: city.name,
            value: city.name,
        }));
    }, [addressForm.country, addressForm.state]);

    // Payment logic remains unchanged.
    const { startPayment, processing, verifying } =
        useCheckoutPayment({
            values,
            token,
            amountPayableNow,
            actualCompletePrice,
        });

    const proceedTOPay = async () => {
        await startPayment();
    };

    const razorpayAllowed =
        Number(amountPayableNow) <= RAZORPAY_LIMIT;

    const destinationCountry = String(
        values.billingAddress?.country ||
        values.shippingAddress?.country ||
        ""
    )
        .trim()
        .toLowerCase();

    const isIndiaCheckout =
        destinationCountry === "" ||
        destinationCountry === "india" ||
        destinationCountry === "in";

    isIndiaRef.current = isIndiaCheckout;

    const dlRule = getDlRule(values.billingAddress?.country);
    dlRuleRef.current = dlRule;

    const dlNumberClean = cleanDl(values.dlNumber);
    const dlEntryValid = dlRule.regex.test(dlNumberClean);

    const dlMatchState =
        dlOcrText === undefined
            ? "match"
            : matchIdNumber(dlOcrText, dlNumberClean);

    const dlMatchesImage = dlMatchState === "match";
    const dlUnreadable = !!values.dlImage && dlOcrText === "";

    const dlHasReadableImage =
        !!values.dlImage &&
        typeof dlOcrText === "string" &&
        dlOcrText !== "";

    const foreignDoc =
        !isIndiaCheckout && dlHasReadableImage
            ? detectForeignDoc(dlOcrText, dlRule.key)
            : undefined;

    const wrongCountryDoc = !!foreignDoc;

    const panNumberClean = String(values.panNumber || "")
        .trim()
        .toUpperCase();

    const panEntryValid = PAN_REGEX.test(panNumberClean);
    const panUnreadable = !!values.panImage && panOcrText === "";

    const panHasReadableImage =
        !!values.panImage &&
        typeof panOcrText === "string" &&
        panOcrText !== "";

    const panMatchesImage =
        panHasReadableImage &&
        getDlMatchState(panOcrText, panNumberClean) === "match";

    const getIdProblem = () => {
        if (!values.dlImage) {
            return "Please upload your government ID proof.";
        }

        if (!dlHasReadableImage) {
            return "Could not read the ID number from this image. Please upload a clearer photo.";
        }

        if (wrongCountryDoc) {
            return "This looks like an ID from another country. Please upload a valid government ID for your selected delivery country.";
        }

        if (dlNumberClean.length === 0) {
            return "Please enter your government ID number.";
        }

        if (!dlEntryValid) {
            return "Invalid government ID number.";
        }

        if (dlMatchState === "incomplete") {
            return "ID number is incomplete. Enter the complete number printed on the uploaded document.";
        }

        if (dlMatchState === "mismatch") {
            return "ID number does not match the uploaded document. Please check the number and try again.";
        }

        return "";
    };

    const getPanProblem = () => {
        if (!values.panImage || !panEntryValid) return "";

        if (!panHasReadableImage) {
            return "Could not read the PAN number from this image. Please upload a clearer photo.";
        }

        if (!panMatchesImage) {
            return "PAN number does not match the uploaded card.";
        }

        return "";
    };

    const availablePaymentMethods = useMemo(() => {
        if (isIndiaCheckout) {
            return [
                "HDFC",
                ...(razorpayAllowed ? ["RAZORPAY"] : []),
                "BANK_TRANSFER",
            ];
        }

        return ["INTERNATIONAL_WIRE"];
    }, [isIndiaCheckout, razorpayAllowed]);

    useEffect(() => {
        if (!availablePaymentMethods.includes(values.payment.method)) {
            setFieldValue(
                "payment.method",
                availablePaymentMethods[0]
            );
        }
    }, [
        availablePaymentMethods,
        values.payment.method,
        setFieldValue,
    ]);

    // -----------------------------------------------------------------------
    // GOVERNMENT ID UPLOAD
    // -----------------------------------------------------------------------

    const handleIdDocument = async (e) => {
        const file = e.target?.files?.[0];

        if (e.target) e.target.value = "";
        if (!file) return;

        if (!file.type?.startsWith("image/")) {
            setIdError(
                "Please upload a JPG or PNG image of your government ID."
            );
            return;
        }

        setIdUploading(true);
        setIdError("");

        try {
            const ocrText = await readTextAllAngles(file);

            const { data, status } = await api.getPutSignedUrl({
                key: `${Date.now()}_${file.name}`,
                fileName: file.name,
                fileType: file.type,
            });

            const signed = data?.data;

            if (
                status !== 200 ||
                !signed?.preSigned ||
                !signed?.url
            ) {
                throw new Error(
                    "The server did not return the required upload URLs."
                );
            }

            await axios.put(signed.preSigned, file, {
                headers: {
                    "Content-Type": file.type,
                },
            });

            setDlPreviewUrl((previous) => {
                if (previous) URL.revokeObjectURL(previous);
                return URL.createObjectURL(file);
            });

            setDlOcrText(ocrText);

            setValues((prev) => ({
                ...prev,
                dlImage: signed.url,
                dlFileName: file.name,
                dlFileType: file.type,
                dlNumber: "",
            }));
        } catch (err) {
            console.log("[ID UPLOAD ERROR]", err);
            setIdError(
                "Could not upload government ID. Please try again."
            );
        } finally {
            setIdUploading(false);
        }
    };

    const removeIdDocument = () => {
        setDlPreviewUrl((previous) => {
            if (previous) URL.revokeObjectURL(previous);
            return "";
        });

        setDlOcrText(undefined);
        setIdError("");

        setValues((prev) => ({
            ...prev,
            dlImage: "",
            dlFileName: "",
            dlFileType: "",
            dlNumber: "",
        }));
    };

    const removePanCardImage = () => {
        setPanOcrText(undefined);
        setPanError("");
        setFieldValue("panImage", "");
    };

    // -----------------------------------------------------------------------
    // PAN CARD UPLOAD
    // -----------------------------------------------------------------------

    const handlePanCardImage = async (e) => {
        const file =
            e.target?.files?.[0] ||
            e.dataTransfer?.files?.[0];

        if (e.target) e.target.value = "";
        if (!file) return;

        if (!file.type?.startsWith("image/")) {
            setPanError(
                "Please upload a JPG or PNG image of your PAN card."
            );
            return;
        }

        setPanUploading(true);
        setPanError("");

        try {
            const ocrText = await readTextFromImage(file);

            const body = {
                key: `${Date.now()}_${file.name}`,
                fileName: file.name,
            };

            const { data, status } = await api.getPutSignedUrl(body);

            if (
                status !== 200 ||
                !data?.data?.preSigned ||
                !data?.data?.url
            ) {
                throw new Error(
                    "The server did not return the required upload URLs."
                );
            }

            await axios.put(data.data.preSigned, file, {
                headers: {
                    "Content-Type": file.type,
                },
            });

            setPanOcrText(ocrText);
            setFieldValue("panImage", data?.data?.url);
        } catch (err) {
            console.log(err);

            if (err?.response?.status === 401) {
                Toastify.error("Please login to your account");
            } else {
                setPanError(
                    "Could not upload PAN image. Please try again."
                );
            }
        } finally {
            setPanUploading(false);
        }
    };

    // -----------------------------------------------------------------------
    // DELIVERY ADDRESS
    // -----------------------------------------------------------------------

    const savedAddresses = useMemo(() => {
        const list = [];

        (user?.billingAddress || []).forEach((addr) => {
            if (!addr) return;

            const normalized = normalizeAddress(addr);

            const exists = list.some(
                (existing) =>
                    (existing._id &&
                        normalized._id &&
                        existing._id === normalized._id) ||
                    addressSignature(existing) ===
                        addressSignature(normalized)
            );

            if (!exists) list.push(normalized);
        });

        return list;
    }, [user?.billingAddress]);

    const addressList = useMemo(() => {
        const selected = normalizeAddress(values.billingAddress);
        const hasSelected = !!selected?.streetAddress;

        const list = savedAddresses.map((addr) =>
            hasSelected &&
            addr._id &&
            selected._id === addr._id
                ? { ...addr, ...selected }
                : addr
        );

        if (
            hasSelected &&
            !list.some((addr) => isSameAddress(addr, selected))
        ) {
            list.push(selected);
        }

        return list;
    }, [savedAddresses, values.billingAddress]);

    // FIX: Always normalize the name fields before putting the address
    // into Formik. This prevents lastName from disappearing when the
    // backend uses a different property name.
    const selectDeliveryAddress = (address, save = true) => {
        const normalized = normalizeAddress(address);

        setValues((prevValues) => ({
            ...prevValues,
            billingAddress: normalized,
            shippingAddress: normalized,
            saveBillingAddress: save,
        }));
    };

    const clearSelectedAddress = () => {
        const clearedAddress = {
            ...emptyAddress,
            pincode: "",
        };

        setValues((prevValues) => ({
            ...prevValues,
            billingAddress: clearedAddress,
            shippingAddress: clearedAddress,
            saveBillingAddress: false,
        }));
    };

    useEffect(() => {
        if (
            autoSelectedRef.current ||
            savedAddresses.length === 0
        ) {
            return;
        }

        autoSelectedRef.current = true;

        if (values.billingAddress?.streetAddress) return;

        const defaultAddress =
            savedAddresses.find((addr) => Boolean(addr?.isDefault)) ||
            savedAddresses[0];

        selectDeliveryAddress(defaultAddress);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedAddresses]);

    const resetAddressForm = () => {
        setAddressForm({
            ...emptyAddress,
            country: "India",
        });

        setAddressErrors({});
        setSaveInfo(false);
        setEditingId(null);
    };

    const openAddAddress = () => {
        if (showForm && !editingId) {
            closeAddressForm();
            return;
        }

        resetAddressForm();
        setShowForm(true);
    };

    // FIX: Normalize lastName when opening an existing saved address.
    const openEditAddress = (address) => {
        setEditingId(address?._id || null);

        setAddressForm(normalizeAddress(address));

        setAddressErrors({});
        setSaveInfo(true);
        setShowForm(true);
    };

    const closeAddressForm = () => {
        setShowForm(false);
        resetAddressForm();
    };

    const handleFormChange = (e) => {
        const { name, value } = e.target;

        setAddressForm((prev) => ({
            ...prev,
            [name]: value,
        }));

        setAddressErrors((prev) => ({
            ...prev,
            [name]: "",
        }));
    };

    const handleFormCountryChange = (e) => {
        const countryCode = e.target.value;

        const selectedCountryOption = countries.find(
            (c) => c.value === countryCode
        );

        setAddressForm((prev) => ({
            ...prev,
            country: selectedCountryOption?.fullName || "",
            state: "",
            city: "",
            pincode: "",
        }));

        setAddressErrors((prev) => ({
            ...prev,
            country: "",
            state: "",
            city: "",
            phone: "",
            pincode: "",
        }));
    };

    const handleFormStateChange = (e) => {
        const stateCode = e.target.value;

        const selectedState = formStates.find(
            (s) => s.value === stateCode
        );

        setAddressForm((prev) => ({
            ...prev,
            state: selectedState?.label || "",
            city: "",
        }));

        setAddressErrors((prev) => ({
            ...prev,
            state: "",
            city: "",
        }));
    };

    const handleFormCityChange = (e) => {
        const cityCode = e.target.value;

        const selectedCity = formCities.find(
            (c) => c.value === cityCode
        );

        setAddressForm((prev) => ({
            ...prev,
            city: selectedCity?.label || "",
        }));

        setAddressErrors((prev) => ({
            ...prev,
            city: "",
        }));
    };

    // FIX: Validate and use the returned Yup-cast address object.
    const handleSaveAddress = async () => {
        try {
            const normalizedAddress = normalizeAddress(addressForm);

            const validatedAddress =
                await addressFieldsSchema.validate(
                    normalizedAddress,
                    {
                        abortEarly: false,
                        stripUnknown: false,
                    }
                );

            const finalAddress = normalizeAddress({
                ...validatedAddress,
                ...(editingId ? { _id: editingId } : {}),
            });

            selectDeliveryAddress(finalAddress, saveInfo);

            closeAddressForm();
        } catch (err) {
            const formErrors = {};

            (err?.inner || []).forEach((e) => {
                if (e.path && !formErrors[e.path]) {
                    formErrors[e.path] = e.message;
                }
            });

            if (!err?.inner && err?.path) {
                formErrors[err.path] = err.message;
            }

            setAddressErrors(formErrors);
        }
    };

    const handleSelectAddress = (address) => {
        selectDeliveryAddress(address);
    };

    const deletedData = (value) => {
        dispatch(deleteBillingAddress(value));

        if (values.billingAddress?._id === value) {
            clearSelectedAddress();
        }
    };

    const openDeleteModal = (data) => {
        setData(data);
        setIsDeleteModalOpen(true);
    };

    const closeDeleteModal = () => {
        setIsDeleteModalOpen(false);
    };

    const handleDeletePress = (address) => {
        if (address?._id) {
            openDeleteModal(address._id);
        } else {
            clearSelectedAddress();
        }
    };

    useEffect(() => {
        dispatch(getTermsAndCondition());
    }, [dispatch]);

    // FIX: Normalize and validate the exact address used for checkout.
    const handleCheckoutClick = async () => {
        if (panUploading || idUploading) {
            Toastify.error(
                "Please wait until your document is verified."
            );
            return;
        }

        const normalizedAddress = normalizeAddress(
            values.billingAddress
        );

        if (!normalizedAddress?.streetAddress) {
            Toastify.error("Please select a delivery address.");
            return;
        }

        try {
            const validatedAddress =
                await addressFieldsSchema.validate(
                    normalizedAddress,
                    {
                        abortEarly: false,
                        stripUnknown: false,
                    }
                );

            const finalAddress = normalizeAddress(validatedAddress);

            // Ensure both address objects contain the same normalized name.
            await setValues((prevValues) => ({
                ...prevValues,
                billingAddress: finalAddress,
                shippingAddress: finalAddress,
            }));
        } catch (err) {
            Toastify.error(
                err?.errors?.[0] ||
                "Please check your delivery address."
            );
            return;
        }

        if (!isIndiaCheckout) {
            const idProblem = getIdProblem();

            if (idProblem) {
                Toastify.error(idProblem);
                return;
            }
        } else {
            const panProblem = getPanProblem();

            if (panProblem) {
                Toastify.error(panProblem);
                return;
            }
        }

        handleSubmit();
    };

    const formVisible =
        showForm || addressList.length === 0;

    const selectedCardStyle = {
        borderColor: "#E4483D",
        backgroundColor: "#FDF1F0",
        cursor: "pointer",
    };

    return (
        <>
            <div className={breadcrumbStyle.breadcrumbStyle}>
                <CustomSeparator home="Home" type="Checkout" />
            </div>

            <div className={styles.chekoutContainer}>
                <div className={styles.chekoutForm}>
                    <div className={styles.chekoutCustminfo}>
                        <form className={styles.profileform}>
                            <h2>Billing Details</h2>

                            {isIndiaCheckout ? (
                                <>
                                    <p>
                                        Note: Pan card details are needed
                                        as per the company policy of
                                        payment more than
                                        <span>RS. 2,00,000</span>
                                    </p>

                                    <div className={styles.profilerow}>
                                        <div
                                            className={styles.profileformGroup1}
                                            style={{
                                                borderRight: "none",
                                                borderRadius:
                                                    "5px 0px 0px 5px !important",
                                            }}
                                        >
                                            <label>Pan card*</label>

                                            <div
                                                className={styles.profileformGroup1}
                                                style={{
                                                    flexDirection: "row",
                                                    borderRight: "none",
                                                    borderRadius:
                                                        "5px 0px 0px 5px !important",
                                                }}
                                            >
                                                <div className={styles.imageUpload1}>
                                                    {panUploading ? (
                                                        <div className={styles.imageDisplay}>
                                                            <div className={styles.uploadText}>
                                                                Verifying and uploading your PAN card...
                                                            </div>
                                                        </div>
                                                    ) : values?.panImage?.length > 0 ? (
                                                        <div
                                                            style={{
                                                                padding: 10,
                                                                alignItems: "center",
                                                                display: "flex",
                                                                justifyContent: "center",
                                                                width: "100%",
                                                                position: "relative",
                                                            }}
                                                        >
                                                            <img
                                                                src={values.panImage}
                                                                alt="Selected"
                                                                style={{
                                                                    maxWidth: "100%",
                                                                    marginTop: "0px",
                                                                    width: 200,
                                                                    height: 100,
                                                                    objectFit: "contain",
                                                                }}
                                                            />

                                                            <div
                                                                style={{
                                                                    position: "absolute",
                                                                    top: 10,
                                                                    right: 10,
                                                                    cursor: "pointer",
                                                                }}
                                                                onClick={removePanCardImage}
                                                            >
                                                                <Delete />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className={styles.imageDisplay}>
                                                            <div className={styles.uploadText}>
                                                                Upload Pan card image
                                                            </div>

                                                            <div className={styles.imageView}>
                                                                <div
                                                                    className={styles.buttonText}
                                                                    style={{
                                                                        padding: "7px",
                                                                        background: "#F0F1F3",
                                                                        borderRadius: 8,
                                                                    }}
                                                                >
                                                                    <input
                                                                        type="file"
                                                                        accept="image/jpeg,image/png"
                                                                        id="featuredFile"
                                                                        style={{ display: "none" }}
                                                                        onChange={handlePanCardImage}
                                                                    />

                                                                    <label
                                                                        htmlFor="featuredFile"
                                                                        style={{
                                                                            fontSize: 14,
                                                                            fontWeight: 700,
                                                                            fontFamily: "karla",
                                                                        }}
                                                                    >
                                                                        Add Image
                                                                    </label>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div
                                                style={{
                                                    fontSize: 11,
                                                    color: "#6B6B6B",
                                                    marginTop: 4,
                                                }}
                                            >
                                                Supports JPG or PNG
                                            </div>

                                            {errors.panImage && touched.panImage && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    {errors.panImage}
                                                </p>
                                            )}

                                            {panError && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    {panError}
                                                </p>
                                            )}

                                            {panUnreadable && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    Could not read the PAN number from this image.
                                                    Please upload a clearer photo.
                                                </p>
                                            )}
                                        </div>

                                        <div className={styles.profileformGroup}>
                                            <label>Pan Card Number*</label>

                                            <input
                                                type="text"
                                                name="panNumber"
                                                value={values.panNumber}
                                                onChange={(e) =>
                                                    setFieldValue(
                                                        "panNumber",
                                                        e.target.value.toUpperCase()
                                                    )
                                                }
                                                placeholder="Pan card number"
                                                maxLength={10}
                                                autoComplete="off"
                                                disabled={panUploading}
                                                required
                                            />

                                            {panNumberClean.length === 0 ? (
                                                errors.panNumber &&
                                                touched.panNumber && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {errors.panNumber}
                                                    </p>
                                                )
                                            ) : !panEntryValid ? (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    Invalid PAN number
                                                </p>
                                            ) : panHasReadableImage && !panMatchesImage ? (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    PAN number does not match the uploaded card
                                                </p>
                                            ) : panHasReadableImage && panMatchesImage ? (
                                                <p style={{ color: "#218653", fontSize: "12px" }}>
                                                    PAN number matches the uploaded card.
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className={styles.profilerow}>
                                        <div className={styles.profileformGroup}>
                                            <label>GSTIN</label>

                                            <input
                                                type="text"
                                                name="gstIN"
                                                value={values.gstIN}
                                                onChange={handleChange}
                                                placeholder="Enter"
                                                required
                                            />
                                        </div>

                                        <div className={styles.profileformGroup}>
                                            <label>Company</label>

                                            <input
                                                type="text"
                                                name="companyName"
                                                value={values.companyName}
                                                onChange={handleChange}
                                                placeholder="Enter"
                                                required
                                            />
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <p>Kindly upload valid government ID proof</p>

                                    <div className={styles.profilerow}>
                                        <div
                                            className={styles.profileformGroup1}
                                            style={{
                                                borderRight: "none",
                                                borderRadius:
                                                    "5px 0px 0px 5px !important",
                                            }}
                                        >
                                            <label>Upload Government ID Proof*</label>

                                            <div
                                                className={styles.profileformGroup1}
                                                style={{
                                                    flexDirection: "row",
                                                    borderRight: "none",
                                                    borderRadius:
                                                        "5px 0px 0px 5px !important",
                                                }}
                                            >
                                                <div className={styles.imageUpload1}>
                                                    {idUploading ? (
                                                        <div className={styles.imageDisplay}>
                                                            <div className={styles.uploadText}>
                                                                Verifying and uploading your ID...
                                                            </div>
                                                        </div>
                                                    ) : values.dlImage ? (
                                                        <div
                                                            style={{
                                                                padding: 10,
                                                                alignItems: "center",
                                                                display: "flex",
                                                                justifyContent: "center",
                                                                width: "100%",
                                                                position: "relative",
                                                            }}
                                                        >
                                                            {dlPreviewUrl && (
                                                                <img
                                                                    src={dlPreviewUrl}
                                                                    alt="Government ID"
                                                                    style={{
                                                                        maxWidth: "100%",
                                                                        marginTop: "0px",
                                                                        width: 200,
                                                                        height: 100,
                                                                        objectFit: "contain",
                                                                    }}
                                                                />
                                                            )}

                                                            <div
                                                                style={{
                                                                    position: "absolute",
                                                                    top: 10,
                                                                    right: 10,
                                                                    cursor: "pointer",
                                                                }}
                                                                onClick={removeIdDocument}
                                                            >
                                                                <Delete />
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className={styles.imageDisplay}>
                                                            <div className={styles.uploadText}>
                                                                Upload government ID proof
                                                            </div>

                                                            <div className={styles.imageView}>
                                                                <div
                                                                    className={styles.buttonText}
                                                                    style={{
                                                                        padding: "7px",
                                                                        background: "#F0F1F3",
                                                                        borderRadius: 8,
                                                                    }}
                                                                >
                                                                    <input
                                                                        type="file"
                                                                        accept="image/jpeg,image/png"
                                                                        id="idDocumentFile"
                                                                        style={{ display: "none" }}
                                                                        onChange={handleIdDocument}
                                                                    />

                                                                    <label
                                                                        htmlFor="idDocumentFile"
                                                                        style={{
                                                                            fontSize: 14,
                                                                            fontWeight: 700,
                                                                            fontFamily: "karla",
                                                                        }}
                                                                    >
                                                                        Add Image
                                                                    </label>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div
                                                style={{
                                                    fontSize: 11,
                                                    color: "#6B6B6B",
                                                    marginTop: 4,
                                                }}
                                            >
                                                Supports JPG or PNG
                                            </div>

                                            {idError && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    {idError}
                                                </p>
                                            )}

                                            {dlUnreadable && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    Could not read the ID number from this image.
                                                    Please upload a clearer photo.
                                                </p>
                                            )}

                                            {wrongCountryDoc && (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    This looks like an ID from another country.
                                                    Please upload a valid government ID for your
                                                    selected delivery country.
                                                </p>
                                            )}

                                            {!wrongCountryDoc && dlHasReadableImage && (
                                                <p style={{ color: "#218653", fontSize: "12px" }}>
                                                    Document text extracted successfully.
                                                </p>
                                            )}
                                        </div>

                                        <div className={styles.profileformGroup}>
                                            <label>Government ID Number*</label>

                                            <input
                                                type="text"
                                                name="dlNumber"
                                                value={values.dlNumber}
                                                onChange={(e) =>
                                                    setFieldValue(
                                                        "dlNumber",
                                                        cleanDl(e.target.value)
                                                    )
                                                }
                                                placeholder={dlRule.example}
                                                maxLength={dlRule.maxLength}
                                                autoComplete="off"
                                                disabled={idUploading}
                                            />

                                            {dlNumberClean.length > 0 && !dlEntryValid ? (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    Invalid government ID number.
                                                </p>
                                            ) : wrongCountryDoc ? null : dlNumberClean.length > 0 &&
                                              dlHasReadableImage &&
                                              dlMatchState === "incomplete" ? (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    ID number is incomplete. Enter the complete
                                                    number printed on the uploaded document.
                                                </p>
                                            ) : dlNumberClean.length > 0 &&
                                              dlHasReadableImage &&
                                              dlMatchState === "mismatch" ? (
                                                <p style={{ color: "red", fontSize: "12px" }}>
                                                    ID number does not match the uploaded document.
                                                    Please check the number and try again.
                                                </p>
                                            ) : dlEntryValid &&
                                              dlHasReadableImage &&
                                              dlMatchesImage ? (
                                                <p style={{ color: "#218653", fontSize: "12px" }}>
                                                    Government ID number matches the uploaded
                                                    document.
                                                </p>
                                            ) : dlEntryValid ? null : (
                                                <p style={{ fontSize: "11px", color: "#6B6B6B" }}>
                                                    Enter your Government ID number
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}

                            <h2>Delivery Address</h2>

                            <div className={styles.addressSection}>
                                {addressList.length > 0 && (
                                    <div className={styles.displayFlex}>
                                        {addressList.map((address) => {
                                            const selected = isSameAddress(
                                                values.billingAddress,
                                                address
                                            );

                                            const addressParts = [
                                                address?.streetAddress,
                                                address?.unit,
                                                address?.city,
                                                address?.state,
                                                address?.pincode ?? address?.pinCode,
                                                address?.country,
                                            ].filter((part) =>
                                                String(part ?? "").trim()
                                            );

                                            const displayName =
                                                `${getAddressName(
                                                    address?.firstName,
                                                    address?.first_name,
                                                    address?.firstname
                                                )} ${getAddressName(
                                                    address?.lastName,
                                                    address?.last_name,
                                                    address?.lastname
                                                )}`.trim() || "Name not available";

                                            return (
                                                <div
                                                    className={styles.address}
                                                    key={
                                                        address._id ||
                                                        `new_${addressSignature(address)}`
                                                    }
                                                    style={
                                                        selected
                                                            ? selectedCardStyle
                                                            : { cursor: "pointer" }
                                                    }
                                                    onClick={() =>
                                                        handleSelectAddress(address)
                                                    }
                                                >
                                                    <div className={styles.displayFlex2}>
                                                        <input
                                                            type="radio"
                                                            name="deliveryAddress"
                                                            checked={selected}
                                                            onChange={() =>
                                                                handleSelectAddress(address)
                                                            }
                                                        />

                                                        <div>
                                                            <p className={styles.addressNameText}>
                                                                {displayName}

                                                                {address?.isDefault && (
                                                                    <span
                                                                        style={{
                                                                            marginLeft: 8,
                                                                            background: "#111111",
                                                                            color: "#FFFFFF",
                                                                            fontSize: 10,
                                                                            fontWeight: 700,
                                                                            padding: "2px 8px",
                                                                            borderRadius: 4,
                                                                            verticalAlign: "middle",
                                                                        }}
                                                                    >
                                                                        DEFAULT
                                                                    </span>
                                                                )}
                                                            </p>

                                                            <div>
                                                                <p className={styles.addressText}>
                                                                    {addressParts.join(", ")}
                                                                </p>

                                                                {!!address?.phone && (
                                                                    <p className={styles.addressText}>
                                                                        Phone: {address.phone}
                                                                    </p>
                                                                )}

                                                                {!!address?.email && (
                                                                    <p className={styles.addressText}>
                                                                        Email: {address.email}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className={styles.addressIcons}>
                                                        <div
                                                            style={{ cursor: "pointer" }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditAddress(address);
                                                            }}
                                                        >
                                                            <Edit />
                                                        </div>

                                                        <div
                                                            style={{ cursor: "pointer" }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDeletePress(address);
                                                            }}
                                                        >
                                                            <Delete />
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {addressList.length > 0 && (
                                    <div
                                        className={styles.addressDivider}
                                        onClick={openAddAddress}
                                    >
                                        <button
                                            type="button"
                                            className={styles.addNewAddress}
                                        >
                                            <svg
                                                width="24"
                                                height="25"
                                                viewBox="0 0 24 25"
                                                fill="none"
                                                xmlns="http://www.w3.org/2000/svg"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    clipRule="evenodd"
                                                    d="M24 12.5C24 19.1274 18.6274 24.5 12 24.5C5.37258 24.5 0 19.1274 0 12.5C0 5.87258 5.37258 0.5 12 0.5C18.6274 0.5 24 5.87258 24 12.5ZM12 18.5C11.4477 18.5 11 18.0523 11 17.5V13.5H7C6.44772 13.5 6 13.0523 6 12.5C6 11.9477 6.44772 11.5 7 11.5H11V7.5C11 6.94771 11.4477 6.5 12 6.5C12.5523 6.5 13 6.94771 13 7.5V11.5H17C17.5523 11.5 18 11.9477 18 12.5C18 13.0523 17.5523 13.5 17 13.5H13V17.5C13 18.0523 12.5523 18.5 12 18.5Z"
                                                    fill="#FE671F"
                                                />
                                            </svg>
                                        </button>

                                        <span>Add New Address</span>
                                    </div>
                                )}

                                {formVisible && (
                                    <>
                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                margin: "16px 0 8px",
                                            }}
                                        >
                                            <h3 style={{ margin: 0, fontSize: 16 }}>
                                                {editingId
                                                    ? "Edit Delivery Address"
                                                    : "Add New Delivery Address"}
                                            </h3>

                                            {addressList.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={closeAddressForm}
                                                    aria-label="Close address form"
                                                    style={{
                                                        background: "#F5F5F5",
                                                        border: "none",
                                                        borderRadius: "50%",
                                                        width: 34,
                                                        height: 34,
                                                        cursor: "pointer",
                                                        fontSize: 16,
                                                    }}
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>

                                        <div className={styles.profilerow}>
                                            <div className={styles.profileformGroup}>
                                                <label>First Name*</label>

                                                <input
                                                    type="text"
                                                    name="firstName"
                                                    value={addressForm.firstName}
                                                    onChange={handleFormChange}
                                                    placeholder="First name"
                                                />

                                                {addressErrors.firstName && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.firstName}
                                                    </p>
                                                )}
                                            </div>

                                            <div className={styles.profileformGroup}>
                                                <label>Last Name*</label>

                                                <input
                                                    type="text"
                                                    name="lastName"
                                                    value={addressForm.lastName}
                                                    onChange={handleFormChange}
                                                    placeholder="Last name"
                                                />

                                                {addressErrors.lastName && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.lastName}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className={styles.profilerow}>
                                            <div className={styles.profileformGroup}>
                                                <label>Phone*</label>

                                                <input
                                                    type="tel"
                                                    name="phone"
                                                    value={addressForm.phone}
                                                    onChange={(e) => {
                                                        handleFormChange(e);

                                                        setAddressErrors((prev) => ({
                                                            ...prev,
                                                            phone: "",
                                                        }));
                                                    }}
                                                    placeholder={
                                                        addressForm.country === "Singapore"
                                                            ? "Example: +65 8123 4567"
                                                            : "Enter phone number"
                                                    }
                                                    autoComplete="tel"
                                                />

                                                {addressErrors.phone && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.phone}
                                                    </p>
                                                )}
                                            </div>

                                            <div className={styles.profileformGroup}>
                                                <label>Email*</label>

                                                <input
                                                    type="text"
                                                    name="email"
                                                    value={addressForm.email}
                                                    onChange={handleFormChange}
                                                    placeholder="Email"
                                                />

                                                {addressErrors.email && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.email}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className={styles.profilerow}>
                                            <div className={styles.profileformGroup}>
                                                <label>Address Line 1 *</label>

                                                <input
                                                    type="text"
                                                    name="streetAddress"
                                                    value={addressForm.streetAddress}
                                                    onChange={handleFormChange}
                                                    placeholder="House/Flat No., Building Name"
                                                />

                                                {addressErrors.streetAddress && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.streetAddress}
                                                    </p>
                                                )}
                                            </div>

                                            <div className={styles.profileformGroup}>
                                                <label>Address Line 2</label>

                                                <input
                                                    type="text"
                                                    name="unit"
                                                    value={addressForm.unit}
                                                    onChange={handleFormChange}
                                                    placeholder="Street Name, Locality"
                                                />
                                            </div>
                                        </div>

                                        <div className={styles.profilerow}>
                                            <div className={styles.profileformGroup}>
                                                <label>Landmark</label>

                                                <input
                                                    type="text"
                                                    name="landmark"
                                                    value={addressForm.landmark}
                                                    onChange={handleFormChange}
                                                    placeholder="Landmark"
                                                />
                                            </div>

                                            <div className={styles.profileformGroup}>
                                                <label>Country*</label>

                                                <select
                                                    name="country"
                                                    value={
                                                        countries.find(
                                                            (c) =>
                                                                c.label === addressForm.country
                                                        )?.value || ""
                                                    }
                                                    onChange={handleFormCountryChange}
                                                    className={styles.selectField}
                                                >
                                                    <option value="">Select</option>

                                                    {countries.length > 0 ? (
                                                        countries.map((country) => (
                                                            <option
                                                                key={country.value}
                                                                value={country.value}
                                                            >
                                                                {country.label}
                                                            </option>
                                                        ))
                                                    ) : (
                                                        <option disabled>
                                                            Loading countries...
                                                        </option>
                                                    )}
                                                </select>

                                                {addressErrors.country && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.country}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className={styles.profilerow}>
                                            <div className={styles.profileformGroup}>
                                                <label>State*</label>

                                                <select
                                                    name="state"
                                                    value={
                                                        formStates.find(
                                                            (c) =>
                                                                c.label === addressForm.state
                                                        )?.value || ""
                                                    }
                                                    onChange={handleFormStateChange}
                                                    className={styles.selectField}
                                                >
                                                    <option value="">Select State</option>

                                                    {formStates?.map((state) => (
                                                        <option
                                                            key={state.value}
                                                            value={state.value}
                                                        >
                                                            {state.label}
                                                        </option>
                                                    ))}
                                                </select>

                                                {addressErrors.state && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.state}
                                                    </p>
                                                )}
                                            </div>

                                            <div className={styles.profileformGroup}>
                                                <label>
                                                    {NO_POSTAL_CODE.includes(
                                                        getCountryIsoCode(addressForm.country)
                                                    )
                                                        ? "Zip (optional)"
                                                        : "Zip*"}
                                                </label>

                                                <input
                                                    type="text"
                                                    name="pincode"
                                                    value={addressForm.pincode}
                                                    onChange={handleFormChange}
                                                    placeholder={
                                                        POSTAL_CODE_RULES[
                                                            getCountryIsoCode(addressForm.country)
                                                        ]?.[1] || "Postal code"
                                                    }
                                                />

                                                {addressErrors.pincode && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.pincode}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className={styles.loginFormRow2}>
                                            <div className={styles.profileformGroup}>
                                                <label>City*</label>

                                                <select
                                                    name="city"
                                                    value={
                                                        formCities.find(
                                                            (c) =>
                                                                c.label === addressForm.city
                                                        )?.value || ""
                                                    }
                                                    onChange={handleFormCityChange}
                                                    className={styles.selectField}
                                                >
                                                    <option value="">Select City</option>

                                                    {formCities?.map((city) => (
                                                        <option
                                                            key={city.value}
                                                            value={city.value}
                                                        >
                                                            {city.label}
                                                        </option>
                                                    ))}
                                                </select>

                                                {addressErrors.city && (
                                                    <p style={{ color: "red", fontSize: "12px" }}>
                                                        {addressErrors.city}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className={styles.checkboxGroup}>
                                            <input
                                                type="checkbox"
                                                id="saveInfoCheckbox"
                                                checked={saveInfo}
                                                onChange={(e) =>
                                                    setSaveInfo(e.target.checked)
                                                }
                                            />

                                            <label htmlFor="saveInfoCheckbox">
                                                Save my information for a faster checkout
                                            </label>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleSaveAddress}
                                            style={{
                                                background: "#111111",
                                                color: "#FFFFFF",
                                                border: "none",
                                                borderRadius: 10,
                                                padding: "13px 28px",
                                                fontSize: 14,
                                                fontWeight: 700,
                                                cursor: "pointer",
                                                marginTop: 8,
                                            }}
                                        >
                                            Save Address
                                        </button>
                                    </>
                                )}
                            </div>
                        </form>
                    </div>
                </div>

                {/* ORDER SUMMARY */}
                <div className={styles.orderSummary}>
                    <div className={styles.Order}>Order Summary</div>

                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "16px",
                        }}
                    >
                        {priceFromCart !== 0 ? (
                            <div className={styles.summaryItem}>
                                <span className={styles.priceText}>Price</span>
                                <span className={styles.priceText}>
                                    {formatPrice(priceFromCart)}
                                </span>
                            </div>
                        ) : (
                            <div className={styles.summaryItem}>
                                <span className={styles.priceText}>
                                    {selectedValue === "Ad Paid"
                                        ? "Total Price"
                                        : "Price"}
                                </span>

                                <span className={styles.priceText}>
                                    {formatPrice(
                                        Number(item?.state?.totalPrice || 0) * quantity
                                    )}
                                </span>
                            </div>
                        )}

                        {item?.state?.mrpdiscount === 0 ? null : (
                            <div className={styles.summaryItem}>
                                <span className={styles.priceText}>
                                    Discount
                                </span>

                                <span className={styles.priceText}>
                                    {formatPrice(
                                        Number(item?.state?.mrpdiscount || 0) * quantity
                                    )}
                                </span>
                            </div>
                        )}

                        <div
                            className={styles.summaryItem}
                            style={{
                                borderBottom: "1px solid #D1D1D8",
                                paddingBottom: "20px",
                            }}
                        >
                            <span className={styles.priceText}>Shipping</span>
                            <span className={styles.FreeSummary}>Free</span>
                        </div>

                        {grandTotalFromCart !== 0 ? (
                            <div className={styles.summaryTotal}>
                                <span className={styles.priceText}>
                                    Total Price
                                </span>

                                <span
                                    className={styles.priceText}
                                    style={{ fontWeight: "600" }}
                                >
                                    {formatPrice(grandTotalFromCart)}
                                </span>
                            </div>
                        ) : (
                            <div className={styles.summaryTotal}>
                                <span className={styles.priceText}>
                                    {selectedValue === "Ad Paid"
                                        ? "Advance Payment"
                                        : "Total Price"}
                                </span>

                                <span
                                    className={styles.priceText}
                                    style={{ fontWeight: "600" }}
                                >
                                    {formatPrice(appliedCouponPrice)}
                                </span>
                            </div>
                        )}
                    </div>

                    <div />

                    <div className={styles.paymentBackground}>
                        {availablePaymentMethods.includes("HDFC") && (
                            <div
                                className={styles.paymentOption}
                                style={{ border: "none" }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                    }}
                                >
                                    <input
                                        type="radio"
                                        id="HDFC"
                                        name="payment.method"
                                        value="HDFC"
                                        checked={
                                            values.payment.method === "HDFC"
                                        }
                                        onChange={() =>
                                            setFieldValue(
                                                "payment.method",
                                                "HDFC"
                                            )
                                        }
                                    />

                                    <div>
                                        <label
                                            htmlFor="HDFC"
                                            className={styles.paymentLabel}
                                        >
                                            Pay with HDFC
                                        </label>

                                        <div
                                            style={{
                                                fontSize: 11,
                                                color: "#6B6B6B",
                                                marginLeft: 8,
                                            }}
                                        >
                                            Pay securely through HDFC
                                        </div>
                                    </div>
                                </div>

                                <img src="/hdfclogo.png" alt="hdfc" />
                            </div>
                        )}

                        {availablePaymentMethods.includes("RAZORPAY") && (
                            <div
                                className={styles.paymentOption}
                                style={{ border: "none" }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                    }}
                                >
                                    <input
                                        type="radio"
                                        id="RAZORPAY"
                                        name="payment.method"
                                        value="RAZORPAY"
                                        checked={
                                            values.payment.method === "RAZORPAY"
                                        }
                                        onChange={() =>
                                            setFieldValue(
                                                "payment.method",
                                                "RAZORPAY"
                                            )
                                        }
                                    />

                                    <div>
                                        <label
                                            htmlFor="RAZORPAY"
                                            className={styles.paymentLabel}
                                        >
                                            Pay with razorpay
                                        </label>

                                        <div
                                            style={{
                                                fontSize: 11,
                                                color: "#6B6B6B",
                                                marginLeft: 8,
                                            }}
                                        >
                                            Pay securely using Razorpay
                                        </div>
                                    </div>
                                </div>

                                <img
                                    src="/razorpay-icon.png"
                                    alt="razorypay"
                                />
                            </div>
                        )}

                        {availablePaymentMethods.includes("BANK_TRANSFER") && (
                            <div
                                className={styles.paymentOption}
                                style={{ border: "none" }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                    }}
                                >
                                    <input
                                        type="radio"
                                        id="BANK_TRANSFER"
                                        name="payment.method"
                                        value="BANK_TRANSFER"
                                        checked={
                                            values.payment.method ===
                                            "BANK_TRANSFER"
                                        }
                                        onChange={() =>
                                            setFieldValue(
                                                "payment.method",
                                                "BANK_TRANSFER"
                                            )
                                        }
                                    />

                                    <div>
                                        <label
                                            htmlFor="BANK_TRANSFER"
                                            className={styles.paymentLabel}
                                        >
                                            Pay via Bank Transfer
                                        </label>

                                        <div
                                            style={{
                                                fontSize: 11,
                                                color: "#6B6B6B",
                                                marginLeft: 8,
                                            }}
                                        >
                                            Transfer directly to Pavithra
                                            Jewels account
                                        </div>
                                    </div>
                                </div>

                                <AccountBalance
                                    style={{
                                        fontSize: 34,
                                        color: "#3C4242",
                                    }}
                                />
                            </div>
                        )}

                        {availablePaymentMethods.includes(
                            "INTERNATIONAL_WIRE"
                        ) && (
                            <div
                                className={styles.paymentOption}
                                style={{ border: "none" }}
                            >
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                    }}
                                >
                                    <input
                                        type="radio"
                                        id="INTERNATIONAL_WIRE"
                                        name="payment.method"
                                        value="INTERNATIONAL_WIRE"
                                        checked={
                                            values.payment.method ===
                                            "INTERNATIONAL_WIRE"
                                        }
                                        onChange={() =>
                                            setFieldValue(
                                                "payment.method",
                                                "INTERNATIONAL_WIRE"
                                            )
                                        }
                                    />

                                    <div>
                                        <label
                                            htmlFor="INTERNATIONAL_WIRE"
                                            className={styles.paymentLabel}
                                        >
                                            International Wire Transfer
                                        </label>

                                        <div
                                            style={{
                                                fontSize: 11,
                                                color: "#6B6B6B",
                                                marginLeft: 8,
                                            }}
                                        >
                                            Transfer directly to the
                                            Pavithra Jewels bank account
                                        </div>
                                    </div>
                                </div>

                                <Public
                                    style={{
                                        fontSize: 34,
                                        color: "#3C4242",
                                    }}
                                />
                            </div>
                        )}

                        {isIndiaCheckout && !razorpayAllowed && (
                            <p
                                style={{
                                    fontSize: 12,
                                    fontStyle: "italic",
                                    padding: "0 4px",
                                }}
                            >
                                Orders above ₹10,00,000 cannot currently be
                                paid through Razorpay. Please use HDFC or
                                Bank Transfer.
                            </p>
                        )}
                    </div>

                    <div
                        className={styles.checkboxGroup}
                        style={{ marginTop: 10 }}
                    >
                        <div className={styles.termsStyle}>
                            <input
                                type="checkbox"
                                id="termsCheckbox"
                                name="termsAndCondition"
                                checked={values.termsAndCondition}
                                onChange={(e) => {
                                    setFieldValue(
                                        "termsAndCondition",
                                        e.target.checked
                                    );
                                }}
                                style={{
                                    cursor: "pointer",
                                    pointerEvents: "auto",
                                }}
                            />

                            <label
                                htmlFor="termsCheckbox"
                                style={{
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                }}
                            >
                                <div
                                    className={styles.checkBoxStyle}
                                    onMouseEnter={() =>
                                        setHoveredCategory(true)
                                    }
                                    onMouseLeave={() =>
                                        setHoveredCategory(false)
                                    }
                                >
                                    All T&C

                                    {hoveredCategory && (
                                        <div
                                            className={styles.termsAndCondition}
                                            dangerouslySetInnerHTML={{
                                                __html:
                                                    termsAndConditionData?.termsAndCondition,
                                            }}
                                        />
                                    )}
                                </div>
                            </label>
                        </div>
                    </div>

                    {!values.termsAndCondition ? (
                        <>
                            <button
                                className={styles.checkoutDisabledButton}
                                disabled
                            >
                                Proceed to Checkout
                            </button>

                            {errors.termsAndCondition &&
                                touched.termsAndCondition && (
                                    <p
                                        style={{
                                            color: "red",
                                            fontSize: "12px",
                                        }}
                                    >
                                        {errors.termsAndCondition}
                                    </p>
                                )}
                        </>
                    ) : (
                        <button
                            className={styles.checkoutButton}
                            type="button"
                            onClick={handleCheckoutClick}
                            disabled={
                                processing ||
                                verifying ||
                                panUploading ||
                                idUploading
                            }
                            style={
                                processing ||
                                verifying ||
                                panUploading ||
                                idUploading
                                    ? {
                                          opacity: 0.6,
                                          cursor: "not-allowed",
                                      }
                                    : undefined
                            }
                        >
                            {verifying
                                ? "Placing your order..."
                                : processing
                                ? "Starting payment..."
                                : "Proceed to Checkout"}
                        </button>
                    )}
                </div>
            </div>

            <DeleteModal
                closeModal={closeDeleteModal}
                open={isDeleteModalOpen}
                data={datas}
                heading={"Delete Address"}
                handleSubject={deletedData}
                description={
                    "Are you sure you want to delete this address?"
                }
            />
        </>
    );
};

export default Checkout;