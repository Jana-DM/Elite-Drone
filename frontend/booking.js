/* ============================================================
   ELITE DRONE SERVICE - BOOKING JAVASCRIPT
============================================================ */

"use strict";

/* ============================================================
   CONFIGURATION
============================================================ */

const OWNER_UPI_ID = "hariharihari28163-3@okaxis";
const OWNER_NAME = "Elite Drone Service";
const ADMIN_WHATSAPP_NUMBER = "918148071757";
const RATE_PER_DAY = 1999;
const OTP_DURATION = 90;

/* ============================================================
   DOM ELEMENTS
============================================================ */

const bookingForm = document.getElementById("bookingForm");
const nameInput = document.getElementById("name");
const genderInput = document.getElementById("gender");
const ageInput = document.getElementById("age");
const eventInput = document.getElementById("eventType");
const otherEventGroup = document.getElementById("otherEventGroup");
const otherEventInput = document.getElementById("otherEvent");
const startDateInput = document.getElementById("startDate");
const endDateInput = document.getElementById("endDate");
const daysInput = document.getElementById("numberOfDays");
const addressInput = document.getElementById("address");
const bookingMobileInput = document.getElementById("bookingMobile");
const bookingMobileError = document.getElementById("bookingMobileError");
const countryCode = null; // removed - using email OTP instead
const emailInput = document.getElementById("email");
const mobileInput = emailInput; // alias for backward compatibility
const otpDestDisplay = document.getElementById("otp-dest-display");
const verifiedLabel = document.getElementById("verified-destination-label");
const otpInput = document.getElementById("otp");
const sendOtpBtn = document.getElementById("sendOtpBtn");
const verifyOtpBtn = document.getElementById("verifyOtpBtn");
const cancelOtpBtn = document.getElementById("cancelOtpBtn");
const otpTimer = document.getElementById("otpTimer");
const otpSuccess = document.getElementById("otpSuccess");
const otpFailed = document.getElementById("otpFailed");
const amountBox = document.getElementById("amountBox");
const calculationLoading = document.getElementById("calculationLoading");
const paymentAmount = document.getElementById("paymentAmount");
const onlinePaymentSection = document.getElementById("onlinePaymentSection");
const paymentOrderIdEl = document.getElementById("paymentOrderId");
const paymentUpiIdEl = document.getElementById("paymentUpiId");
const upiTransactionIdInput = document.getElementById("upiTransactionId");
const paymentScreenshotInput = document.getElementById("paymentScreenshotInput");
const paymentScreenshotFileName = document.getElementById("paymentScreenshotFileName");
const paymentScreenshotPreview = document.getElementById("paymentScreenshotPreview");
const paymentScreenshotImg = document.getElementById("paymentScreenshotImg");
const removePaymentScreenshotBtn = document.getElementById("removePaymentScreenshotBtn");
const paymentNoticeBanner = document.getElementById("paymentNoticeBanner");
const dismissPaymentNoticeBtn = document.getElementById("dismissPaymentNoticeBtn");
const verifyPaymentBtn = document.getElementById("verifyPaymentBtn");
const paymentVerifyStatus = document.getElementById("paymentVerifyStatus");
let currentPaymentOrderId = null;
let paymentScreenshotDataUrl = null;
let isPaymentVerified = false;
const offlinePaymentSection = document.getElementById("offlinePaymentSection");
const paymentError = document.getElementById("paymentError");
const paymentNetworkError = document.getElementById("paymentNetworkError");
const onlinePaymentBtn = document.getElementById("onlinePaymentBtn");
const bookingSuccess = document.getElementById("bookingSuccess");
const welcomeMessage = document.getElementById("welcomeMessage");

/* ============================================================
   ERROR ELEMENTS
============================================================ */

const errors = {
    name: document.getElementById("nameError"),
    gender: document.getElementById("genderError"),
    age: document.getElementById("ageError"),
    event: document.getElementById("eventError"),
    otherEvent: document.getElementById("otherEventError"),
    startDate: document.getElementById("startDateError"),
    endDate: document.getElementById("endDateError"),
    days: document.getElementById("daysError"),
    address: document.getElementById("addressError"),
    mobile: document.getElementById("mobileError"),
    otp: document.getElementById("otpError")
};

/* ============================================================
   STATE
============================================================ */

let otpVerified = false;
let otpTimerInterval = null;
let otpRemaining = 0;
let calculationTimeout = null;

/* ============================================================
   AUTHENTICATION / REGISTRATION STATE
============================================================ */

function getAuthenticatedUser() {
    try {
        const stored = localStorage.getItem("elite_drone_user") ||
            localStorage.getItem("eliteDroneUser") ||
            sessionStorage.getItem("elite_drone_user") ||
            sessionStorage.getItem("eliteDroneUser");
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === "object") return parsed;
        }
    } catch (e) {
        console.warn("Error reading stored user:", e);
    }
    return null;
}

function isUserLoggedIn() {
    return !!(
        getAuthenticatedUser() ||
        localStorage.getItem("elite_drone_token") ||
        localStorage.getItem("eliteDroneAuthToken") ||
        sessionStorage.getItem("elite_drone_token")
    );
}

function isUserRegistered() {
    if (localStorage.getItem("eliteDroneRegistered") === "true") return true;
    const user = getAuthenticatedUser();
    if (user && (user.username || user.email || user.mobile)) {
        localStorage.setItem("eliteDroneRegistered", "true");
        return true;
    }
    return false;
}

function getBookingReturnPage() {
    return "booking.html";
}

/* ============================================================
   DATE HELPER
============================================================ */

function getTodayString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

const todayString = getTodayString();
if (startDateInput) startDateInput.min = todayString;
if (endDateInput) endDateInput.min = todayString;

/* ============================================================
   ERROR HELPERS
============================================================ */

function showError(element, message) {
    if (element) {
        element.textContent = message;
        const group = element.closest(".form-group");
        if (group) {
            const ctrl = group.querySelector("input:not([type='hidden']), select, textarea");
            if (ctrl) {
                ctrl.style.borderColor = "#ef4444";
                ctrl.style.boxShadow = "0 0 0 3px rgba(239, 68, 68, 0.15)";
            }
        }
    }
}

function clearError(element) {
    if (element) {
        element.textContent = "";
        const group = element.closest(".form-group");
        if (group) {
            const ctrl = group.querySelector("input:not([type='hidden']), select, textarea");
            if (ctrl) {
                ctrl.style.borderColor = "";
                ctrl.style.boxShadow = "";
            }
        }
    }
}

function validateBookingIndianMobile(val) {
    const digits = String(val || "").trim();
    if (!digits) return { ok: false, msg: "Please enter your 10-digit Indian mobile number." };
    if (!/^\d+$/.test(digits)) return { ok: false, msg: "Only digits (0-9) are allowed." };
    if (digits.length < 10) return { ok: false, msg: `Mobile number must be 10 digits (${digits.length}/10 entered).` };
    if (digits.length > 10) return { ok: false, msg: "Mobile number cannot be greater than 10 digits." };
    if (!/^[6-9]\d{9}$/.test(digits)) return { ok: false, msg: "Enter a valid Indian mobile number starting with 6, 7, 8, or 9." };
    return { ok: true, msg: "" };
}

