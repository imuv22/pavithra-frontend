
import React, { useMemo, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Country, State, City } from "country-state-city";
import {
  parsePhoneNumberFromString,
  getCountryCallingCode,
} from "libphonenumber-js/max";

import styles from "./addAddress.module.css";
import { closeAddressModel } from "../../../Svg";
import {
  addShippingAddressThunk,
  editShippingAddressThunk,
} from "../../../redux/userSlice";
import { useDispatch } from "react-redux";

// Same 29 supported countries as Checkout.
const SUPPORTED_COUNTRY_CODES = [
  "IN", "US", "AU", "BH", "BE", "CA", "CN", "DK", "FI", "FR",
  "DE", "HK", "IT", "JP", "KR", "KW", "LI", "MO", "MY", "NL",
  "RU", "SG", "ZA", "ES", "CH", "TW", "TH", "AE", "GB",
];

// Countries without postal codes.
const NO_POSTAL_CODE = ["AE", "HK", "MO"];

// Country-specific postal code rules.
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

const getCountryIsoCode = (countryValue) => {
  const normalized = String(countryValue || "").trim().toLowerCase();

  if (!normalized) return undefined;

  const country = Country.getAllCountries().find(
    (item) =>
      item.isoCode.toLowerCase() === normalized ||
      item.name.toLowerCase() === normalized
  );

  return country?.isoCode;
};

const getDialCode = (countryValue) => {
  const iso = getCountryIsoCode(countryValue);

  return iso ? "+" + getCountryCallingCode(iso) : "";
};

const validateCountryPhone = (phone, countryValue) => {
  const phoneValue = String(phone || "").trim();
  const countryIsoCode = getCountryIsoCode(countryValue);

  if (!phoneValue || !countryIsoCode) return false;

  const parsed = parsePhoneNumberFromString(phoneValue, {
    defaultCountry: countryIsoCode,
    extract: false,
  });

  return (
    !!parsed &&
    parsed.isValid() &&
    parsed.country === countryIsoCode
  );
};

const getAddressName = (...values) => {
  const value = values.find(
    (item) =>
      item !== undefined &&
      item !== null &&
      String(item).trim() !== ""
  );

  return String(value ?? "").trim();
};

const normalizeAddress = (address = {}) => ({
  firstName: getAddressName(
    address.firstName,
    address.first_name,
    address.firstname
  ),
  lastName: getAddressName(
    address.lastName,
    address.last_name,
    address.lastname
  ),
  country: String(address.country || "").trim(),
  streetAddress: String(address.streetAddress || "").trim(),
  unit: String(address.unit || "").trim(),
  city: String(address.city || "").trim(),
  state: String(address.state || "").trim(),
  pincode: String(
    address.pincode ?? address.pinCode ?? ""
  ).trim(),
  phone: String(address.phone || "").trim(),
  email: String(address.email || "").trim(),
  landmark: String(address.landmark || "").trim(),
  addressId: address.addressId || address._id || "",
});

