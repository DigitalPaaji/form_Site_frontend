"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { base_url } from "@/components/utils";
import {
  FiAlertCircle,
  FiArrowRight,
  FiCalendar,
  FiCheck,
  FiCreditCard,
  FiPackage,
  FiRefreshCw,
  FiShield,
  FiX,
} from "react-icons/fi";
import { AiFillWallet } from "react-icons/ai";
import { addclient } from "@/components/store/clientsSlice";

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

// discount = percent off the monthly price for that duration.
// Keep these identical on the server, which must calculate the real price.
const DURATIONS = [
  { months: 1, label: "1 month", discount: 0 },
  { months: 3, label: "3 months", discount: 0 },
  { months: 6, label: "6 months", discount: 0 },
  { months: 12, label: "12 months", discount: 0 },
];

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const unlimited = (n) => (Number(n) === -1 ? "Unlimited" : n);

const formatDate = (date) => {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Adds whole months and clamps the day (31 Jan + 1 month = 28/29 Feb).
const addMonths = (from, count) => {
  const date = new Date(from);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + count);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return date;
};

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const Modal = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-gray-900 sm:rounded-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <FiX size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

const Row = ({ label, value, strong, danger }) => (
  <div className="flex items-center justify-between py-2 text-sm">
    <span className={danger ? "font-semibold text-red-600" : "text-gray-500 dark:text-gray-400"}>
      {label}
    </span>
    <span
      className={`${strong ? "text-base font-bold" : "font-semibold"} ${
        danger ? "text-red-600" : "text-gray-900 dark:text-white"
      }`}
    >
      {value}
    </span>
  </div>
);