if (bookingMobileInput) {
    bookingMobileInput.addEventListener("input", function () {
        const raw = bookingMobileInput.value;
        const cleaned = raw.replace(/\D/g, "").slice(0, 10);
        if (raw !== cleaned) bookingMobileInput.value = cleaned;

        if (!cleaned) {
            clearError(bookingMobileError);
        } else {
            const check = validateBookingIndianMobile(cleaned);
            if (check.ok) {
                clearError(bookingMobileError);
            } else {
                showError(bookingMobileError, check.msg);
            }
        }
        saveBookingData();
    });
}

/* ============================================================
   ADDRESS VALIDATION
============================================================ */

function validateAddress() {
    if (!addressInput) return false;
    const address = addressInput.value.trim();

    if (address.length < 10) {
        showError(errors.address, "Please enter your complete address (min 10 characters)");
        return false;
    }

    clearError(errors.address);
    return true;
}

if (addressInput) {
    addressInput.addEventListener("input", function () {
        validateAddress();
        saveBookingData();
    });
}

/* ============================================================
   NAME
============================================================ */

if (nameInput) {
    nameInput.addEventListener("input", function () {
        if (nameInput.value.trim()) {
            clearError(errors.name);
        } else {
            showError(errors.name, "Please enter your name");
        }
        saveBookingData();
    });
}

/* ============================================================
   GENDER
============================================================ */

if (genderInput) {
    genderInput.addEventListener("change", function () {
        if (genderInput.value) {
            clearError(errors.gender);
        } else {
            showError(errors.gender, "Please select gender");
        }
        saveBookingData();
    });
}

/* ============================================================
   AGE
============================================================ */

if (ageInput) {
    ageInput.addEventListener("input", function () {
        ageInput.value = ageInput.value.replace(/\D/g, "").slice(0, 3);
        const age = Number(ageInput.value);

        if (Number.isInteger(age) && age >= 1 && age <= 120) {
            clearError(errors.age);
        } else {
            showError(errors.age, "Please enter a valid age (1-120)");
        }
        saveBookingData();
    });
}

/* ============================================================
   EVENT / FUNCTION
============================================================ */

if (eventInput) {
    // Load custom events from backend & pre-select user's preferred event or ?event= param
    (async function initCustomEventsAndPreference() {
        try {
            const res = await fetch('/api/events/custom');
            const data = await res.json();
            if (data.success && Array.isArray(data.events)) {
                const otherOpt = eventInput.querySelector('option[value="Other"]');
                data.events.forEach(evName => {
                    const exists = Array.from(eventInput.options).some(
                        o => o.value.toLowerCase() === evName.toLowerCase()
                    );
                    if (!exists) {
                        const opt = document.createElement('option');
                        opt.value = evName;
                        opt.textContent = evName;
                        if (otherOpt) eventInput.insertBefore(opt, otherOpt);
                        else eventInput.appendChild(opt);
                    }
                });
            }
        } catch (e) {}

        if (!eventInput.value) {
            const params = new URLSearchParams(window.location.search);
            const urlEvent = params.get('event') || params.get('service');
            let pref = urlEvent || '';
            if (!pref) {
                try {
                    const storedUser = JSON.parse(localStorage.getItem('elite_drone_user') || localStorage.getItem('user') || 'null');
                    if (storedUser && storedUser.preferred_event) {
                        pref = String(storedUser.preferred_event).split(',')[0].trim();
                    }
                } catch (e) {}
            }
            if (pref) {
                const matched = Array.from(eventInput.options).find(
                    o => o.value.toLowerCase() === pref.toLowerCase()
                );
                if (matched) {
                    eventInput.value = matched.value;
                } else {
                    const opt = document.createElement('option');
                    opt.value = pref;
                    opt.textContent = pref;
                    const otherOpt = eventInput.querySelector('option[value="Other"]');
                    if (otherOpt) eventInput.insertBefore(opt, otherOpt);
                    else eventInput.appendChild(opt);
                    eventInput.value = pref;
                }
            }
        }
    })();

    eventInput.addEventListener("change", function () {
        if (!eventInput.value) {
            showError(errors.event, "Please select an event or function");
            if (otherEventGroup) otherEventGroup.classList.add("hidden");
            saveBookingData();
            return;
        }

        clearError(errors.event);

        if (eventInput.value === "Other") {
            if (otherEventGroup) otherEventGroup.classList.remove("hidden");
        } else {
            if (otherEventGroup) otherEventGroup.classList.add("hidden");
            if (otherEventInput) otherEventInput.value = "";
            clearError(errors.otherEvent);
        }

        saveBookingData();
    });
}

/* ============================================================
   OTHER EVENT
============================================================ */

if (otherEventInput) {
    otherEventInput.addEventListener("input", function () {
        if (otherEventInput.value.trim()) {
            clearError(errors.otherEvent);
        } else {
            showError(errors.otherEvent, "Please specify requirement");
        }
        saveBookingData();
    });
}

/* ============================================================
   START DATE
============================================================ */

function handleStartDateValidation() {
    if (!startDateInput) return false;
    const startDate = startDateInput.value;
    const today = getTodayString();

    if (!startDate || startDate < today) {
        showError(errors.startDate, "Please select a valid date from today onwards");
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return false;
    }

    clearError(errors.startDate);

    if (endDateInput) {
        endDateInput.min = startDate;
        if (endDateInput.value && endDateInput.value < startDate) {
            showError(errors.endDate, "End date must be on or after start date");
        } else if (endDateInput.value) {
            clearError(errors.endDate);
        }
    }

    calculateDays();

    const selectedPayment = document.querySelector('input[name="paymentMethod"]:checked');
    if (selectedPayment && selectedPayment.value === "online") {
        createPaymentOrder();
    }
    saveBookingData();
    return true;
}

if (startDateInput) {
    startDateInput.addEventListener("change", handleStartDateValidation);
    startDateInput.addEventListener("input", handleStartDateValidation);
}

/* ============================================================
   END DATE
============================================================ */

function handleEndDateValidation() {
    if (!endDateInput) return false;
    const startDate = startDateInput ? startDateInput.value : "";
    const endDate = endDateInput.value;

    if (!endDate || endDate < getTodayString()) {
        showError(errors.endDate, "Please select a valid end date");
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return false;
    }

    if (startDate && endDate < startDate) {
        showError(errors.endDate, "End date must be on or after start date");
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return false;
    }

    clearError(errors.endDate);
    calculateDays();

    const selectedPayment = document.querySelector('input[name="paymentMethod"]:checked');
    if (selectedPayment && selectedPayment.value === "online") {
        createPaymentOrder();
    }
    saveBookingData();
    return true;
}

if (endDateInput) {
    endDateInput.addEventListener("change", handleEndDateValidation);
    endDateInput.addEventListener("input", handleEndDateValidation);
}

/* ============================================================
   CALCULATE NUMBER OF DAYS
============================================================ */

