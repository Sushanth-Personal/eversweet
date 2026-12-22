"use client";

import { useState } from "react";


const PHONE = "7907044368";
const PAYMENT_PHONE = "9072437343";

export function money(amount: number | null) {
  return amount === null ? "Price unavailable" :
    "₹" + amount.toLocaleString("en-IN", {
      maximumFractionDigits: 2
    });
}

export default function OrderPayment({
  amount, orderId, status, paymentReceived
}: {
  amount: number;
  orderId: string;
  status: string;
  paymentReceived: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [paymentStep, setPaymentStep] = useState(1);
  const [copyError, setCopyError] = useState(false);
  const payable = Number.isFinite(amount) && amount > 0;
  async function copy() {
    try {
      await navigator.clipboard.writeText(PAYMENT_PHONE);
      setCopied(true);
      setCopyError(false);
      setPaymentStep(2);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  const apps = [
    {
      name: "Google Pay",
      image: "/payment/gpay.png",
      android: "intent://#Intent;scheme=tez;package=com.google.android.apps.nbu.paisa.user;end",
      ios: "gpay://"
    },
    {
      name: "PhonePe",
      image: "/payment/phonepe.png",
      android: "intent://#Intent;scheme=phonepe;package=com.phonepe.app;end",
      ios: "phonepe://"
    },
    {
      name: "Paytm",
      image: "/payment/paytm.png",
      android: "intent://#Intent;scheme=paytmmp;package=net.one97.paytm;end",
      ios: "paytmmp://"
    }
  ];

  function openApp(app: typeof apps[number]) {
    window.location.href = /Android/i.test(navigator.userAgent)
      ? app.android : app.ios;
  }

  if (paymentReceived)
    return <section className="customer-payment">
      <div className="customer-payment-received">
        <span className="customer-payment-check">✓</span>
        <h2>Payment received</h2>
        {payable && <strong>{money(amount)}</strong>}
        <p>Your payment is already recorded.
          No additional payment is required for the recorded amount.</p>
        <p>For any changes to your order, please contact Eversweet.</p>
      </div>
    </section>;

  if (!payable || ["paid", "dispatched", "delivered", "cancelled"].includes(status))
    return <section className="customer-payment">
      <h2>Payment details</h2>
      <p>Please contact Eversweet to confirm your payment status.</p>
      <a href={"https://wa.me/91" + PHONE}>Contact on WhatsApp</a>
    </section>;

  return <section className="customer-payment manual-upi-payment">

    <div className="payment-stage-indicator">
      <span className={paymentStep === 1 ? "active" : "done"}>
        {paymentStep === 2 ? "✓" : "1"} · Copy phone number
      </span>
      <span className={paymentStep === 2 ? "active" : ""}>
        2 · Make payment
      </span>
    </div>

    <h2>{paymentStep === 1 ? "Copy payment details" : "Open your payment app"}</h2>

    <div className="payment-amount-card">
      <small>Amount to pay</small>
      <strong className="customer-pay-total">{money(amount)}</strong>
      <small>Delivery charges, if applicable, are separate.</small>
    </div>

    {paymentStep === 1 ? <>
      <div className="customer-payment-number">
        <small>Pay to</small>
        <strong>Kavitha Anil</strong>
      </div>

      <div className="customer-upi-copy">
        <div>
          <small>Payment phone number</small>
          <strong className="selectable-payment-phone">{PAYMENT_PHONE}</strong>
        </div>
      </div>

      <p>Copy the phone number before opening your payment app.</p>

      <button type="button" className="payment-copy-continue" onClick={copy}>
        Copy phone number &amp; continue →
      </button>

      {copyError && <div className="payment-manual-copy" role="alert">
        <p>Please select and copy the phone number manually.</p>
        <button type="button" onClick={() => setPaymentStep(2)}>
          Continue after copying →
        </button>
      </div>}

    </> : <>
      <div className="payment-copy-success">
        {copied ? "✓ phone number copied to clipboard" : "Use the phone number copied manually"}
      </div>

      <div className="customer-upi-copy">
        <div className="payment-recipient-details">
          <small>Pay to</small>
          <strong className="payment-recipient-name">Kavitha Anil</strong>
          <small>Payment phone number</small>
          <strong className="selectable-payment-phone">{PAYMENT_PHONE}</strong>
        </div>
        <button type="button" onClick={copy}>Copy again</button>
      </div>

      {copyError && <p role="alert">Please copy the phone number manually.</p>}

      <div className="customer-upi-apps">
        {apps.map(app => (
          <button type="button" key={app.name} onClick={() => openApp(app)}>
            <img src={app.image} alt="" className="customer-payment-logo"/>
            <small>{app.name}</small>
          </button>
        ))}
      </div>

      <div className="payment-manual-instructions">
        <strong>How to complete your payment</strong>
        <ol>
          <li>Open your preferred UPI app.</li>
          <li>Choose payment using a mobile number.</li>
          <li>Paste the copied phone number.</li>
          <li>Verify the recipient is Kavitha Anil.</li>
          <li>Enter {money(amount)} and complete payment.</li>
        </ol>
      </div>

      <p>If an app does not open, launch it manually from your phone.</p>

      <button type="button" className="payment-stage-back"
        onClick={() => setPaymentStep(1)}>
        ‹ Back to payment details
      </button>
    </>}

    {paymentStep === 2 && (
      <div className="payment-instagram-confirmation">
        <strong>Completed your payment?</strong>
        <p>Please share your payment screenshot with us on Instagram.</p>
        <a href="https://www.instagram.com/byeversweet/"
          target="_blank" rel="noopener noreferrer">
          Open Instagram · @byeversweet
        </a>
        <small>Already paid? Please do not pay again.</small>
      </div>
    )}
  </section>;
}
