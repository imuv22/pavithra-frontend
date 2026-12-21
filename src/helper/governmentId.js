/**
 * src/helper/governmentId.js
 *
 * Web version of the PAN / government ID checks in the app's PanScreen.tsx:
 *  - country-wise ID number rules
 *  - reading the text of the uploaded image (OCR, several rotations + image clean-up)
 *  - checking that the typed number appears on the uploaded document
 *  - rejecting documents that clearly belong to another country
 *
 * Needs:  npm install tesseract.js@5
 */
import { createWorker } from "tesseract.js";

// ============================================================
// COUNTRY-WISE ID NUMBER RULES
// ============================================================

const US_RULE = { key: "US", regex: /^[A-Z0-9]{3,30}$/, maxLength: 30, example: "1234567" };
const UK_RULE = { key: "UK", regex: /^[A-Z0-9]{16}$/, maxLength: 16, example: "MORGA657054SM9IJ" };
const CA_RULE = { key: "CA", regex: /^[A-Z0-9]{5,20}$/, maxLength: 20, example: "A12345678901234" };
const AU_RULE = { key: "AU", regex: /^[A-Z0-9]{6,20}$/, maxLength: 20, example: "12345678" };
const SG_RULE = { key: "SG", regex: /^[STFGM]\d{7}[A-Z]$/, maxLength: 9, example: "S1234567D" };

const DL_RULES = {
    "united states": US_RULE,
    usa: US_RULE,
    us: US_RULE,
    "united kingdom": UK_RULE,
    uk: UK_RULE,
    gb: UK_RULE,
    canada: CA_RULE,
    ca: CA_RULE,
    australia: AU_RULE,
    au: AU_RULE,
    singapore: SG_RULE,
    sg: SG_RULE,
};

const DEFAULT_DL_RULE = {
    key: "OTHER",
    regex: /^[A-Z0-9][A-Z0-9]{2,29}$/,
    maxLength: 30,
    example: "AB1234567",
};

// Accepts a country name/code string, or a country object
// ({ name, code, iso2, isoCode, countryCode }).
export const getDlRule = (country) => {
    const candidates =
        typeof country === "string"
            ? [country]
            : [
                  country?.name,
                  country?.code,
                  country?.iso2,
                  country?.isoCode,
                  country?.countryCode,
              ].filter((x) => typeof x === "string");

    for (const candidate of candidates) {
        const rule = DL_RULES[candidate.trim().toLowerCase()];
        if (rule) return rule;
    }

    return DEFAULT_DL_RULE;
};

export const cleanDl = (value) =>
    String(value || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();

export const isValidPan = (value) =>
    /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(value || ""));

// ============================================================
// WRONG-COUNTRY DOCUMENT DETECTION
//
// A blocklist is used instead of an allowlist: OCR can miss keywords on a bad
// photo, so requiring them would reject genuine IDs. Only documents that are
// clearly from another country are rejected.
// ============================================================