function calculateDays() {
    if (!startDateInput || !endDateInput) return;

    const startValue = startDateInput.value;
    const endValue = endDateInput.value;

    if (!startValue || !endValue) {
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return;
    }

    const today = getTodayString();
    if (startValue < today) {
        showError(errors.startDate, "Please select a valid date from today onwards");
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return;
    }
    if (endValue < today || endValue < startValue) {
        showError(errors.endDate, endValue < startValue ? "End date must be on or after start date" : "Please select a valid end date");
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return;
    }

    const start = new Date(`${startValue}T00:00:00`);
    const end = new Date(`${endValue}T00:00:00`);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return;
    }

    const difference = end.getTime() - start.getTime();
    const days = Math.floor(difference / (1000 * 60 * 60 * 24)) + 1;

    if (days < 1) {
        if (daysInput) daysInput.value = "";
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return;
    }

    if (daysInput) {
        daysInput.value = `${days} Day${days > 1 ? "s" : ""}`;
    }

    calculateAmount(days);
}

/* ============================================================
   CALCULATE AMOUNT
============================================================ */

function calculateAmount(days = null) {
    if (days === null) {
        days = getNumberOfBookingDays();
    }

    if (!Number.isInteger(days) || days < 1) {
        if (amountBox) amountBox.textContent = "₹0";
        if (paymentAmount) paymentAmount.textContent = "₹0";
        return;
    }

    if (calculationTimeout) {
        clearTimeout(calculationTimeout);
    }

    if (calculationLoading) calculationLoading.classList.remove("hidden");
    if (amountBox) amountBox.classList.add("hidden");

    calculationTimeout = setTimeout(function () {
        const total = days * RATE_PER_DAY;
        const formatted = `₹${total.toLocaleString("en-IN")}`;

        if (amountBox) amountBox.textContent = formatted;
        if (paymentAmount) paymentAmount.textContent = formatted;

        if (calculationLoading) calculationLoading.classList.add("hidden");
        if (amountBox) amountBox.classList.remove("hidden");
    }, 350);
}

/* ============================================================
   EMAIL VALIDATION & OTP NOTICE SYNC
============================================================ */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (mobileInput) {
    mobileInput.addEventListener("input", function () {
        const emailVal = mobileInput.value.trim();

        if (otpDestDisplay) {
            otpDestDisplay.textContent = emailVal || "Enter your email above";
        }

        otpVerified = false;
        if (otpSuccess) {
            otpSuccess.classList.remove("show");
            otpSuccess.style.display = "none";
        }
        if (otpFailed) {
            otpFailed.style.display = "none";
        }

        if (verifyOtpBtn) {
            verifyOtpBtn.disabled = true;
            verifyOtpBtn.textContent = "VERIFY OTP";
        }

        if (EMAIL_REGEX.test(emailVal)) {
            clearError(errors.mobile);
        } else if (emailVal.length > 0) {
            showError(errors.mobile, "Please enter a valid email address");
        } else {
            clearError(errors.mobile);
        }

        saveBookingData();
    });
}

/* ============================================================
   OTP SEND (MATCHING REGISTER PAGE)
============================================================ */

if (sendOtpBtn) {
    sendOtpBtn.addEventListener("click", async function (event) {
        event.preventDefault();

        const email = mobileInput ? mobileInput.value.trim() : "";
        if (!EMAIL_REGEX.test(email)) {
            showError(errors.mobile, "Please enter a valid email address");
            if (mobileInput) mobileInput.focus();
            return;
        }

        clearError(errors.mobile);
        clearError(errors.otp);

        otpVerified = false;
        if (otpSuccess) {
            otpSuccess.classList.remove("show");
            otpSuccess.style.display = "none";
        }
        if (otpFailed) {
            otpFailed.style.display = "none";
        }

        sendOtpBtn.disabled = true;
        sendOtpBtn.textContent = "PLEASE WAIT...";
        if (otpTimer) {
            otpTimer.textContent = "Contacting security dispatch server...";
            otpTimer.style.color = "#0284c7";
        }

        try {
            const response = await fetch("/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    method: "email",
                    contact: email
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to send OTP.");
            }

            if (otpInput) {
                otpInput.value = "";
                otpInput.focus();
            }

            if (verifyOtpBtn) {
                verifyOtpBtn.disabled = false;
                verifyOtpBtn.textContent = "VERIFY OTP";
            }

            startOtpCountdown(90);
            showError(errors.otp, "OTP sent! Please check your email inbox.");
            if (errors.otp) errors.otp.style.color = "#0284c7";

        } catch (error) {
            console.error("SEND OTP ERROR:", error);
            showError(errors.otp, error.message || "Unable to send OTP. Please try again.");
            if (errors.otp) errors.otp.style.color = "var(--error)";

            clearInterval(otpTimerInterval);
            if (otpTimer) otpTimer.textContent = "";

            sendOtpBtn.disabled = false;
            sendOtpBtn.textContent = "SEND OTP";
        }
    });
}

/* ============================================================
   OTP COUNTDOWN TIMER
============================================================ */

function startOtpCountdown(seconds) {
    clearInterval(otpTimerInterval);
    otpRemaining = seconds;
    sendOtpBtn.disabled = true;
    if (cancelOtpBtn) cancelOtpBtn.style.display = "block";

    function updateCountdown() {
        if (otpRemaining > 0) {
            sendOtpBtn.textContent = `Resend in ${otpRemaining}s`;
            if (otpTimer) {
                otpTimer.textContent = `OTP dispatched. You may request a new code in ${otpRemaining}s.`;
                otpTimer.style.color = "#0284c7";
            }
        } else {
            clearInterval(otpTimerInterval);
            sendOtpBtn.disabled = false;
            sendOtpBtn.textContent = "SEND OTP";
            if (otpTimer) {
                otpTimer.textContent = "Did not receive code? Click Send OTP.";
                otpTimer.style.color = "#d97706";
            }
        }
    }

    updateCountdown();

    otpTimerInterval = setInterval(function () {
        otpRemaining--;
        updateCountdown();
    }, 1000);
}

/* ============================================================
   OTP INPUT
============================================================ */

if (otpInput) {
    otpInput.addEventListener("input", function () {
        otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 4);

        if (otpInput.value.length === 4) {
            clearError(errors.otp);
            if (verifyOtpBtn) verifyOtpBtn.disabled = false;
        } else {
            otpVerified = false;
            if (otpSuccess) {
                otpSuccess.classList.remove("show");
                otpSuccess.style.display = "none";
            }
        }
    });
}

if (cancelOtpBtn) {
    cancelOtpBtn.addEventListener("click", function () {
        clearInterval(otpTimerInterval);
        otpRemaining = 0;
        otpVerified = false;
        if (otpInput) otpInput.value = "";
        if (verifyOtpBtn) {
            verifyOtpBtn.disabled = true;
            verifyOtpBtn.textContent = "VERIFY OTP";
        }
        if (sendOtpBtn) {
            sendOtpBtn.disabled = false;
            sendOtpBtn.textContent = "SEND OTP";
        }
        if (otpSuccess) {
            otpSuccess.classList.remove("show");
            otpSuccess.style.display = "none";
        }
        if (otpFailed) otpFailed.style.display = "none";
        cancelOtpBtn.style.display = "none";
        clearError(errors.otp);
        if (otpTimer) {
            otpTimer.textContent = "OTP cancelled. You can edit your email and click SEND OTP again.";
            otpTimer.style.color = "#64748b";
        }
        if (typeof window.showToast === "function") {
            window.showToast("OTP verification cancelled.", "info");
        }
        if (emailInput) emailInput.focus();
    });
}

/* ============================================================
   OTP VERIFY (MATCHING REGISTER PAGE)
============================================================ */