const Skeleton = () => (
  <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
    {[0, 1, 2].map((i) => (
      <div
        key={i}
        className="h-96 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
      />
    ))}
  </div>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const Page = () => {
  const router = useRouter();
  const { client } = useSelector((state) => state.client);
  const dispatch = useDispatch()
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [months, setMonths] = useState(1);
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null); // "recharge" | "confirm" | null
  const [purchasing, setPurchasing] = useState(false);
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }

  const wallet = Number(client?.wallet_amount || 0);
  const currentPackage = client?.selectPackage;
  const currentExpiry = client?.expiredDate ? new Date(client.expiredDate) : null;
  const isExpired = !!currentExpiry && currentExpiry < new Date();
  const hasActivePlan = !!currentPackage && !isExpired;

  const duration = DURATIONS.find((d) => d.months === months) || DURATIONS[0];

  const fetchPackages = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await axios.get(`${base_url}/auth/getpackages`);
      if (data.success) {
        setPackages(data.packages || []);
      } else {
        setError(data.message || "Could not load packages.");
      }
    } catch (err) {
      console.error(err);
      setError("Could not load packages. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  // Auto-dismiss notices.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const getPrices = useCallback(
    (pkg) => {
      const monthly = Number(pkg.price || 0);
      const full = monthly * months;
      const total = Math.round(full * (1 - duration.discount / 100));
      return { monthly, full, total, saved: full - total };
    },
    [months, duration.discount]
  );

  // Same plan still active -> extend from current expiry. Otherwise start today.
  // The server must repeat this calculation; this is only a preview.
  const previewExpiry = useCallback(
    (pkg) => {
      const sameActive = hasActivePlan && currentPackage?._id === pkg?._id;
      return addMonths(sameActive ? currentExpiry : new Date(), months);
    },
    [hasActivePlan, currentPackage, currentExpiry, months]
  );

  const closeModal = useCallback(() => {
    if (!purchasing) setModal(null);
  }, [purchasing]);

  const handleSelect = (pkg) => {
    setSelected(pkg);
    setModal(getPrices(pkg).total > wallet ? "recharge" : "confirm");
  };

  const handlePurchase = async () => {
    if (!selected || purchasing) return;

    const { total } = getPrices(selected);
    if (wallet < total) {
      setModal("recharge");
      return;
    }

    try {
      setPurchasing(true);

 
      const { data } = await axios.post(`${base_url}/auth/purchasepackage`, {
        packageId: selected._id,
        months,
      });

      if (!data.success) throw new Error(data.message || "Purchase failed.");

      setModal(null);
      setNotice({ type: "success", text: `${selected.title} is now active.` });
     dispatch(addclient(data.formAdmin))
      
      router.refresh();
    } catch (err) {
      console.error(err);
      setModal(null);
      setNotice({
        type: "error",
        text: err?.response?.data?.message || err.message || "Purchase failed. You were not charged.",
      });
    } finally {
      setPurchasing(false);
    }
  };

  const actionLabel = (pkg) => {
    if (!currentPackage) return "Choose plan";
    if (currentPackage._id === pkg._id) return isExpired ? "Renew plan" : "Extend plan";
    return Number(pkg.price) > Number(currentPackage.price) ? "Upgrade" : "Switch plan";
  };

  const shortfall = useMemo(
    () => (selected ? Math.max(0, getPrices(selected).total - wallet) : 0),
    [selected, getPrices, wallet]
  );

  return (
    <div className="h-screen overflow-auto bg-gray-50 px-4 py-8 dark:bg-gray-950 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">
        
        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
              notice.type === "success"
                ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
                : "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            }`}
          >
            <span className="flex items-center gap-2">
              {notice.type === "success" ? <FiCheck /> : <FiAlertCircle />}
              {notice.text}
            </span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss">
              <FiX />
            </button>
          </div>
        )}

       
        <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
              Choose your plan
            </h1>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Pay from your wallet. Your plan starts as soon as the payment goes through.
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <AiFillWallet size={24} />
            </div>
            <div className="pr-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">Wallet balance</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{rupees(wallet)}</p>
            </div>
            <button
              onClick={() => router.push("/recharge")}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              Add money
            </button>
          </div>
        </div>

  
        {currentPackage && (
          <div
            className={`mb-9 flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
              isExpired
                ? "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
                : "border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30"
            }`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`rounded-xl p-3 text-white ${isExpired ? "bg-red-600" : "bg-blue-600"}`}
              >
                <FiPackage size={24} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  {isExpired ? "Your plan has expired" : "Your current plan"}
                </p>
                <h2 className="text-xl font-bold capitalize text-gray-900 dark:text-white">
                  {currentPackage.title}
                </h2>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {unlimited(currentPackage.formLimit)} forms, {unlimited(currentPackage.fields)} fields per form
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white px-4 py-3 dark:bg-gray-900">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isExpired ? "Expired on" : "Valid until"}
              </p>
              <p className="mt-1 flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                <FiCalendar className={isExpired ? "text-red-500" : "text-blue-500"} />
                {formatDate(client?.expiredDate)}
              </p>
            </div>
          </div>
        )}

        
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Plans</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Pick how long you want to pay for.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Plan duration"
            className="inline-flex rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-800 dark:bg-gray-900"
          >
            {DURATIONS.map((d) => {
              const active = d.months === months;
              return (
                <button
                  key={d.months}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMonths(d.months)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    active
                      ? "bg-blue-600 text-white shadow"
                      : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                  }`}
                >
                  {d.months === 12 ? "1 year" : d.label}
                  {d.discount > 0 && (
                    <span className={`ml-1.5 text-xs ${active ? "text-blue-100" : "text-green-600"}`}>
                      -{d.discount}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        
        {loading ? (
          <Skeleton />
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white py-14 text-center dark:border-red-900 dark:bg-gray-900">
            <FiAlertCircle className="mx-auto text-4xl text-red-500" />
            <p className="mt-3 font-semibold text-gray-800 dark:text-gray-200">{error}</p>
            <button
              onClick={fetchPackages}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <FiRefreshCw /> Try again
            </button>
          </div>
        ) : packages.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center dark:border-gray-800 dark:bg-gray-900">
            <FiPackage className="mx-auto text-4xl text-gray-400" />
            <p className="mt-3 font-semibold text-gray-700 dark:text-gray-300">No plans available yet</p>
            <p className="mt-1 text-sm text-gray-500">Check back soon.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {packages.map((pkg) => {
              const isCurrent = currentPackage?._id === pkg._id;
              const { monthly, full, total, saved } = getPrices(pkg);

              return (
                <div
                  key={pkg._id}
                  className={`relative flex flex-col rounded-2xl border bg-white transition hover:shadow-lg dark:bg-gray-900 ${
                    isCurrent
                      ? "border-blue-500 ring-2 ring-blue-500/20"
                      : "border-gray-200 dark:border-gray-800"
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute right-4 top-4 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                      {isExpired ? "Expired" : "Current plan"}
                    </span>
                  )}

                  <div className="p-6">
                    <h3 className="text-xl font-bold capitalize text-gray-900 dark:text-white">
                      {pkg.title}
                    </h3>

                    <div className="mt-4 flex items-end gap-1.5">
                      <span className="text-4xl font-extrabold text-gray-900 dark:text-white">
                        {rupees(total)}
                      </span>
                      <span className="mb-1 text-sm text-gray-500 dark:text-gray-400">
                        / {months === 1 ? "month" : `${months} months`}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {saved > 0 ? (
                        <>
                          <span className="line-through">{rupees(full)}</span>{" "}
                          <span className="font-semibold text-green-600">You save {rupees(saved)}</span>
                        </>
                      ) : (
                        `${rupees(monthly)} per month`
                      )}
                    </p>

                    {pkg.description && (
                      <p className="mt-4 whitespace-pre-line text-sm leading-6 text-gray-600 dark:text-gray-400">
                        {pkg.description}
                      </p>
                    )}

                    <ul className="mt-6 space-y-3 border-t border-gray-100 pt-6 text-sm dark:border-gray-800">
                      {[
                        [`${unlimited(pkg.formLimit)} forms`],
                        [`${unlimited(pkg.fields)} fields per form`],
                        [`${months === 12 ? "1 year" : duration.label} of access`],
                      ].map(([text]) => (
                        <li key={text} className="flex items-center gap-2.5 text-gray-700 dark:text-gray-300">
                          <FiCheck className="shrink-0 text-green-600" />
                          {text}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-auto p-6 pt-0">
                    <button
                      onClick={() => handleSelect(pkg)}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                        isCurrent && !isExpired
                          ? "border border-blue-600 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {actionLabel(pkg)}
                      <FiArrowRight />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-8 flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
          <FiShield className="mt-0.5 shrink-0 text-green-600" />
          <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
            The final price, wallet charge and expiry date are confirmed by our server when you pay.
          </p>
        </div>
      </div>

     


      {modal === "recharge" && selected && (
        <Modal title="Add money to continue" onClose={closeModal}>
          <div className="mb-4 flex items-start gap-3 rounded-xl bg-orange-50 p-4 text-sm text-orange-900 dark:bg-orange-950/30 dark:text-orange-200">
            <FiAlertCircle className="mt-0.5 shrink-0" />
            <p>
              Your wallet is {rupees(shortfall)} short for this plan. Add money, then come back to finish.
            </p>
          </div>

          <div className="divide-y divide-gray-100 rounded-xl bg-gray-50 px-4 dark:divide-gray-700 dark:bg-gray-800">
            <Row label="Plan" value={<span className="capitalize">{selected.title}</span>} />
            <Row label="Duration" value={`${months} ${months === 1 ? "month" : "months"}`} />
            <Row label="Plan price" value={rupees(getPrices(selected).total)} />
            <Row label="Wallet balance" value={rupees(wallet)} />
            <Row label="Amount to add" value={rupees(shortfall)} strong danger />
          </div>

          <button
            onClick={() => router.push(`/recharge?amount=${shortfall}`)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white transition hover:bg-blue-700"
          >
            <FiCreditCard />
            Add {rupees(shortfall)}
          </button>
          <button
            onClick={closeModal}
            className="mt-3 w-full rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Not now
          </button>
        </Modal>
      )}

      {/* Confirm purchase */}
      {modal === "confirm" && selected && (
        <Modal title="Confirm your plan" onClose={closeModal}>
          <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/40">
            <h3 className="text-lg font-bold capitalize text-gray-900 dark:text-white">{selected.title}</h3>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
              {months} {months === 1 ? "month" : "months"}
            </p>
            <div className="mt-3 flex items-end justify-between">
              <span className="text-sm text-gray-500 dark:text-gray-400">Total</span>
              <span className="text-2xl font-extrabold text-blue-600">{rupees(getPrices(selected).total)}</span>
            </div>
          </div>

          <div className="mt-3 divide-y divide-gray-100 px-1 dark:divide-gray-800">
            <Row label="Wallet balance now" value={rupees(wallet)} />
            <Row label="Balance after payment" value={rupees(wallet - getPrices(selected).total)} />
            <Row label="Plan valid until" value={formatDate(previewExpiry(selected))} />
          </div>

          <button
            onClick={handlePurchase}
            disabled={purchasing}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {purchasing ? <FiRefreshCw className="animate-spin" /> : <FiCheck />}
            {purchasing ? "Processing..." : `Pay ${rupees(getPrices(selected).total)}`}
          </button>
          <button
            onClick={closeModal}
            disabled={purchasing}
            className="mt-3 w-full rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
        </Modal>
      )}
    </div>
  );
};

export default Page;