const AddAddress = ({ onClose, data, from }) => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);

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

  const initialValues = useMemo(() => {
    const address = normalizeAddress(data || {});
    const country = address.country || "India";
    const dial = getDialCode(country);

    let phone = address.phone;

    if (dial && !phone.startsWith("+")) {
      phone = dial + " " + phone;
    }

    return {
      ...address,
      country,
      phone: phone || (dial ? dial + " " : ""),
    };
  }, [data]);

  const validationSchema = Yup.object().shape({
    firstName: Yup.string()
      .transform((value) => String(value ?? "").trim())
      .required("First name is required"),

    lastName: Yup.string()
      .transform((value) => String(value ?? "").trim())
      .required("Last name is required"),

    country: Yup.string()
      .trim()
      .required("Country is required"),

    streetAddress: Yup.string()
      .transform((value) => String(value ?? "").trim())
      .required("Address Line 1 is required"),

    unit: Yup.string(),

    email: Yup.string()
      .trim()
      .email("Invalid email format")
      .required("Email is required"),

    city: Yup.string()
      .trim()
      .required("City is required"),

    state: Yup.string()
      .trim()
      .required("State is required"),

    pincode: Yup.string()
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
          message: "Enter valid postal code",
        });
      }),

    phone: Yup.string()
      .trim()
      .required("Phone number is required")
      .test(
        "valid-country-phone",
        "Enter a valid phone number",
        function (value) {
          return validateCountryPhone(
            value,
            this.parent?.country
          );
        }
      ),
  });

  const formik = useFormik({
    initialValues,
    enableReinitialize: true,
    validationSchema,

    validateOnBlur: true,
    validateOnChange: false,

    onSubmit: async (values) => {
      setLoading(true);

      try {
        const finalValues = normalizeAddress(values);

        const status =
          from === "add"
            ? await dispatch(
                addShippingAddressThunk(finalValues)
              )
            : await dispatch(
                editShippingAddressThunk(finalValues)
              );

        if (status.payload === 200) {
          onClose();
        }
      } catch (error) {
        console.log("Address save error:", error);
      } finally {
        setLoading(false);
      }
    },
  });

  const {
    values,
    errors,
    touched,
    handleChange,
    handleBlur,
    setFieldValue,
    setFieldTouched,
    handleSubmit,
  } = formik;

  const billingStates = useMemo(() => {
    if (!values.country) return [];

    const countryCode = getCountryIsoCode(values.country);

    if (!countryCode) return [];

    return State.getStatesOfCountry(countryCode).map(
      (state) => ({
        label: state.name,
        value: state.isoCode,
      })
    );
  }, [values.country]);

  const billingCities = useMemo(() => {
    if (!values.state || !values.country) return [];

    const countryCode = getCountryIsoCode(values.country);

    const stateObj = State.getStatesOfCountry(
      countryCode
    ).find((state) => state.name === values.state);

    if (!stateObj) return [];

    return City.getCitiesOfState(
      countryCode,
      stateObj.isoCode
    ).map((city) => ({
      label: city.name,
      value: city.name,
    }));
  }, [values.country, values.state]);

  const handleFormChange = (e) => {
    const { name } = e.target;
    let { value } = e.target;

    if (name === "phone") {
      value = value.replace(/[^\d+\s()-]/g, "");

      const dial = getDialCode(values.country);

      if (dial && !value.startsWith(dial)) {
        value =
          dial +
          " " +
          (value.startsWith("+")
            ? ""
            : value);
      }
    }

    if (name === "pincode") {
      value = value
        .toUpperCase()
        .replace(/[^A-Z0-9 -]/g, "");
    }

    setFieldValue(name, value);

    if (touched[name]) {
      setFieldTouched(name, true, true);
    }
  };

  const handleBillingCountryChange = (e) => {
    const selectedCountry = countries.find(
      (country) => country.value === e.target.value
    );

    const country = selectedCountry?.fullName || "";

    setFieldValue("country", country);
    setFieldValue("state", "");
    setFieldValue("city", "");
    setFieldValue("pincode", "");

    const oldDial = getDialCode(values.country);

    const digits =
      oldDial && values.phone.startsWith(oldDial)
        ? values.phone.slice(oldDial.length).trim()
        : values.phone.replace(/^\+\d*\s*/, "");

    const newDial = getDialCode(country);

    setFieldValue(
      "phone",
      newDial ? newDial + " " + digits : digits
    );

    [
      "country",
      "state",
      "city",
      "phone",
      "pincode",
    ].forEach((field) => setFieldTouched(field, false));
  };

  const handleBillingStateChange = (e) => {
    const selectedState = billingStates.find(
      (state) => state.value === e.target.value
    );

    setFieldValue("state", selectedState?.label || "");
    setFieldValue("city", "");

    setFieldTouched("state", false);
    setFieldTouched("city", false);
  };

  const handleBillingCityChange = (e) => {
    const selectedCity = billingCities.find(
      (city) => city.value === e.target.value
    );

    setFieldValue("city", selectedCity?.label || "");
    setFieldTouched("city", false);
  };

  const countryCode = getCountryIsoCode(values.country);
  const postalRule = POSTAL_CODE_RULES[countryCode];
  const noPostalCode = NO_POSTAL_CODE.includes(countryCode);

  return (
    <div className={styles.popupOverlay}>
      <div className={styles.popupContent}>
        <button
          type="button"
          className={styles.popupcloseButton}
          onClick={onClose}
        >
          {closeAddressModel()}
        </button>

        <div className={styles.popuptitle}>
          {from === "add" ? "Add New Address" : "Edit Address"}
        </div>

        <form
          className={styles.qrForm}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className={styles.hrLine}></div>

          <div className={styles.qrForminputMain}>
            {/* First and Last Name */}
            <div className={styles.loginFormRow1}>
              <div className={styles.loginInputGroup2}>
                <label>First Name*</label>

                <input
                  type="text"
                  name="firstName"
                  placeholder="Enter first name"
                  value={values.firstName}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />

                {errors.firstName && touched.firstName && (
                  <div className={styles.error}>
                    {errors.firstName}
                  </div>
                )}
              </div>

              <div className={styles.loginInputGroup2}>
                <label>Last Name*</label>

                <input
                  type="text"
                  name="lastName"
                  placeholder="Enter last name"
                  value={values.lastName}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />

                {errors.lastName && touched.lastName && (
                  <div className={styles.error}>
                    {errors.lastName}
                  </div>
                )}
              </div>
            </div>

            {/* Phone and Email */}
            <div className={styles.loginFormRow1}>
              <div className={styles.loginInputGroup2}>
                <label>Phone*</label>

                <input
                  type="tel"
                  name="phone"
                  placeholder="Enter phone number"
                  value={values.phone}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  autoComplete="tel"
                  style={{ color: "#1a1a1a" }}
                />

                {errors.phone && touched.phone && (
                  <div className={styles.error}>
                    {errors.phone}
                  </div>
                )}
              </div>

              <div className={styles.loginInputGroup2}>
                <label>Email*</label>

                <input
                  type="email"
                  name="email"
                  placeholder="Enter Email"
                  value={values.email}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />

                {errors.email && touched.email && (
                  <div className={styles.error}>
                    {errors.email}
                  </div>
                )}
              </div>
            </div>

            {/* Address Lines */}
            <div className={styles.loginFormRow1}>
              <div className={styles.loginInputGroup2}>
                <label>Address Line 1 *</label>

                <input
                  type="text"
                  name="streetAddress"
                  placeholder="House/Flat No., Building Name"
                  value={values.streetAddress}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />

                {errors.streetAddress &&
                  touched.streetAddress && (
                    <div className={styles.error}>
                      {errors.streetAddress}
                    </div>
                  )}
              </div>

              <div className={styles.loginInputGroup2}>
                <label>Address Line 2</label>

                <input
                  type="text"
                  name="unit"
                  placeholder="Street Name, Locality"
                  value={values.unit}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />
              </div>
            </div>

            {/* Landmark and Country */}
            <div className={styles.loginFormRow2}>
              <div className={styles.loginInputGroup2}>
                <label>Landmark</label>

                <input
                  type="text"
                  name="landmark"
                  placeholder="Enter Landmark"
                  value={values.landmark}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  style={{ color: "#1a1a1a" }}
                />
              </div>

              <div className={styles.loginInputGroup2}>
                <label>Country / Region*</label>

                <select
                  name="country"
                  className={styles.selectField}
                  value={
                    countries.find(
                      (country) =>
                        country.label === values.country
                    )?.value || ""
                  }
                  onChange={handleBillingCountryChange}
                  onBlur={handleBlur}
                >
                  <option value="">Select</option>

                  {countries.map((country) => (
                    <option
                      key={country.value}
                      value={country.value}
                    >
                      {country.label}
                    </option>
                  ))}
                </select>

                {errors.country && touched.country && (
                  <div className={styles.error}>
                    {errors.country}
                  </div>
                )}
              </div>
            </div>

            {/* State and Postal Code */}
            <div className={styles.loginFormRow2}>
              <div className={styles.loginInputGroup}>
                <label>State*</label>

                <select
                  name="state"
                  className={styles.selectField}
                  value={
                    billingStates.find(
                      (state) => state.label === values.state
                    )?.value || ""
                  }
                  onChange={handleBillingStateChange}
                  onBlur={handleBlur}
                  disabled={!values.country}
                >
                  <option value="">Select State</option>

                  {billingStates.map((state) => (
                    <option
                      key={state.value}
                      value={state.value}
                    >
                      {state.label}
                    </option>
                  ))}
                </select>

                {errors.state && touched.state && (
                  <div className={styles.error}>
                    {errors.state}
                  </div>
                )}
              </div>

              <div className={styles.loginInputGroup}>
                <label>
                  {noPostalCode ? "Zip (optional)" : "Zip*"}
                </label>

                <input
                  type="text"
                  name="pincode"
                  placeholder={postalRule?.[1] || "Postal code"}
                  value={values.pincode}
                  onChange={handleFormChange}
                  onBlur={handleBlur}
                  maxLength={10}
                  style={{ color: "#1a1a1a" }}
                />

                {errors.pincode && touched.pincode && (
                  <div className={styles.error}>
                    {errors.pincode}
                  </div>
                )}
              </div>

              {/* City */}
              <div className={styles.loginInputGroup}>
                <label>City*</label>

                <select
                  name="city"
                  className={styles.selectField}
                  value={
                    billingCities.find(
                      (city) => city.label === values.city
                    )?.value || ""
                  }
                  onChange={handleBillingCityChange}
                  onBlur={handleBlur}
                  disabled={!values.state || !values.country}
                >
                  <option value="">Select City</option>

                  {billingCities.map((city) => (
                    <option
                      key={city.value}
                      value={city.value}
                    >
                      {city.label}
                    </option>
                  ))}
                </select>

                {errors.city && touched.city && (
                  <div className={styles.error}>
                    {errors.city}
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              className={styles.savechanges}
              disabled={loading}
            >
              {loading ? "Please wait..." : "Save Address"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddAddress;