if (verifyOtpBtn) {
    verifyOtpBtn.addEventListener("click", async function () {
        const otp = otpInput ? otpInput.value.trim() : "";
        const email = mobileInput ? mobileInput.value.trim() : "";

        if (!EMAIL_REGEX.test(email)) {
            showError(errors.mobile, "Please enter your valid email address");
            return;
        }

        if (otp.length !== 4) {
            showError(errors.otp, "Please enter your 4-digit numeric OTP");
            if (otpInput) otpInput.focus();
            return;
        }

        verifyOtpBtn.disabled = true;
        verifyOtpBtn.textContent = "VERIFYING...";

        try {
            const response = await fetch("/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    method: "email",
                    contact: email,
                    otp: otp
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Please enter your valid OTP");
            }

            otpVerified = true;
            clearError(errors.otp);

            if (otpSuccess) {
                otpSuccess.textContent = "✓ Verification complete";
                otpSuccess.style.display = "flex";
                otpSuccess.classList.add("show");
            }
            if (otpFailed) {
                otpFailed.style.display = "none";
            }
            if (cancelOtpBtn) {
                cancelOtpBtn.style.display = "none";
            }

            verifyOtpBtn.textContent = "VERIFIED ✓";
            verifyOtpBtn.disabled = true;
            sendOtpBtn.disabled = true;
            clearInterval(otpTimerInterval);
            if (otpTimer) otpTimer.textContent = "";

        } catch (error) {
            console.error("VERIFY OTP ERROR:", error);
            otpVerified = false;
            if (otpSuccess) {
                otpSuccess.classList.remove("show");
                otpSuccess.style.display = "none";
            }
            if (otpFailed) {
                otpFailed.textContent = "✗ Wrong verification";
                otpFailed.style.display = "block";
            }
            showError(errors.otp, error.message || "Please enter your valid OTP");
            if (errors.otp) errors.otp.style.color = "var(--error)";

            verifyOtpBtn.disabled = false;
            verifyOtpBtn.textContent = "VERIFY OTP";
        }
    });
}

/* ============================================================
   PAYMENT METHOD
============================================================ */

const paymentRadios = document.querySelectorAll('input[name="paymentMethod"]');

paymentRadios.forEach(function (radio) {
    radio.addEventListener("change", function () {
        clearError(paymentError);
        clearError(paymentNetworkError);

        if (radio.value === "online") {
            if (!isUserLoggedIn() && typeof window.showToast === "function") {
                window.showToast("🔒 Online Payment requires an account! Please register or sign in first.", "error");
            }
            if (onlinePaymentSection) onlinePaymentSection.classList.remove("hidden");
            if (offlinePaymentSection) offlinePaymentSection.classList.add("hidden");
            if (paymentAmount && amountBox) paymentAmount.textContent = amountBox.textContent;
            createPaymentOrder();
        }

        if (radio.value === "offline") {
            if (onlinePaymentSection) onlinePaymentSection.classList.add("hidden");
            if (offlinePaymentSection) offlinePaymentSection.classList.remove("hidden");
        }

        saveBookingData();
    });
});
async function createPaymentOrder() {
    const days = getNumberOfBookingDays() || 1;
    const totalAmount = days * RATE_PER_DAY;
    try {
        const res = await fetch("/api/payments/create-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ amount: totalAmount, payment_mode: "UPI" })
        });
        const data = await res.json();
        if (data.success && data.order) {
            currentPaymentOrderId = data.order.orderId;
            if (paymentOrderIdEl) paymentOrderIdEl.textContent = data.order.orderId;
            if (paymentUpiIdEl) paymentUpiIdEl.textContent = data.order.upiId;
        }
    } catch (err) {
        console.error("Failed to create payment order:", err);
    }
}

if (dismissPaymentNoticeBtn && paymentNoticeBanner) {
    dismissPaymentNoticeBtn.addEventListener("click", function () {
        paymentNoticeBanner.style.display = "none";
    });
}

if (typeof window.showToast === "function") {
    setTimeout(() => {
        window.showToast("Note down your UPI Transaction ID or save a JPG/JPEG/PNG screenshot after paying.", "info");
    }, 600);
}

if (paymentScreenshotInput) {
    paymentScreenshotInput.addEventListener("change", function (event) {
        const file = event.target.files && event.target.files[0];
        if (!file) {
            paymentScreenshotDataUrl = null;
            if (paymentScreenshotFileName) paymentScreenshotFileName.textContent = "Tap to upload payment screenshot";
            if (paymentScreenshotPreview) paymentScreenshotPreview.classList.add("hidden");
            return;
        }

        const isAllowedImage = file.type === "image/jpeg" || file.type === "image/png" || /\.(jpe?g|png)$/i.test(file.name);
        if (!isAllowedImage) {
            if (paymentVerifyStatus) {
                paymentVerifyStatus.style.color = "#ef4444";
                paymentVerifyStatus.textContent = "Only JPG, JPEG, or PNG images are allowed.";
            }
            if (paymentScreenshotFileName) paymentScreenshotFileName.textContent = "Tap to upload payment screenshot";
            paymentScreenshotInput.value = "";
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            if (paymentVerifyStatus) {
                paymentVerifyStatus.style.color = "#ef4444";
                paymentVerifyStatus.textContent = "Screenshot size must be 5 MB or less.";
            }
            if (paymentScreenshotFileName) paymentScreenshotFileName.textContent = "Tap to upload payment screenshot";
            paymentScreenshotInput.value = "";
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            paymentScreenshotDataUrl = e.target.result;
            if (paymentScreenshotFileName) paymentScreenshotFileName.textContent = file.name;
            if (paymentScreenshotImg) paymentScreenshotImg.src = paymentScreenshotDataUrl;
            if (paymentScreenshotPreview) paymentScreenshotPreview.classList.remove("hidden");
            if (paymentVerifyStatus) paymentVerifyStatus.textContent = "";
        };
        reader.readAsDataURL(file);
    });
}

if (removePaymentScreenshotBtn) {
    removePaymentScreenshotBtn.addEventListener("click", function () {
        paymentScreenshotDataUrl = null;
        if (paymentScreenshotInput) paymentScreenshotInput.value = "";
        if (paymentScreenshotFileName) paymentScreenshotFileName.textContent = "Tap to upload payment screenshot";
        if (paymentScreenshotImg) paymentScreenshotImg.src = "";
        if (paymentScreenshotPreview) paymentScreenshotPreview.classList.add("hidden");
    });
}