const FOREIGN_DOC_PATTERNS = [
    // United States
    {
        label: "US Social Security card",
        country: "US",
        regex: /SOCIAL\s*SECURITY/i,
    },
    {
        label: "US ID (driver license / state ID / passport)",
        country: "US",
        regex:
            /DRIVER'?S?\s*LICEN[S5]E|IDENTIFICATION\s*CARD|UNITED\s*STATES|U\.?\s?S\.?\s?A\b|\bUSA\b|DEPARTMENT\s*OF\s*MOTOR\s*VEHICLES?|\bDMV\b|MOTOR\s*VEHICLE|REAL\s*ID|ORGAN\s*DONOR|\bVETERAN\b|\bENDORSEMENTS?\b|\bRESTRICTIONS?\b/i,
    },
    {
        label: "US state ID",
        country: "US",
        regex:
            /\b(ALABAMA|ALASKA|ARIZONA|ARKANSAS|CALIFORNIA|COLORADO|CONNECTICUT|DELAWARE|FLORIDA|HAWAII|IDAHO|ILLINOIS|IOWA|KANSAS|KENTUCKY|LOUISIANA|MAINE|MARYLAND|MASSACHUSETTS|MICHIGAN|MINNESOTA|MISSISSIPPI|MISSOURI|MONTANA|NEBRASKA|NEVADA|NEW\s*HAMPSHIRE|NEW\s*JERSEY|NEW\s*MEXICO|NEW\s*YORK|NORTH\s*CAROLINA|NORTH\s*DAKOTA|OHIO|OKLAHOMA|OREGON|PENNSYLVANIA|RHODE\s*ISLAND|SOUTH\s*CAROLINA|SOUTH\s*DAKOTA|TENNESSEE|TEXAS|UTAH|VERMONT|WISCONSIN|WYOMING)\b/i,
    },

    // India
    {
        label: "Indian Aadhaar card",
        country: "IN",
        regex: /AADHAA?R|UNIQUE\s*IDENTIFICATION\s*AUTHORITY|GOVERNMENT\s*OF\s*INDIA/i,
    },
    {
        label: "Indian PAN card",
        country: "IN",
        regex: /INCOME\s*TAX\s*DEPARTMENT/i,
    },

    // Singapore
    {
        label: "Singapore ID",
        country: "SG",
        regex: /REPUBLIC\s*OF\s*SINGAPORE|SINGAPORE\s*POLICE\s*FORCE|LAND\s*TRANSPORT\s*AUTHORITY/i,
    },

    // United Kingdom
    {
        label: "UK driving licence",
        country: "UK",
        regex: /\bDVLA\b|DRIVER\s*(AND|&)\s*VEHICLE\s*LICENSING/i,
    },

    // Canada
    {
        label: "Canadian ID",
        country: "CA",
        regex: /GOVERNMENT\s*OF\s*CANADA|SERVICE\s*ONTARIO|SOCIAL\s*INSURANCE\s*NUMBER/i,
    },

    // Australia
    {
        label: "Australian ID",
        country: "AU",
        regex: /AUSTRALIAN\s*GOVERNMENT|COMMONWEALTH\s*OF\s*AUSTRALIA|SERVICE\s*NSW|VICROADS|TRANSPORT\s*FOR\s*NSW/i,
    },
];

// Returns the first pattern that matches a document from a different country
// than the selected one, or undefined.
export const detectForeignDoc = (ocrText, selectedCountryKey) =>
    FOREIGN_DOC_PATTERNS.find(
        (pattern) => pattern.country !== selectedCountryKey && pattern.regex.test(ocrText)
    );

// ============================================================
// OCR NORMALIZATION AND MATCHING
// Dashes, spaces, line breaks and other symbols are ignored.
// ============================================================

// "$" is a very common OCR misreading of "S" (e.g. Singapore IDs start with S),
// so it is mapped to "S" before the other symbols are removed.
const normalizeForMatch = (value) =>
    String(value || "")
        .replace(/[$§]/g, "S")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");

const digitsOnly = (value) => String(value || "").replace(/\D/g, "");

// Typed values shorter than this are treated as "incomplete".
const MIN_ID_LENGTH = 6;

const OCR_CONFUSABLE_PAIRS = {
    O: ["0"],
    0: ["O"],
    I: ["1"],
    1: ["I", "L"],
    L: ["1"],
    S: ["5"],
    5: ["S"],
    B: ["8"],
    8: ["B"],
    Z: ["2"],
    2: ["Z"],
    G: ["6"],
    6: ["G"],
    T: ["7"],
    7: ["T"],
};

const charactersMatch = (a, b) => {
    if (a === b) return true;
    return (
        OCR_CONFUSABLE_PAIRS[a]?.includes(b) === true ||
        OCR_CONFUSABLE_PAIRS[b]?.includes(a) === true
    );
};

const fuzzyExactMatch = (ocrValue, typedValue) => {
    const ocr = normalizeForMatch(ocrValue);
    const typed = normalizeForMatch(typedValue);

    if (!ocr || !typed || ocr.length !== typed.length) return false;

    return [...typed].every((character, index) => charactersMatch(ocr[index], character));
};

