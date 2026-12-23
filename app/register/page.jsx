
"use client";

import { base_url } from "@/components/utils";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";

import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiLock,
  FiPhone,
  FiRefreshCw,
  FiShield,
  FiUser,
  FiAlertCircle,
  FiLoader,
  FiZap,
  FiCheckCircle as FiVerified,
} from "react-icons/fi";

const OTP_LENGTH = 6;

const Page = () => {
  const router = useRouter();

  const [step, setStep] = useState(1);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    password: "",
  });

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);

  const otpRefs = useRef([]);

  // OTP countdown
  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // Form input handler
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "phone"
          ? value.replace(/\D/g, "").slice(0, 10)
          : value,
    }));

    setError("");
  };

  // Send OTP
  const sendOtp = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const name = formData.name.trim().toLowerCase();
    const phone = formData.phone.trim();
    const password = formData.password;

    if (!name || !phone || !password) {
      setError("Please complete all required fields.");
      return;
    }

    if (phone.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${base_url}/auth/account-requests`,
        {
          name,
          phone,
          password,
        }
      );

      setFormData((prev) => ({
        ...prev,
        name,
        phone,
      }));

      setOtp("");
      setStep(2);
      setCountdown(60);

      setSuccess(
        response.data?.message ||
          "Verification code sent successfully."
      );

      setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 100);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to send verification code. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // OTP update
  const updateOtp = (value) => {
    setOtp(value.replace(/\D/g, "").slice(0, OTP_LENGTH));
    setError("");
  };

  // OTP input change
  const handleOtpChange = (index, e) => {
    const value = e.target.value.replace(/\D/g, "");

    if (!value) {
      const chars = otp.padEnd(OTP_LENGTH, " ").split("");
      chars[index] = " ";
      updateOtp(chars.join("").trimEnd());
      return;
    }

    // Handle pasted/multiple digits
    if (value.length > 1) {
      const pasted = value.slice(0, OTP_LENGTH);
      updateOtp(pasted);

      otpRefs.current[
        Math.min(pasted.length, OTP_LENGTH - 1)
      ]?.focus();

      return;
    }

    const chars = otp.padEnd(OTP_LENGTH, " ").split("");
    chars[index] = value;

    updateOtp(chars.join("").trimEnd());

    if (index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // OTP keyboard navigation
  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (otp[index]) {
        const chars = otp.padEnd(OTP_LENGTH, " ").split("");
        chars[index] = " ";
        updateOtp(chars.join("").trimEnd());
      } else if (index > 0) {
        const chars = otp.padEnd(OTP_LENGTH, " ").split("");
        chars[index - 1] = " ";
        updateOtp(chars.join("").trimEnd());
        otpRefs.current[index - 1]?.focus();
      }
    }

    if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }

    if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // OTP paste
  const handleOtpPaste = (e) => {
    e.preventDefault();

    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);

    if (!pasted) return;

    updateOtp(pasted);

    otpRefs.current[
      Math.min(pasted.length, OTP_LENGTH - 1)
    ]?.focus();
  };

  // Verify OTP
  const verifyOtp = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${base_url}/auth/verify-otp`,
        {
          name: formData.name.trim().toLowerCase(),
          phone: formData.phone.trim(),
          password: formData.password,
          otp,
        }
      );

      setSuccess(
        response.data?.message ||
          "Account created successfully!"
      );

      setTimeout(() => {
        router.push("/login");
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Verification failed. Please try again."
      );

      setLoading(false);
    }
  };

  // Resend OTP
  const resendOtp = async () => {
    if (countdown > 0 || resending) return;

    setError("");
    setSuccess("");
    setResending(true);

    try {
      const response = await axios.post(
        `${base_url}/auth/account-requests`,
        {
          name: formData.name.trim().toLowerCase(),
          phone: formData.phone.trim(),
          password: formData.password,
        }
      );

      setOtp("");
      setCountdown(60);

      otpRefs.current[0]?.focus();

      setSuccess(
        response.data?.message ||
          "A new verification code has been sent."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to resend verification code."
      );
    } finally {
      setResending(false);
    }
  };

  // Back to registration
  const goBack = () => {
    setStep(1);
    setOtp("");
    setError("");
    setSuccess("");
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f6fa] px-4 py-8 sm:px-6 lg:px-10">

      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-violet-200/30 blur-[100px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-indigo-200/30 blur-[100px]" />

      <div className="relative mx-auto grid w-full max-w-[1100px] overflow-hidden rounded-[28px] border border-gray-200/80 bg-white shadow-[0_25px_80px_-25px_rgba(15,23,42,0.16)] lg:grid-cols-[0.9fr_1.1fr]">

        {/* LEFT BRAND PANEL */}
        <section className="relative hidden min-h-[730px] flex-col justify-between overflow-hidden bg-[#17152f] p-10 text-white lg:flex xl:p-12">

          {/* Background effects */}
          <div className="pointer-events-none absolute -right-32 top-20 h-80 w-80 rounded-full bg-violet-600/20 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-indigo-500/20 blur-[90px]" />

          <div className="relative z-10">

            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-900/30">
                <FiZap size={23} className="text-white" />
              </div>

              <div>
                <h2 className="text-xl font-bold tracking-tight">
                  Digital Paaji
                </h2>
                <p className="text-[11px] font-medium tracking-[2px] text-violet-300">
                  BUSINESS SOLUTIONS
                </p>
              </div>
            </div>

            {/* Main content */}
            <div className="mt-24">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-4 py-2 text-xs font-semibold text-violet-200">
                <span className="h-2 w-2 rounded-full bg-green-400" />
                YOUR BUSINESS, SIMPLIFIED
              </span>

              <h1 className="mt-7 text-[42px] font-bold leading-[1.2] tracking-tight xl:text-[48px]">
                Everything you need.
                <span className="mt-2 block bg-gradient-to-r from-violet-300 to-indigo-300 bg-clip-text text-transparent">
                  One powerful platform.
                </span>
              </h1>

              <p className="mt-6 max-w-[380px] text-[15px] leading-7 text-slate-300">
                Create your account and get access to powerful tools
                designed to help manage and grow your business.
              </p>
            </div>

            {/* Features */}
            <div className="mt-12 space-y-5">

              {[
                "Simple business management",
                "Secure account verification",
                "Powerful tools in one place",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-green-400/10 text-green-400">
                    <FiCheck size={15} />
                  </div>

                  <span className="text-sm font-medium text-slate-200">
                    {item}
                  </span>
                </div>
              ))}

            </div>
          </div>

          {/* Bottom panel */}
          <div className="relative z-10 border-t border-white/10 pt-7">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>© {new Date().getFullYear()} Digital Paaji</span>
              <span className="flex items-center gap-2">
                <FiShield size={14} />
                Secure registration
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT FORM PANEL */}
        <section className="flex flex-col justify-center px-6 py-9 sm:px-10 sm:py-12 lg:px-12 xl:px-16">

          {/* Mobile logo */}
          <div className="mb-9 flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-200">
                <FiZap size={21} />
              </div>

              <div>
                <h2 className="font-bold text-gray-900">
                  Digital Paaji
                </h2>
                <p className="text-[10px] tracking-wider text-gray-500">
                  BUSINESS SOLUTIONS
                </p>
              </div>
            </div>
          </div>

          {/* Top heading */}
          <div className="mb-8">

            <div className="mb-5 flex items-center justify-between">
              <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-700">
                {step === 1 ? "Get started" : "Almost there"}
              </span>

              <span className="text-xs font-semibold text-gray-400">
                STEP {step} / 02
              </span>
            </div>

            <h1 className="text-[29px] font-bold tracking-tight text-[#17152f] sm:text-[34px]">
              {step === 1
                ? "Create your account"
                : "Verify your number"}
            </h1>

            <p className="mt-3 max-w-md text-sm leading-6 text-gray-500">
              {step === 1
                ? "Enter your details below to create your Digital Paaji account."
                : `We've sent a verification code to +91 ${formData.phone}. Enter the code to complete registration.`}
            </p>

          </div>

          {/* Progress */}
          <div className="mb-8">
            <div className="mb-2 flex justify-between text-[11px] font-semibold text-gray-400">
              <span>Account details</span>
              <span>Verification</span>
            </div>

            <div className="flex gap-2">
              <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${step >= 1 ? "bg-violet-600" : "bg-gray-100"}`} />
              <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${step >= 2 ? "bg-violet-600" : "bg-gray-100"}`} />
            </div>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              <FiAlertCircle className="mt-0.5 shrink-0" size={18} />
              <p>{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-700">
              <FiCheckCircle className="mt-0.5 shrink-0" size={18} />
              <p>{success}</p>
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 ? (

            <form onSubmit={sendOtp} className="space-y-5">

              {/* Full name */}
              <div>
                <label htmlFor="name" className="mb-2 block text-[13px] font-semibold text-gray-700">
                  Full name
                </label>

                <div className="group relative">
                  <FiUser
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 transition group-focus-within:text-violet-600"
                  />

                  <input
                    id="name"
                    name="name"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    required
                    className="h-[54px] w-full rounded-xl border border-gray-200 bg-[#fafbfc] pl-12 pr-4 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="mb-2 block text-[13px] font-semibold text-gray-700">
                  Mobile number
                </label>

                <div className="group relative flex h-[54px] overflow-hidden rounded-xl border border-gray-200 bg-[#fafbfc] transition-all hover:border-gray-300 focus-within:border-violet-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-500/10">

                  <div className="flex shrink-0 items-center gap-2 border-r border-gray-200 px-4">
                    <FiPhone size={17} className="text-gray-400" />
                    <span className="text-sm font-semibold text-gray-700">
                      +91
                    </span>
                  </div>

                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="98765 43210"
                    autoComplete="tel-national"
                    maxLength={10}
                    required
                    className="min-w-0 flex-1 bg-transparent px-4 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                  />
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  We'll send a one-time verification code to this number.
                </p>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="mb-2 block text-[13px] font-semibold text-gray-700">
                  Create password
                </label>

                <div className="group relative">
                  <FiLock
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 transition group-focus-within:text-violet-600"
                  />

                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter at least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="h-[54px] w-full rounded-xl border border-gray-200 bg-[#fafbfc] pl-12 pr-12 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 hover:border-gray-300 focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-violet-600"
                  >
                    {showPassword ? (
                      <FiEyeOff size={18} />
                    ) : (
                      <FiEye size={18} />
                    )}
                  </button>
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  Use at least 8 characters for a secure password.
                </p>
              </div>

              {/* Security information */}
              <div className="flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50/60 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-violet-600 shadow-sm">
                  <FiShield size={18} />
                </div>

                <div>
                  <p className="text-xs font-bold text-gray-800">
                    Your information is protected
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-gray-500">
                    Your account is verified using mobile OTP authentication.
                  </p>
                </div>
              </div>

              
              <button
                type="submit"
                disabled={loading}
                className="group flex h-[56px] w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-700 to-indigo-700 text-sm font-bold text-white shadow-lg shadow-violet-200 transition-all hover:-translate-y-0.5 hover:from-violet-800 hover:to-indigo-800 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {loading ? (
                  <>
                    <FiLoader className="animate-spin" size={19} />
                    Sending verification code...
                  </>
                ) : (
                  <>
                    Create account
                    <FiArrowRight
                      size={19}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </>
                )}
              </button>

              <p className="text-center text-[11px] leading-5 text-gray-400">
                By continuing, you agree to our Terms of Service and Privacy Policy.
              </p>

            </form>

          ) : (

            /* STEP 2 - OTP */
            <form onSubmit={verifyOtp}>

              {/* OTP information */}
              <div className="mb-7 flex items-center gap-4 rounded-xl border border-gray-100 bg-gray-50 p-4">

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-violet-600 shadow-sm">
                  <FiPhone size={21} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-500">
                    Verification code sent to
                  </p>

                  <p className="mt-1 truncate text-sm font-bold text-gray-900">
                    +91 {formData.phone}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={goBack}
                  className="ml-auto shrink-0 text-xs font-bold text-violet-600 hover:text-violet-800"
                >
                  Edit
                </button>

              </div>

              {/* OTP input */}
              <div>
                <label className="mb-4 block text-[13px] font-bold text-gray-800">
                  Enter your 6-digit verification code
                </label>

                <div
                  className="grid grid-cols-6 gap-2 sm:gap-3"
                  onPaste={handleOtpPaste}
                >
                  {Array.from({ length: OTP_LENGTH }).map((_, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      value={otp[index] || ""}
                      onChange={(e) => handleOtpChange(index, e)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onFocus={(e) => e.target.select()}
                      aria-label={`OTP digit ${index + 1}`}
                      className="h-[55px] min-w-0 rounded-xl border border-gray-200 bg-[#fafbfc] text-center text-xl font-bold text-gray-900 outline-none transition-all focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10 sm:h-[62px] sm:text-2xl"
                    />
                  ))}
                </div>

                <p className="mt-3 text-xs text-gray-400">
                  Enter the code received on your registered mobile number.
                </p>
              </div>

              {/* Verify */}
              <button
                type="submit"
                disabled={loading || otp.length !== OTP_LENGTH}
                className="mt-8 flex h-[56px] w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-700 to-indigo-700 text-sm font-bold text-white shadow-lg shadow-violet-200 transition-all hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {loading ? (
                  <>
                    <FiLoader className="animate-spin" size={19} />
                    Verifying account...
                  </>
                ) : (
                  <>
                    Verify and create account
                    <FiCheck size={19} />
                  </>
                )}
              </button>

              {/* Resend */}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-6">

                <button
                  type="button"
                  onClick={goBack}
                  className="flex items-center gap-2 text-xs font-semibold text-gray-500 transition hover:text-violet-700"
                >
                  <FiArrowLeft size={16} />
                  Back to details
                </button>

                <button
                  type="button"
                  onClick={resendOtp}
                  disabled={countdown > 0 || resending || loading}
                  className="flex items-center gap-2 text-xs font-bold text-violet-700 transition hover:text-violet-900 disabled:cursor-not-allowed disabled:text-gray-400"
                >
                  {resending ? (
                    <FiLoader className="animate-spin" size={15} />
                  ) : (
                    <FiRefreshCw size={15} />
                  )}

                  {resending
                    ? "Sending..."
                    : countdown > 0
                    ? `Resend in ${countdown}s`
                    : "Resend code"}
                </button>

              </div>

              {/* Verification status */}
              <div className="mt-7 rounded-xl border border-green-100 bg-green-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-green-800">
                  <FiVerified size={17} />
                  Secure mobile verification
                </div>

                <p className="mt-2 text-[11px] leading-5 text-green-700">
                  Your account will be created after successful OTP verification.
                </p>
              </div>

            </form>
          )}

          {/* Footer */}
          <div className="mt-9 border-t border-gray-100 pt-6">

            {step === 1 && (
              <p className="mb-5 text-center text-sm text-gray-500">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-bold text-violet-700 transition hover:text-violet-900"
                >
                  Sign in
                </Link>
              </p>
            )}

            <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-gray-400">
              <FiShield size={14} />
              <span>Powered by Digital Paaji</span>
              <span className="mx-1">•</span>
              <span>Secure registration</span>
            </div>

          </div>

        </section>
      </div>
    </main>
  );
};

export default Page;