if (verifyPaymentBtn) {
    verifyPaymentBtn.addEventListener("click", async function () {
        const txnId = upiTransactionIdInput ? upiTransactionIdInput.value.trim() : "";
        if (!currentPaymentOrderId) {
            if (paymentVerifyStatus) {
                paymentVerifyStatus.style.color = "#ef4444";
                paymentVerifyStatus.textContent = "Please wait for Order ID to generate.";
            }
            return;
        }
        if (!txnId && !paymentScreenshotDataUrl) {
            if (paymentVerifyStatus) {
                paymentVerifyStatus.style.color = "#ef4444";
                paymentVerifyStatus.textContent = "Please enter your UPI Transaction / UTR ID or upload a payment screenshot.";
            }
            return;
        }
        verifyPaymentBtn.disabled = true;
        verifyPaymentBtn.textContent = "Verifying...";
        try {
            const res = await fetch("/api/payments/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    order_id: currentPaymentOrderId,
                    transaction_id: txnId || undefined,
                    screenshot: paymentScreenshotDataUrl || undefined,
                    payment_mode: "UPI"
                })
            });
            const data = await res.json();
            if (data.success) {
                isPaymentVerified = true;
                const verifiedRef = data.payment?.transaction_id || txnId || currentPaymentOrderId;
                if (paymentVerifyStatus) {
                    paymentVerifyStatus.style.color = "#10b981";
                    paymentVerifyStatus.textContent = `Payment Verified (SUCCESS) — Ref: ${verifiedRef}`;
                }
                completeBooking(`Paid (SUCCESS • ${verifiedRef})`);
            } else {
                if (paymentVerifyStatus) {
                    paymentVerifyStatus.style.color = "#ef4444";
                    paymentVerifyStatus.textContent = data.message || "Payment verification failed.";
                }
            }
        } catch (err) {
            if (paymentVerifyStatus) {
                paymentVerifyStatus.style.color = "#ef4444";
                paymentVerifyStatus.textContent = "Network error while verifying payment.";
            }
        } finally {
            verifyPaymentBtn.disabled = false;
            verifyPaymentBtn.textContent = "Verify & Confirm Payment";
        }
    });
}

/* ============================================================
   NETWORK CHECK
============================================================ */

function checkNetwork() {
    if (!navigator.onLine) {
        showError(paymentNetworkError, "Network slow/error. Please check connection.");
        return false;
    }
    clearError(paymentNetworkError);
    return true;
}

/* ============================================================
   UPI PAYMENT
============================================================ */

function openUPIPayment(appName) {
    if (!checkNetwork()) return;

    const days = getNumberOfBookingDays();
    if (!days) {
        showError(paymentError, "Please select valid booking dates.");
        return;
    }

    const totalAmount = days * RATE_PER_DAY;
    const upiUrl = "upi://pay?" +
        "pa=" + encodeURIComponent(OWNER_UPI_ID) +
        "&pn=" + encodeURIComponent(OWNER_NAME) +
        "&am=" + encodeURIComponent(totalAmount.toFixed(2)) +
        "&cu=INR";

    console.log("Selected UPI App:", appName, upiUrl);

    // Try launching UPI app handler on mobile/desktop
    window.location.href = upiUrl;

    // Show friendly guidance in UI
    showError(paymentError, `Opened ${appName ? appName.toUpperCase() : 'UPI'}. Scan the QR or complete payment to confirm.`);
    if (paymentError) paymentError.style.color = "#0284c7";
}

document.querySelectorAll(".upi-app-btn").forEach(function (button) {
    button.addEventListener("click", function () {
        clearError(paymentError);
        openUPIPayment(button.dataset.app);
    });
});

document.querySelectorAll(".card-payment-btn").forEach(function (button) {
    button.addEventListener("click", function () {
        if (!checkNetwork()) return;
        showError(paymentError, "Card payment gateway is connecting. You may also use instant UPI or Offline Payment.");
        if (paymentError) paymentError.style.color = "#0284c7";
    });
});

if (onlinePaymentBtn) {
    onlinePaymentBtn.addEventListener("click", function () {
        if (!checkNetwork()) return;

        const days = getNumberOfBookingDays();
        if (!days) {
            showError(paymentError, "Please select valid booking dates.");
            return;
        }

        clearError(paymentError);
        openUPIPayment("upi");
    });
}

/* ============================================================
   GET NUMBER OF DAYS
============================================================ */

function getNumberOfBookingDays() {
    if (!startDateInput || !endDateInput) return null;
    const startValue = startDateInput.value;
    const endValue = endDateInput.value;

    if (!startValue || !endValue) return null;

    const start = new Date(`${startValue}T00:00:00`);
    const end = new Date(`${endValue}T00:00:00`);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return null;
    }

    const difference = end.getTime() - start.getTime();
    const days = Math.floor(difference / (1000 * 60 * 60 * 24)) + 1;

    if (!Number.isInteger(days) || days < 1) return null;
    return days;
}

/* ============================================================
   VALIDATE BOOKING FORM
============================================================ */

function validateBookingForm() {
    let valid = true;

    /* NAME */
    if (!nameInput || !nameInput.value.trim()) {
        showError(errors.name, "Please enter your name");
        valid = false;
    } else {
        clearError(errors.name);
    }

    /* GENDER */
    if (!genderInput || !genderInput.value) {
        showError(errors.gender, "Please select gender");
        valid = false;
    } else {
        clearError(errors.gender);
    }

    /* AGE */
    const age = ageInput ? Number(ageInput.value) : 0;
    if (!Number.isInteger(age) || age < 1 || age > 120) {
        showError(errors.age, "Please enter a valid age (1-120)");
        valid = false;
    } else {
        clearError(errors.age);
    }

    /* EVENT */
    if (!eventInput || !eventInput.value) {
        showError(errors.event, "Please select an event or function");
        valid = false;
    } else {
        clearError(errors.event);
    }

    /* OTHER EVENT */
    if (eventInput && eventInput.value === "Other") {
        if (!otherEventInput || !otherEventInput.value.trim()) {
            showError(errors.otherEvent, "Please specify your requirement");
            valid = false;
        } else {
            clearError(errors.otherEvent);
        }
    }

    /* START DATE */
    if (!startDateInput || !startDateInput.value || startDateInput.value < getTodayString()) {
        showError(errors.startDate, "Please choose a start date from today onwards");
        valid = false;
    } else {
        clearError(errors.startDate);
    }

    /* END DATE */
    if (!endDateInput || !endDateInput.value || endDateInput.value < getTodayString()) {
        showError(errors.endDate, "Please choose a valid end date");
        valid = false;
    } else if (startDateInput && startDateInput.value && endDateInput.value < startDateInput.value) {
        showError(errors.endDate, "End date must be on or after start date");
        valid = false;
    } else {
        clearError(errors.endDate);
    }

    /* NUMBER OF DAYS */
    const days = getNumberOfBookingDays();
    if (!days) {
        showError(errors.days, "Please select valid booking dates");
        valid = false;
    } else {
        clearError(errors.days);
    }

    /* ADDRESS */
    if (!validateAddress()) {
        valid = false;
    }

    /* MOBILE NUMBER (+91 INDIA ONLY, EXACT 10 DIGITS) */
    const bookingMobileCheck = validateBookingIndianMobile(bookingMobileInput ? bookingMobileInput.value : "");
    if (!bookingMobileCheck.ok) {
        showError(bookingMobileError, bookingMobileCheck.msg);
        valid = false;
    } else {
        clearError(bookingMobileError);
    }

    /* EMAIL */
    const emailVal = mobileInput ? mobileInput.value.trim() : "";
    if (!EMAIL_REGEX.test(emailVal)) {
        showError(errors.mobile, "Please enter your valid email address");
        valid = false;
    } else {
        clearError(errors.mobile);
    }

    /* OTP */
    if (!otpVerified) {
        showError(errors.otp, "Please verify your email OTP before booking.");
        if (errors.otp) errors.otp.style.color = "var(--error)";
        valid = false;
    }

    /* PAYMENT */
    const selectedPayment = document.querySelector('input[name="paymentMethod"]:checked');
    if (!selectedPayment) {
        showError(paymentError, "Please select a payment method.");
        if (paymentError) paymentError.style.color = "var(--error)";
        valid = false;
    }

    return valid;
}

