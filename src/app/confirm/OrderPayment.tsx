"use client";

import { useState } from "react";


const UPI_ID = "sanpix2021@okhdfcbank";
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
  const payable = Number.isFinite(amount) && amount > 0;
  const params = new URLSearchParams({
    pa: UPI_ID,
    pn: "Kavitha Anil",
    am: amount.toFixed(2),
    cu: "INR",
    tn: "Eversweet " + orderId.slice(0, 12)
  }).toString();
  const upi = "upi://pay?" + params;

  async function copy() {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const message = encodeURIComponent(
    "Hi Eversweet! I would like to confirm payment for order " +
    orderId + " (" + money(amount) + ")."
  );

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

  return <section className="customer-payment">
    <p className="eyebrow">STEP 4 · PAYMENT</p>
    <h2>Your order total</h2>
    <strong className="customer-pay-total">{money(amount)}</strong>
    <p>Delivery charges, if applicable, are separate.</p>

    <div className="customer-payment-number">
      <strong>Kavitha Anil</strong><small>Payment phone number</small>
      <strong>{PAYMENT_PHONE}</strong>
    </div>

    <div className="customer-upi-copy">
      <div><small>UPI ID</small><strong>{UPI_ID}</strong></div>
      <button type="button" onClick={copy}>
        {copied ? "Copied ✓" : "Copy"}
      </button>
    </div>

    <p>Open your preferred UPI app</p>
    <div className="customer-upi-apps">
      <a href={"gpay://upi/pay?" + params}>
        <img src="/payment/gpay.png" alt="" className="customer-payment-logo"/><small>Google Pay</small>
      </a>
      <a href={"phonepe://pay?" + params}>
        <img src="/payment/phonepe.png" alt="" className="customer-payment-logo"/><small>PhonePe</small>
      </a>
      <a href={"paytmmp://pay?" + params}>
        <img src="/payment/paytm.png" alt="" className="customer-payment-logo"/><small>Paytm</small>
      </a>
    </div>
    <a className="customer-other-upi" href={upi}>Open another UPI app</a>
    <p>If an app does not open, copy the UPI ID and pay manually.</p>
    <a className="customer-whatsapp"
      href={"https://wa.me/91" + PHONE + "?text=" + message}
      target="_blank" rel="noopener noreferrer">
      Send payment screenshot on WhatsApp
    </a>
    <p>Already paid? Do not pay again. Send your existing payment screenshot.
      Payment is verified separately by Eversweet.</p>
  </section>;
}
