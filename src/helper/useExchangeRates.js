/**
 * src/helper/useExchangeRates.js
 *
 * Loads the exchange rates the same way the app's CurrencyProvider does:
 *  - the cached rates are used immediately (localStorage)
 *  - fresh rates are fetched in the background and the cache is updated
 *  - rates are refreshed every hour while a page that uses this hook is open
 *  - one request is shared between all components that use the hook
 */
import { useEffect, useState } from "react";
import { fetchExchangeRates } from "./currency";

const RATES_CACHE_KEY = "exchangeRatesCache";
const REFRESH_INTERVAL = 60 * 60 * 1000; // 1 hour

const readCache = () => {
    try {
        const raw = localStorage.getItem(RATES_CACHE_KEY);
        const cached = raw ? JSON.parse(raw) : null;

        return cached && typeof cached === "object" ? cached : {};
    } catch (e) {
        return {};
    }
};

const writeCache = (rates) => {
    try {
        localStorage.setItem(RATES_CACHE_KEY, JSON.stringify(rates));
    } catch (e) {
        /* ignore */
    }
};

// Shared between every component that uses the hook.
let memoryRates = readCache();
let lastFetchedAt = 0;
let inflight = null;
const subscribers = new Set();

const loadRates = (force = false) => {
    if (inflight) return inflight;

    const fresh =
        Object.keys(memoryRates).length > 0 &&
        Date.now() - lastFetchedAt < REFRESH_INTERVAL;

    if (fresh && !force) return Promise.resolve(memoryRates);

    inflight = fetchExchangeRates()
        .then((rates) => {
            memoryRates = rates;
            lastFetchedAt = Date.now();
            writeCache(rates);
            subscribers.forEach((notify) => notify(rates));
            return rates;
        })
        .finally(() => {
            inflight = null;
        });

    return inflight;
};

const useExchangeRates = () => {
    const [exchangeRates, setExchangeRates] = useState(memoryRates);
    const [loading, setLoading] = useState(Object.keys(memoryRates).length === 0);
    const [error, setError] = useState(null);

    useEffect(() => {
        let active = true;

        const onUpdate = (rates) => {
            if (active) setExchangeRates(rates);
        };

        subscribers.add(onUpdate);

        const refresh = (force) =>
            loadRates(force)
                .then((rates) => {
                    if (!active) return;
                    setExchangeRates(rates);
                    setError(null);
                })
                .catch((err) => {
                    console.error("[CURRENCY] Error fetching exchange rates:", err);
                    if (active) setError(err?.message || "Failed to fetch exchange rates.");
                })
                .finally(() => {
                    if (active) setLoading(false);
                });

        refresh(false);

        const interval = setInterval(() => refresh(true), REFRESH_INTERVAL);

        return () => {
            active = false;
            subscribers.delete(onUpdate);
            clearInterval(interval);
        };
    }, []);

    return { exchangeRates, loading, error };
};

export default useExchangeRates;