/* ============================================================
   BOOKING SUBMIT
============================================================ */

function requireAuthOrRedirectToRegister(message) {
    if (isUserLoggedIn()) return true;
    saveBookingData();
    try {
        const prefill = {
            full_name: nameInput ? nameInput.value.trim() : "",
            gender: genderInput ? genderInput.value : "",
            email: emailInput ? emailInput.value.trim() : "",
            mobile: bookingMobileInput ? bookingMobileInput.value.trim() : ""
        };
        localStorage.setItem("pendingBookingRegisterPrefill", JSON.stringify(prefill));
    } catch (e) {}

    if (typeof window.showToast === "function") {
        window.showToast(message || "🔒 Please register or sign in first to complete your booking.", "error");
    }
    setTimeout(() => {
        window.location.href = "register.html?redirect=booking.html&msg=booking_auth_required";
    }, 900);
    return false;
}

if (bookingForm) {
    bookingForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const valid = validateBookingForm();
        if (!valid) {
            // Scroll to, highlight, and focus the first missing/invalid field
            const firstErr = document.querySelector('.field-error:not(:empty)');
            if (firstErr) {
                const container = firstErr.closest('.form-group') || firstErr.parentElement;
                if (container) {
                    container.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const focusEl = container.querySelector('input:not([type="hidden"]), select, textarea');
                    if (focusEl && typeof focusEl.focus === 'function') {
                        setTimeout(() => focusEl.focus(), 200);
                    }
                }
                if (typeof window.showToast === 'function') {
                    window.showToast(firstErr.textContent || 'Please fill in all required fields.', 'error');
                }
            }
            return;
        }

        const selectedPayment = document.querySelector('input[name="paymentMethod"]:checked');
        const authMsg = (selectedPayment && selectedPayment.value === "online")
            ? "🔒 Please register first before Online Payment & Booking! Autofilling your details..."
            : "🔒 Please register or sign in first to confirm your booking! Autofilling your details...";

        if (!requireAuthOrRedirectToRegister(authMsg)) {
            return;
        }

        if (selectedPayment && selectedPayment.value === "offline") {
            completeBooking("Offline Payment");
            return;
        }

        if (selectedPayment && selectedPayment.value === "online") {
            if (!checkNetwork()) return;
            completeBooking("Online Payment (Pending UPI Sync)");
            return;
        }
    });
}

/* ============================================================
   COMPLETE BOOKING
============================================================ */

async function completeBooking(paymentStatus) {
    const days = getNumberOfBookingDays() || 1;
    const user = getAuthenticatedUser() || {};
    const totalAmount = days * RATE_PER_DAY;

    const bookingId = createUniqueBookingId();
    const now = new Date().toISOString();

    const selectedEvent = (eventInput && eventInput.value === "Other")
        ? (otherEventInput ? otherEventInput.value.trim() : "Custom Mission")
        : (eventInput ? eventInput.value : "Aerial Shoot");

    const timeElement = document.getElementById("bookingTime") ||
        document.querySelector('[name="bookingTime"], [name="time"], #time');
    const bookingTime = timeElement ? String(timeElement.value || "").trim() : "10:00 AM";

    const bookingData = {
        bookingId,
        userId: user.id || user.userId || `EDU-${Date.now().toString(36)}`,
        customerName: nameInput ? nameInput.value.trim() : (user.full_name || user.username || "Client"),
        username: user.username || "",
        email: ((mobileInput && mobileInput.value.trim()) || user.email || "client@elitedrone.com").toLowerCase(),
        mobile: (bookingMobileInput && bookingMobileInput.value.trim()) ? `+91${bookingMobileInput.value.trim()}` : (user.mobile || ""),
        service: selectedEvent,
        event: selectedEvent,
        numberOfDays: days,
        date: startDateInput ? startDateInput.value : getTodayString(),
        startDate: startDateInput ? startDateInput.value : getTodayString(),
        endDate: endDateInput ? endDateInput.value : getTodayString(),
        time: bookingTime,
        location: addressInput ? addressInput.value.trim() : "",
        address: addressInput ? addressInput.value.trim() : "",
        gender: genderInput ? genderInput.value : "",
        age: ageInput ? Number(ageInput.value) : null,
        amount: totalAmount,
        totalAmount,
        paymentStatus,
        bookingStatus: "Pending",
        status: "Pending",
        createdAt: now
    };

    try {
        let bookings = JSON.parse(localStorage.getItem("eliteDroneBookings") || "[]");
        if (!Array.isArray(bookings)) bookings = [];

        bookings.push(bookingData);
        localStorage.setItem("eliteDroneBookings", JSON.stringify(bookings));
        localStorage.setItem("eliteDroneBooking", JSON.stringify(bookingData));

        // Generate & auto-download Booking PDF + send PDF attachment via backend Gmail SMTP
        const pdfBase64 = await generateBookingPdf(bookingData, { download: true });
        if (pdfBase64) {
            bookingData.pdfBase64 = pdfBase64;
        }

        // Dispatch background notification + PDF email to backend API
        sendOwnerNotification(bookingData);

        // Save custom "Other" event so it appears for future bookings & interests
        if (eventInput && eventInput.value === "Other" && selectedEvent) {
            fetch('/api/auth/interest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ preferred_event: selectedEvent, is_custom: true })
            }).catch(() => {});
        }

        // Open Admin WhatsApp with full booking details
        const waUrl = buildAdminWhatsAppUrl(bookingData);
        window.open(waUrl, "_blank", "noopener");

        // Clear draft and show success card
        localStorage.removeItem("eliteDroneBookingForm");
        if (typeof window.showToast === "function") {
            window.showToast("Successfully booked! Confirmation & daily countdown reminders will be sent to your Gmail.", "success");
        }
        showBookingSuccess(bookingData, waUrl);

    } catch (error) {
        console.error("Elite Drone booking save failed:", error);
        const successError = document.getElementById("bookingSuccessError");
        if (successError) {
            successError.textContent = "Something went wrong. Please try again.";
        }
        if (bookingSuccess) {
            bookingSuccess.classList.remove("hidden");
            bookingSuccess.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    }
}

function createUniqueBookingId() {
    let bookings = [];
    try {
        bookings = JSON.parse(localStorage.getItem("eliteDroneBookings") || "[]");
    } catch (e) {
        bookings = [];
    }
    const used = new Set(Array.isArray(bookings) ? bookings.map(b => String(b.bookingId)) : []);

    let id;
    do {
        const stamp = Date.now().toString().slice(-7);
        const random = Math.floor(100 + Math.random() * 900);
        id = `ED-${stamp}${random}`;
    } while (used.has(id));

    return id;
}

function loadLogoDataUrl(src) {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = function () {
            try {
                const canvas = document.createElement("canvas");
                canvas.width = img.naturalWidth || 120;
                canvas.height = img.naturalHeight || 120;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL("image/png"));
            } catch (e) {
                resolve(null);
            }
        };
        img.onerror = function () { resolve(null); };
        img.src = src;
    });
}

