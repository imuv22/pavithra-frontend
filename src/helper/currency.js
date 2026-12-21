/**
 * src/helper/currency.js
 *
 * Web version of the app's currency logic (CurrencyContext.tsx + OrderCard.tsx):
 *  - delivery country name -> country / currency
 *  - exchange rates (USD based rates converted to INR based rates)
 *  - formatting an INR amount in the order's delivery currency
 *
 * Backend amounts are stored in INR, same as in the app.
 *
 * Needs an exchangerate-api.com key in the web project's .env file:
 *   REACT_APP_EXCHANGE_RATE_API_KEY=your_key_here
 * (restart `npm start` after adding it)
 */

// ============================================================
// COUNTRIES (same 29 countries as the app)
// ============================================================

const makeCountry = (code, name, currency) => ({ code, name, currency });

export const DEFAULT_COUNTRY = makeCountry("IN", "India", "INR");

const COUNTRY_BY_CODE = {
    IN: DEFAULT_COUNTRY,
    US: makeCountry("US", "USA", "USD"),
    AU: makeCountry("AU", "Australia", "AUD"),
    BH: makeCountry("BH", "Bahrain", "BHD"),
    BE: makeCountry("BE", "Belgium", "EUR"),
    CA: makeCountry("CA", "Canada", "CAD"),
    CN: makeCountry("CN", "China", "CNY"),
    DK: makeCountry("DK", "Denmark", "DKK"),
    FI: makeCountry("FI", "Finland", "EUR"),
    FR: makeCountry("FR", "France", "EUR"),
    DE: makeCountry("DE", "Germany", "EUR"),
    HK: makeCountry("HK", "Hong Kong", "HKD"),
    IT: makeCountry("IT", "Italy", "EUR"),
    JP: makeCountry("JP", "Japan", "JPY"),
    KR: makeCountry("KR", "Korea", "KRW"),
    KW: makeCountry("KW", "Kuwait", "KWD"),
    LI: makeCountry("LI", "Liechtenstein", "CHF"),
    MO: makeCountry("MO", "Macau", "MOP"),
    MY: makeCountry("MY", "Malaysia", "MYR"),
    NL: makeCountry("NL", "Netherlands", "EUR"),
    RU: makeCountry("RU", "Russia", "RUB"),
    SG: makeCountry("SG", "Singapore", "SGD"),
    ZA: makeCountry("ZA", "South Africa", "ZAR"),
    ES: makeCountry("ES", "Spain", "EUR"),
    CH: makeCountry("CH", "Switzerland", "CHF"),
    TW: makeCountry("TW", "Taiwan", "TWD"),
    TH: makeCountry("TH", "Thailand", "THB"),
    AE: makeCountry("AE", "UAE", "AED"),
    GB: makeCountry("GB", "UK", "GBP"),
};

// Country name (lower case) -> country code. Same list as the app's supportedCountries.ts.
const COUNTRY_NAME_TO_CODE = {
    india: "IN",

    us: "US",
    usa: "US",
    "united states": "US",
    "united states of america": "US",

    australia: "AU",
    bahrain: "BH",
    belgium: "BE",
    canada: "CA",
    china: "CN",
    denmark: "DK",
    finland: "FI",
    france: "FR",
    germany: "DE",

    "hong kong": "HK",
    "hong kong sar china": "HK",

    italy: "IT",
    japan: "JP",

    korea: "KR",
    "south korea": "KR",
    "republic of korea": "KR",
    "korea, republic of": "KR",

    kuwait: "KW",
    liechtenstein: "LI",

    macau: "MO",
    macao: "MO",
    "macao sar china": "MO",

    malaysia: "MY",
    netherlands: "NL",

    russia: "RU",
    "russian federation": "RU",

    singapore: "SG",
    "south africa": "ZA",
    spain: "ES",
    switzerland: "CH",
    taiwan: "TW",
    thailand: "TH",

    uae: "AE",
    "united arab emirates": "AE",

    uk: "GB",
    gb: "GB",
    britain: "GB",
    "great britain": "GB",
    "united kingdom": "GB",
};