// OCR may return an ID in different formats
// (S1234567D, S1234 567D, S1234-567D, 171-76-8153 ...).
// Extract complete lines and joined neighbouring tokens.
const getOcrCandidates = (ocrText) => {
    const found = new Set();

    String(ocrText || "")
        .split(/\r?\n/)
        .forEach((line) => {
            const normalizedLine = normalizeForMatch(line);
            if (normalizedLine) found.add(normalizedLine);

            const tokens = line
                .split(/[\s:|]+/)
                .map((token) => normalizeForMatch(token))
                .filter(Boolean);

            for (let i = 0; i < tokens.length; i++) {
                let joined = "";

                for (let j = i; j < Math.min(tokens.length, i + 12); j++) {
                    joined += tokens[j];
                    if (joined) found.add(joined);
                }
            }
        });

    // Also consider the complete OCR output without line breaks.
    const completeText = normalizeForMatch(ocrText);
    if (completeText) found.add(completeText);

    return Array.from(found);
};

// Used for the PAN number (and as a fallback for the government ID).
export const ocrContainsNumber = (ocrText, typedNumber) => {
    const needle = normalizeForMatch(typedNumber);
    if (!needle) return false;

    return getOcrCandidates(ocrText).some((candidate) => {
        if (candidate === needle) return true;

        // The number may appear within a larger OCR line.
        for (let i = 0; i <= candidate.length - needle.length; i++) {
            if (fuzzyExactMatch(candidate.substring(i, i + needle.length), needle)) {
                return true;
            }
        }

        return false;
    });
};

// Returns "match" | "incomplete" | "mismatch"
export const getDlMatchState = (ocrText, typedNumber) => {
    // "171-76-8153" -> "171768153"
    const typed = normalizeForMatch(typedNumber);

    if (!typed) return "mismatch";

    const isNumericId = /^\d+$/.test(typed);

    // Numeric ID: keep only digits from the OCR text, so dashes, spaces, line
    // breaks and stray letters are all ignored. Alphanumeric ID: strip only
    // the separators.
    const haystack = isNumericId ? digitsOnly(ocrText) : normalizeForMatch(ocrText);

    // Too short to verify reliably.
    if (typed.length < MIN_ID_LENGTH) {
        return haystack.includes(typed) ? "incomplete" : "mismatch";
    }

    // Exact containment after normalization.
    if (haystack.includes(typed)) return "match";

    // Fallback: tolerate known OCR confusions (O/0, S/5, B/8 ...).
    if (ocrContainsNumber(ocrText, typed)) return "match";

    return "mismatch";
};

// ============================================================
// READ TEXT FROM IMAGE
//
// Small or low-resolution photos (like an ID card shown at 300px wide) are
// unreadable for OCR unless they are enlarged first, so every image is scaled
// to a working size, cleaned up (grayscale + contrast, or black and white) and
// read in several passes. The text of all passes is combined, so the matcher
// can find the number in whichever pass read it correctly.
// ============================================================

const OCR_TARGET_SIDE = 1800; // working size of the longest side
const OCR_MAX_UPSCALE = 4; // never enlarge more than 4x
const OCR_MAX_PIXELS = 6000000;

// rotation: degrees. mode: "color" | "gray" | "binary". psm: tesseract page mode
// (3 = automatic, 11 = sparse text, which suits cards with scattered fields).
const OCR_PASSES = [
    { rotation: 0, mode: "gray", psm: "11" },
    { rotation: 0, mode: "color", psm: "3" },
    { rotation: 0, mode: "binary", psm: "11" },
    { rotation: 90, mode: "gray", psm: "11" },
    { rotation: 270, mode: "gray", psm: "11" },
    { rotation: 180, mode: "gray", psm: "11" },
];

const loadImage = (url) =>
    new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not load the image."));
        img.src = url;
    });

// Draw the image scaled to the working size and rotated.
const drawScaled = (img, rotation) => {
    const longest = Math.max(img.width, img.height);
    const scale = Math.min(OCR_MAX_UPSCALE, OCR_TARGET_SIDE / longest);

    let w = Math.max(1, Math.round(img.width * scale));
    let h = Math.max(1, Math.round(img.height * scale));

    if (w * h > OCR_MAX_PIXELS) {
        const k = Math.sqrt(OCR_MAX_PIXELS / (w * h));
        w = Math.max(1, Math.round(w * k));
        h = Math.max(1, Math.round(h * k));
    }

    const swap = rotation === 90 || rotation === 270;

    const canvas = document.createElement("canvas");
    canvas.width = swap ? h : w;
    canvas.height = swap ? w : h;

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);

    return canvas;
};