async function generateBookingPdf(booking, { download = true } = {}) {
    try {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            console.warn("jsPDF library not loaded; skipping PDF download.");
            return null;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: "pt", format: "a4" });
        const pageW = 595;

        // Soft page background matching website card theme
        doc.setFillColor(241, 245, 249);
        doc.rect(0, 0, pageW, 842, "F");

        // Header banner (Deep Navy + Sky Blue accent bar)
        doc.setFillColor(7, 20, 38);
        doc.rect(0, 0, pageW, 98, "F");
        doc.setFillColor(2, 132, 199);
        doc.rect(0, 98, pageW, 4, "F");

        // Embed Elite Drone Logo
        const logoData = await loadLogoDataUrl("images/logo.png");
        if (logoData) {
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(36, 20, 56, 56, 10, 10, "F");
            doc.addImage(logoData, "PNG", 40, 24, 48, 48);
        }

        const titleX = logoData ? 108 : 40;
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(20);
        doc.text("ELITE DRONE SERVICE", titleX, 46);
        doc.setTextColor(125, 211, 252);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10.5);
        doc.text("Official Aerial Shoot Booking Confirmation", titleX, 66);

        // Status Pill on top-right
        doc.setFillColor(2, 132, 199);
        doc.roundedRect(435, 34, 120, 28, 14, 14, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.text(String(booking.bookingStatus || "Pending").toUpperCase(), 495, 52, { align: "center" });

        // Main White Card Container
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(203, 213, 225);
        doc.roundedRect(32, 122, pageW - 64, 575, 12, 12, "FD");

        // Card Section Title
        doc.setTextColor(7, 20, 38);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("BOOKING SUMMARY", 52, 152);
        doc.setDrawColor(226, 232, 240);
        doc.line(52, 162, pageW - 52, 162);

        const startFmt = formatBookingDateDMY(booking.startDate);
        const endFmt = formatBookingDateDMY(booking.endDate);
        const rows = [
            ["Booking ID", booking.bookingId],
            ["Booking Status", booking.bookingStatus || "Pending"],
            ["Customer Name", booking.customerName || "Client"],
            ["Mobile Number", booking.mobile || "Not provided"],
            ["Email Address", booking.email || "Not provided"],
            ["Gender / Age", `${booking.gender || "-"} / ${booking.age || "-"}`],
            ["Service / Event", booking.service || "Aerial Shoot"],
            ["Shoot Dates", `${startFmt} to ${endFmt} (${booking.numberOfDays} Days)`],
            ["Event Address", booking.address || booking.location || "-"],
            ["Estimated Amount", `Rs. ${Number(booking.totalAmount || 0).toLocaleString("en-IN")}`],
            ["Payment Status", booking.paymentStatus || "Pending"],
            ["Booked At", new Date(booking.createdAt || Date.now()).toLocaleString("en-IN")]
        ];

        let y = 186;
        rows.forEach(([label, val], idx) => {
            const wrapped = doc.splitTextToSize(String(val), 315);
            const rowH = Math.max(28, wrapped.length * 15 + 12);

            if (idx % 2 === 0) {
                doc.setFillColor(248, 250, 252);
                doc.roundedRect(48, y - 14, pageW - 96, rowH, 4, 4, "F");
            }

            doc.setFont("helvetica", "bold");
            doc.setFontSize(10.5);
            doc.setTextColor(71, 85, 105);
            doc.text(`${label}`, 58, y + 3);

            doc.setFont("helvetica", label === "Estimated Amount" || label === "Booking ID" ? "bold" : "normal");
            if (label === "Estimated Amount") {
                doc.setTextColor(2, 132, 199);
            } else {
                doc.setTextColor(15, 23, 42);
            }
            doc.text(wrapped, 205, y + 3);
            y += rowH + 4;
        });

        // Branded Footer Box: Stay Connected with Elite Drone
        doc.setFillColor(7, 20, 38);
        doc.roundedRect(32, 718, pageW - 64, 92, 12, 12, "F");
        doc.setTextColor(125, 211, 252);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text("Stay Connected with Elite Drone", pageW / 2, 748, { align: "center" });

        doc.setTextColor(226, 232, 240);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text("WhatsApp Support: +91 8148071757  |  Email: elitedrones.collab@gmail.com", pageW / 2, 770, { align: "center" });
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(8.5);
        doc.text("DGCA Compliant Commercial Aerial Cinematography • Please share this PDF on WhatsApp", pageW / 2, 790, { align: "center" });

        const pdfDataUri = doc.output("datauristring");
        if (download) {
            doc.save(`EliteDrone-Booking-${booking.bookingId}.pdf`);
        }
        return pdfDataUri;
    } catch (err) {
        console.error("Failed to generate booking PDF:", err);
        return null;
    }
}

function buildAdminWhatsAppUrl(booking) {
    const lines = [
        "*NEW DRONE BOOKING - ELITE DRONE SERVICE*",
        `Booking ID: ${booking.bookingId}`,
        `Customer: ${booking.customerName}`,
        `Mobile: ${booking.mobile || "N/A"}`,
        `Email: ${booking.email}`,
        `Service / Event: ${booking.service}`,
        `Dates: ${formatBookingDateDMY(booking.startDate)} to ${formatBookingDateDMY(booking.endDate)} (${booking.numberOfDays} Days)`,
        `Amount: Rs. ${Number(booking.totalAmount || 0).toLocaleString("en-IN")}`,
        `Payment: ${booking.paymentStatus}`,
        `Address: ${booking.address || booking.location}`,
        "",
        `Please find my attached Booking PDF: EliteDrone-Booking-${booking.bookingId}.pdf`
    ];
    return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function showBookingSuccess(booking, waUrl) {
    const details = document.getElementById("bookingSuccessDetails");
    const flyer = document.getElementById("bookingNotificationFlyer");
    const button = document.getElementById("bookNowBtn");

    if (!bookingSuccess || !details) return;

    const displayDate = booking.date ? formatBookingDate(booking.date) : "Not provided";
    const displayTime = booking.time || "10:00 AM";
    const displayStatus = booking.bookingStatus || "Pending";

    details.innerHTML = `
        <div class="success-detail-row"><span>Booking ID</span><strong>${escapeBookingHtml(booking.bookingId)}</strong></div>
        <div class="success-detail-row"><span>Service / Event</span><strong>${escapeBookingHtml(booking.service || "—")}</strong></div>
        <div class="success-detail-row"><span>Dates</span><strong>${escapeBookingHtml(formatBookingDateDMY(booking.startDate))} to ${escapeBookingDateDMY(booking.endDate)} (${booking.numberOfDays} Days)</strong></div>
        <div class="success-detail-row"><span>Estimated Amount</span><strong>₹${booking.totalAmount.toLocaleString('en-IN')}</strong></div>
        <div class="success-detail-row"><span>Location</span><strong>${escapeBookingHtml(booking.location || "—")}</strong></div>
        <div class="success-detail-row"><span>Payment</span><strong>${escapeBookingHtml(booking.paymentStatus || "—")}</strong></div>
        <div class="success-detail-row"><span>Status</span><strong class="success-confirmed">✓ ${escapeBookingHtml(displayStatus)}</strong></div>
    `;

    const actionsBox = document.getElementById("bookingSuccessActions");
    if (actionsBox) {
        const whatsappHref = waUrl || buildAdminWhatsAppUrl(booking);
        actionsBox.innerHTML = `
            <button type="button" id="downloadBookingPdfBtn" class="btn-otp-action" style="width: auto; padding: 10px 16px; font-size: 0.85rem;">
                Download Booking PDF
            </button>
            <a href="${whatsappHref}" target="_blank" rel="noopener" class="btn-otp-action" style="width: auto; padding: 10px 16px; font-size: 0.85rem; background: #16a34a; color: #fff; border-color: #16a34a; text-decoration: none;">
                Send to Admin WhatsApp
            </a>
        `;
        const pdfBtn = document.getElementById("downloadBookingPdfBtn");
        if (pdfBtn) pdfBtn.addEventListener("click", () => generateBookingPdf(booking));
    }

    // Hide the form fields and show the success card
    Array.from(bookingForm.children).forEach(child => {
        if (child !== bookingSuccess) {
            child.classList.add("hidden");
        }
    });

    bookingSuccess.classList.remove("hidden");
    bookingSuccess.scrollIntoView({ behavior: "smooth", block: "center" });

    if (button) button.disabled = true;

    if (flyer) {
        setTimeout(() => flyer.classList.add("flyer-active"), 400);
    }

    setTimeout(() => {
        sessionStorage.setItem("eliteDroneBookingHandoff", JSON.stringify({
            bookingId: booking.bookingId,
            userId: booking.userId,
            startedAt: Date.now()
        }));
        window.location.replace("index.html");
    }, 12000);
}

function formatBookingDateDMY(value) {
    const clean = String(value || "").slice(0, 10);
    const parts = clean.split("-");
    return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : clean;
}

function formatBookingDate(value) {
    const d = new Date(`${value}T00:00:00`);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function escapeBookingHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "'": "&#39;",
        '"': "&quot;"
    }[char]));
}