// Returns the supported country for a country name or code, or null.
export const getCurrencyCountryForName = (countryName) => {
    const normalized = String(countryName || "").trim().toLowerCase();

    if (!normalized) return null;

    const upper = normalized.toUpperCase();

    const code =
        COUNTRY_NAME_TO_CODE[normalized] ||
        (COUNTRY_BY_CODE[upper] ? upper : undefined) ||
        Object.values(COUNTRY_BY_CODE).find(
            (item) => item.name.toLowerCase() === normalized
        )?.code;

    return code ? COUNTRY_BY_CODE[code] || null : null;
};

// ============================================================
// SYMBOLS AND LOCALES
// ============================================================

const CURRENCY_SYMBOLS = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
    SGD: "S$",
    AUD: "A$",
    CAD: "C$",
    CHF: "CHF",
    CNY: "¥",
    JPY: "¥",
    KRW: "₩",
    THB: "฿",
    AED: "د.إ",
    BHD: ".د.ب",
    HKD: "HK$",
    KWD: "د.ك",
    MYR: "RM",
    MOP: "MOP$",
    TWD: "NT$",
    DKK: "kr",
    RUB: "₽",
    ZAR: "R",
};

const LOCALE_BY_CURRENCY = {
    INR: "en-IN",
    AUD: "en-AU",
    BHD: "ar-BH",
    EUR: "de-DE",
    CAD: "en-CA",
    CNY: "zh-CN",
    DKK: "da-DK",
    HKD: "zh-HK",
    JPY: "ja-JP",
    KRW: "ko-KR",
    KWD: "ar-KW",
    CHF: "de-CH",
    MOP: "zh-MO",
    MYR: "ms-MY",
    RUB: "ru-RU",
    SGD: "en-SG",
    ZAR: "en-ZA",
    THB: "th-TH",
    TWD: "zh-TW",
    AED: "ar-AE",
    GBP: "en-GB",
    USD: "en-US",
};

// ============================================================
// DELIVERY COUNTRY OF AN ORDER (same lookup as the app's OrderCard)
// ============================================================

export const getOrderDeliveryCountryName = (order) => {
    const addresses = [
        order?.shippingAddress,
        order?.deliveryAddress,
        order?.shippingDetails,
        order?.deliveryDetails,
        order?.address,
        order?.shipping,
        order?.delivery,
        // the checkout also stores the delivery address as the billing address
        order?.billingAddress,
    ];

    for (const address of addresses) {
        if (!address) continue;

        const country =
            typeof address === "string"
                ? address
                : address?.country?.name ??
                  address?.country?.countryName ??
                  address?.country?.value ??
                  address?.country ??
                  address?.countryName ??
                  address?.deliveryCountry ??
                  address?.shippingCountry;

        if (typeof country === "string" && country.trim()) {
            return country.trim();
        }

        if (country && typeof country === "object") {
            const name =
                country?.name ?? country?.countryName ?? country?.label ?? country?.value;

            if (typeof name === "string" && name.trim()) {
                return name.trim();
            }
        }
    }

    return null;
};

// ============================================================
// CHANGES FOR src/helper/currency.js
// ============================================================

// ------------------------------------------------------------
// 1) REPLACE the existing getOrderCurrencyCountry with this one.
//    Same as the app: when the order has no (or an unsupported)
//    delivery country, fall back to the country selected in the
//    header (e.g. AUD) instead of India.
// ------------------------------------------------------------
export const getOrderCurrencyCountry = (order, fallbackCountry = DEFAULT_COUNTRY) => {
    const name = getOrderDeliveryCountryName(order);

    if (!name) return fallbackCountry || DEFAULT_COUNTRY;

    return getCurrencyCountryForName(name) || fallbackCountry || DEFAULT_COUNTRY;
};

// ------------------------------------------------------------
// 2) ADD this below formatOrderAmount.
//    Port of the app's OrderDetailsScreen formatOrderPrice
//    (used for the Order Details page).
// ------------------------------------------------------------