// Grayscale + contrast stretch (mode "gray"), optionally followed by an Otsu
// black-and-white threshold (mode "binary").
const enhanceCanvas = (canvas, mode) => {
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    const total = width * height;

    const gray = new Uint8ClampedArray(total);
    const histogram = new Array(256).fill(0);

    for (let p = 0, i = 0; p < total; p++, i += 4) {
        const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        gray[p] = g;
        histogram[g]++;
    }

    // Stretch between the 2nd and 98th percentile
    let low = 0;
    let high = 255;
    let cumulative = 0;

    for (let v = 0; v < 256; v++) {
        cumulative += histogram[v];
        if (cumulative >= total * 0.02) {
            low = v;
            break;
        }
    }

    cumulative = 0;

    for (let v = 0; v < 256; v++) {
        cumulative += histogram[v];
        if (cumulative >= total * 0.98) {
            high = v;
            break;
        }
    }

    const range = Math.max(1, high - low);
    const stretchedHistogram = new Array(256).fill(0);

    for (let p = 0; p < total; p++) {
        const s = Math.min(255, Math.max(0, Math.round(((gray[p] - low) * 255) / range)));
        gray[p] = s;
        stretchedHistogram[s]++;
    }

    let threshold = -1;

    if (mode === "binary") {
        // Otsu's method
        let sumAll = 0;
        for (let v = 0; v < 256; v++) sumAll += v * stretchedHistogram[v];

        let sumBackground = 0;
        let weightBackground = 0;
        let bestVariance = -1;
        threshold = 128;

        for (let v = 0; v < 256; v++) {
            weightBackground += stretchedHistogram[v];
            if (weightBackground === 0) continue;

            const weightForeground = total - weightBackground;
            if (weightForeground === 0) break;

            sumBackground += v * stretchedHistogram[v];

            const meanBackground = sumBackground / weightBackground;
            const meanForeground = (sumAll - sumBackground) / weightForeground;
            const variance =
                weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;

            if (variance > bestVariance) {
                bestVariance = variance;
                threshold = v;
            }
        }
    }

    for (let p = 0, i = 0; p < total; p++, i += 4) {
        const value = threshold >= 0 ? (gray[p] > threshold ? 255 : 0) : gray[p];
        data[i] = value;
        data[i + 1] = value;
        data[i + 2] = value;
        data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
};

// Returns the combined text of all passes ("" when nothing could be read).
export const readTextFromImage = async (file) => {
    const url = URL.createObjectURL(file);
    let worker;

    try {
        const img = await loadImage(url);
        worker = await createWorker("eng");

        const texts = [];
        let currentPsm = "";

        for (const pass of OCR_PASSES) {
            try {
                if (pass.psm !== currentPsm) {
                    await worker.setParameters({
                        tessedit_pageseg_mode: pass.psm,
                        user_defined_dpi: "300",
                    });
                    currentPsm = pass.psm;
                }

                let canvas = drawScaled(img, pass.rotation);

                if (pass.mode !== "color") {
                    canvas = enhanceCanvas(canvas, pass.mode);
                }

                const { data } = await worker.recognize(canvas);

                console.log(
                    `[DOCUMENT OCR] rotation ${pass.rotation} / ${pass.mode} / psm ${pass.psm}:`,
                    data?.text
                );

                if (data?.text) texts.push(data.text);
            } catch (error) {
                console.log("[OCR PASS ERROR]", pass, error);
            }
        }

        return texts.join("\n");
    } catch (error) {
        console.log("[DOCUMENT OCR ERROR]", error);
        return "";
    } finally {
        URL.revokeObjectURL(url);
        if (worker) {
            try {
                await worker.terminate();
            } catch (e) {
                /* ignore */
            }
        }
    }
};