/* ============================================================
   LOCAL STORAGE - SAVE
============================================================ */

function saveBookingData() {
    const selectedPayment = document.querySelector('input[name="paymentMethod"]:checked');
    const data = {
        name: nameInput ? nameInput.value : "",
        gender: genderInput ? genderInput.value : "",
        age: ageInput ? ageInput.value : "",
        eventType: eventInput ? eventInput.value : "",
        otherEvent: otherEventInput ? otherEventInput.value : "",
        startDate: startDateInput ? startDateInput.value : "",
        endDate: endDateInput ? endDateInput.value : "",
        numberOfDays: daysInput ? daysInput.value : "",
        address: addressInput ? addressInput.value : "",
        bookingMobile: bookingMobileInput ? bookingMobileInput.value : "",
        email: mobileInput ? mobileInput.value : "",
        paymentMethod: selectedPayment ? selectedPayment.value : ""
    };

    localStorage.setItem("eliteDroneBookingForm", JSON.stringify(data));
}

/* ============================================================
   LOCAL STORAGE - LOAD
============================================================ */

function loadBookingData() {
    const saved = localStorage.getItem("eliteDroneBookingForm");
    if (!saved) return;

    try {
        const data = JSON.parse(saved);

        if (nameInput && data.name) nameInput.value = data.name;
        if (genderInput && data.gender) genderInput.value = data.gender;
        if (ageInput && data.age) ageInput.value = data.age;
        if (eventInput && data.eventType) {
            eventInput.value = data.eventType;
            if (data.eventType === "Other" && otherEventGroup) {
                otherEventGroup.classList.remove("hidden");
                if (otherEventInput && data.otherEvent) otherEventInput.value = data.otherEvent;
            }
        }
        if (startDateInput && data.startDate) {
            startDateInput.value = data.startDate;
            if (endDateInput) endDateInput.min = data.startDate;
        }
        if (endDateInput && data.endDate) endDateInput.value = data.endDate;
        if (addressInput && data.address) addressInput.value = data.address;
        if (bookingMobileInput && data.bookingMobile) {
            bookingMobileInput.value = String(data.bookingMobile).replace(/\D/g, "").slice(-10);
        }
        if (mobileInput && (data.email || data.mobile)) {
            mobileInput.value = data.email || data.mobile;
            if (otpDestDisplay) otpDestDisplay.textContent = mobileInput.value;
        }

        if (data.paymentMethod) {
            const radio = document.querySelector(`input[name="paymentMethod"][value="${data.paymentMethod}"]`);
            if (radio) {
                radio.checked = true;
                if (data.paymentMethod === "online" && onlinePaymentSection) {
                    onlinePaymentSection.classList.remove("hidden");
                    if (offlinePaymentSection) offlinePaymentSection.classList.add("hidden");
                } else if (offlinePaymentSection) {
                    offlinePaymentSection.classList.remove("hidden");
                    if (onlinePaymentSection) onlinePaymentSection.classList.add("hidden");
                }
            }
        }

        calculateDays();

        if (data.paymentMethod === "online") {
            createPaymentOrder();
        }
    } catch (error) {
        console.warn("Unable to restore booking data draft:", error);
    }
}

/* ============================================================
   WELCOME USER & AUTOFILL
============================================================ */

function loadWelcomeUser() {
    const user = getAuthenticatedUser();
    if (!user) return;

    const displayName = user.full_name || user.name || user.username;
    if (welcomeMessage && displayName) {
        welcomeMessage.textContent = `Hello, ${displayName} 👋`;
    }
}

/* ============================================================
   ENTER KEY - PREVENT PAGE REFRESH
============================================================ */

if (bookingForm) {
    bookingForm.addEventListener("keydown", function (event) {
        if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") {
            event.preventDefault();
        }
    });

    bookingForm.addEventListener("input", saveBookingData);
    bookingForm.addEventListener("change", saveBookingData);
}

/* ============================================================
   NETWORK EVENTS
============================================================ */

window.addEventListener("offline", function () {
    showError(paymentNetworkError, "Network connection lost. Please check your internet.");
});

window.addEventListener("online", function () {
    clearError(paymentNetworkError);
});

/* ============================================================
   BACKEND OWNER NOTIFICATION
============================================================ */

async function sendOwnerNotification(bookingData) {
    try {
        const token = localStorage.getItem('token');
        const headers = { "Content-Type": "application/json" };
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const response = await fetch("/api/booking/notify", {
            method: "POST",
            headers: headers,
            credentials: "include",
            body: JSON.stringify(bookingData)
        });

        const result = await response.json();
        if (response.status === 401) {
            console.warn("Booking sync requires login:", result.message);
            return null;
        }
        if (result.success) {
            console.log("✅ Booking synced with database:", result.bookingReference);
        } else {
            console.warn("Booking sync note:", result.message);
        }
        return result;
    } catch (error) {
        console.warn("Could not reach notification endpoint:", error.message);
        return null;
    }
}

/* ============================================================
   INITIAL LOAD
============================================================ */

document.addEventListener("DOMContentLoaded", function () {
    // Always start with a completely clear, fresh booking form on every visit
    localStorage.removeItem("eliteDroneBookingForm");
    if (bookingForm) bookingForm.reset();
    if (onlinePaymentSection) onlinePaymentSection.classList.add("hidden");
    if (offlinePaymentSection) offlinePaymentSection.classList.add("hidden");
    if (otherEventGroup) otherEventGroup.classList.add("hidden");
    if (otpDestDisplay) otpDestDisplay.textContent = "Enter your email above";

    loadWelcomeUser();
    calculateDays();
});