// Indian digit grouping (lakh / crore): 1163586.5 -> "11,63,586.50"
const formatIndianNumber = (value, decimals) => {
    const [intPart, decPart] = Math.abs(value).toFixed(decimals).split(".");

    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);

    const grouped = rest
        ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${lastThree}`
        : lastThree;

    return decPart ? `${grouped}.${decPart}` : grouped;
};

export const formatOrderPrice = (amount, country, exchangeRates) => {
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount)) return "--";

    const currency = country?.currency || "INR";

    let convertedAmount = numericAmount;

    if (currency !== "INR") {
        const rate = exchangeRates?.[currency];

        if (!rate || !Number.isFinite(rate)) return "--";

        convertedAmount = numericAmount * rate;
    }

    const decimalPlaces = currency === "JPY" || currency === "KRW" ? 0 : 2;

    // Indian Rupees: lakh/crore grouping, e.g. "₹ 11,63,586.50"
    if (currency === "INR") {
        const sign = convertedAmount < 0 ? "-" : "";
        return `${sign}₹ ${formatIndianNumber(convertedAmount, decimalPlaces)}`;
    }

    try {
        const formatted = new Intl.NumberFormat("en", {
            style: "currency",
            currency,
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces,
        }).format(convertedAmount);

        // exactly one normal space between the symbol and the amount
        return formatted
            .replace(/\u00a0/g, " ")
            .replace(/^(-?[^\d\s-]+)\s*(?=\d)/, "$1 ");
    } catch (e) {
        return `${currency} ${convertedAmount.toFixed(decimalPlaces)}`;
    }
};

// ============================================================
// FORMATTING (same output as the app's OrderCard)
// ============================================================

// Formats an INR amount in the given country's currency.
// Returns "--" when the amount is invalid or the exchange rate is not loaded yet.
export const formatOrderAmount = (amount, country, exchangeRates) => {
    if (amount === null || amount === undefined || amount === "") {
        amount = 0;
    }

    const numericAmount = typeof amount === "string" ? Number(amount) : amount;

    if (!Number.isFinite(numericAmount)) {
        return "--";
    }

    const currency = country?.currency || "INR";

    let convertedAmount = numericAmount;

    if (currency !== "INR") {
        const rate = exchangeRates?.[currency];

        if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
            return "--";
        }

        convertedAmount = Math.round(numericAmount * rate * 100) / 100;
    }

    const symbol = CURRENCY_SYMBOLS[currency] || currency;
    const locale = LOCALE_BY_CURRENCY[currency] || "en-US";
    const noDecimalCurrency = currency === "JPY" || currency === "KRW";

    try {
        return `${symbol} ${convertedAmount.toLocaleString(locale, {
            minimumFractionDigits: noDecimalCurrency ? 0 : 2,
            maximumFractionDigits: noDecimalCurrency ? 0 : 2,
        })}`;
    } catch (e) {
        return `${symbol} ${convertedAmount.toFixed(noDecimalCurrency ? 0 : 2)}`;
    }
};

// ============================================================
// EXCHANGE RATES (same API and conversion as the app's CurrencyContext)
// ============================================================

const SUPPORTED_CURRENCIES = [
    "INR", "SGD", "THB", "AED", "BHD", "HKD", "KWD", "MYR", "CNY", "JPY",
    "KRW", "MOP", "TWD", "CAD", "USD", "EUR", "DKK", "CHF", "GBP", "AUD",
    "RUB", "ZAR",
];

const EXCHANGE_RATE_API_KEY = process.env.REACT_APP_EXCHANGE_RATE_API_KEY;

// Fetches USD based rates and converts them to INR based rates
// (1 INR = rates[currency] units of that currency).
export const fetchExchangeRates = async () => {
    if (!EXCHANGE_RATE_API_KEY) {
        throw new Error(
            "Exchange rate API key is not configured. Add REACT_APP_EXCHANGE_RATE_API_KEY to your .env file."
        );
    }

    const response = await fetch(
        `https://v6.exchangerate-api.com/v6/${EXCHANGE_RATE_API_KEY}/latest/USD`
    );

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data?.result !== "success") {
        throw new Error(data?.["error-type"] || "Failed to fetch exchange rates.");
    }

    const inrRate = data?.conversion_rates?.INR;

    if (typeof inrRate !== "number" || inrRate <= 0) {
        throw new Error("Invalid INR exchange rate received.");
    }

    const rates = {};

    SUPPORTED_CURRENCIES.forEach((currency) => {
        const usdRate = data?.conversion_rates?.[currency];

        if (typeof usdRate === "number") {
            rates[currency] = usdRate / inrRate;
        }
    });

    rates.INR = 1;

    return rates;
};