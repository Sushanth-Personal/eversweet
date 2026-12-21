"use client";
import { useEffect, useMemo, useRef, useState } from "react";

import { customerPhone } from "@/lib/customer-phone";
import { indiaToday, deliveryDateOf } from "@/lib/business-date";
import { useDraft } from "./useDraft";
import { EMPTY_PRICING, flavourPieceRate, selectedBoxPrice, type Pricing } from "@/lib/pricing";
import OrderPayment, { money } from "./OrderPayment";

type Product = {
  is_premium?: boolean;
  price?: number | null;
  id: string;
  name: string;
  image_url?: string | null;
  is_available?: boolean;
};
type Box = { id: string; label: string; count: number };
type PlannedBox = {
  key: string;
  box_size_id: string;
  flavours: Record<string, number>;
};
type Form = {
  location: string;
  customer_name: string;
  phone: string;
  address: string;
  customer_maps_url: string;
  delivery_date: string;
  delivery_slot: string;
};
import { useAvailableTimes } from "@/lib/use-available-times";
const today = indiaToday;
const initial: Form = {
  location: "kochi",
  customer_name: "",
  phone: "",
  address: "",
  customer_maps_url: "",
  delivery_date: today(),
  delivery_slot: "",
};

export default function NewConfirmationPage({ draftId }: { draftId?: string }) {
  const [dateLocked, setDateLocked] = useState(false),
    [dates, setDates] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/delivery-dates")
      .then((r) => r.json())
      .then((d) =>
        setDates((d.dates || []).filter((v: string) => v >= today())),
      )
      .catch(() => setDates([]));
  }, []);
  const availableTimes = useAvailableTimes();
  const [form, setForm] = useState(initial),
    [products, setProducts] = useState<Product[]>([]),
    [boxes, setBoxes] = useState<Box[]>([]),
    [plan, setPlan] = useState<PlannedBox[]>([]);
  const [activeKey, setActiveKey] = useState(""),
    [search, setSearch] = useState(""),
    [error, setError] = useState(""),
    [orderId, setOrderId] = useState(""),
    [saving, setSaving] = useState(false),
    [step, setStep] = useState(1);
  const [pricing, setPricing] = useState<Pricing>(EMPTY_PRICING);
  const [savedPrice, setSavedPrice] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("");
  const [paymentReceived, setPaymentReceived] = useState(false);
  const snapshot = JSON.stringify({
    ...form,
    box_selections: plan.map(({ box_size_id, flavours }) => ({
      box_size_id,
      flavours,
    })),
  });
  const draft = useDraft(
    draftId,
    snapshot,
    (data) => {
      setProducts(
        (data.products || []).sort((a: Product, b: Product) =>
          a.name.localeCompare(b.name),
        ),
      );
      setBoxes(data.boxes || []);
      setPricing(data.pricing || EMPTY_PRICING);
      setSavedPrice(Number(data.order?.total_price || 0));
      setPaymentReceived(Boolean(
        data.order?.payment_confirmed_at ||
        data.order?.payment_method === "paid_before_form"
      ));
      if (data.order) {
        const o = data.order;
        setDateLocked(Boolean(o.delivery_date));
        setForm({
          location:
            o.location || (o.source === "trivandrum" ? "trivandrum" : o.source === "kozhikode" ? "kozhikode" : "kochi"),
          customer_name:
            o.customer_name === "Customer details pending"
              ? ""
              : o.customer_name || "",
          phone: o.phone || "",
          address: o.address || "",
          customer_maps_url: o.customer_maps_url || "",
          delivery_date: deliveryDateOf(o),
          delivery_slot: o.delivery_slot || "",
        });
        setPlan(
          (data.plan || []).map((b: any, i: number) => ({
            ...b,
            key: String(i),
          })),
        );
        setStep(1);
      }
    },
    dateLocked,
  );
  const visible = useMemo(
    () =>
      products
        .filter(
          (p) => p.is_available !== false || plan.some((b) => b.flavours[p.id]),
        )
        .filter((p) =>
          p.name.toLowerCase().includes(search.trim().toLowerCase()),
        ),
    [products, search, plan],
  );
  const groups = useMemo(() => {
    const sorted = [...visible].sort((a,b) =>
      a.name.localeCompare(b.name)
    );
    const categories: [string, Product[]][] = [
      ["Premium flavours", sorted.filter(p => p.is_premium)],
      ["Regular flavours", sorted.filter(p => !p.is_premium)],
    ];
    return categories.filter(([, items]) => items.length > 0);
  }, [visible]);
  const [mapPrompt, setMapPrompt] = useState(false);
  const [showBoxSizes, setShowBoxSizes] = useState(false);
  const [flavourCategory, setFlavourCategory] = useState<"premium" | "regular">("premium");
  const active = plan.find((b) => b.key === activeKey) || plan[0],
    activeSize = boxes.find((b) => b.id === active?.box_size_id);
  const used = (b?: PlannedBox) =>
      b ? Object.values(b.flavours).reduce((a, n) => a + n, 0) : 0,
    activeUsed = used(active);
  const total = plan.reduce((n, b) => n + used(b), 0),
    required = plan.reduce(
      (n, b) => n + (boxes.find((x) => x.id === b.box_size_id)?.count || 0),
      0,
    );
  const boxPrices = plan.map(box =>
    selectedBoxPrice(pricing, box, boxes, products)
  );
  const runningPrice = boxPrices.some(value => value === null)
    ? null : boxPrices.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const activePrice = active
    ? selectedBoxPrice(pricing, active, boxes, products) : 0;

  const update = (key: keyof Form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  const moveTo = (n: number) => {
    setError("");
    setStep(n);
    requestAnimationFrame(() =>
      window.scrollTo({ top: 0, behavior: "smooth" }),
    );
  };
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const goBack = () => {
    if (saving || mapPrompt) return;
    if (orderId) {
      setOrderId("");
      moveTo(3);
    } else if (step > 1) {
      moveTo(step - 1);
    }
  };

  const swipeHandlers = {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      swipeStart.current = null;
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 ||
          target.closest("input, textarea, select, button, a, .box-tabs")) return;
      const touch = e.touches[0];
      swipeStart.current = { x: touch.clientX, y: touch.clientY };
    },
    onTouchCancel: () => {
      swipeStart.current = null;
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      const start = swipeStart.current;
      swipeStart.current = null;
      if (!start || !e.changedTouches.length) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = Math.abs(touch.clientY - start.y);
      if (dx > 85 && dx > dy * 1.8 && dy < 65) goBack();
    }
  };

  const addBox = (box: Box) => {
    const key = `${box.id}-${Date.now()}-${plan.length}`;
    setPlan((p) => [...p, { key, box_size_id: box.id, flavours: {} }]);
    setActiveKey(key);
    setSearch("");
    setShowBoxSizes(false);
  };
  const removeBox = (key: string) =>
    setPlan((current) => {
      const next = current.filter((b) => b.key !== key);
      if (key === activeKey) setActiveKey(next[0]?.key || "");
      return next;
    });
  const changeFlavour = (id: string, delta: number) => {
    if (!active || !activeSize) return;
    setPlan((current) =>
      current.map((box) => {
        if (box.key !== active.key) return box;
        const count = used(box);
        if (delta > 0 && count >= activeSize.count) return box;
        const flavours = { ...box.flavours },
          next = Math.max(0, (flavours[id] || 0) + delta);
        if (next) flavours[id] = next;
        else delete flavours[id];
        return { ...box, flavours };
      }),
    );
  };
  const continueBoxes = async () => {
    setSaving(true);
    if (await draft.save()) moveTo(3);
    setSaving(false);
  };
  const continueDetails = async () => {
    if (!customerPhone(form.phone)) {
      setError("Please enter a complete 10-digit phone number.");
      return;
    }
    setError("");
    setSaving(true);
    if (await draft.create(form.customer_name, form.phone)) {
      setDateLocked(Boolean(form.delivery_date));
      moveTo(2);
    }
    setSaving(false);
  };
  async function finishOrder() {
    if (!customerPhone(form.phone)) {
      setMapPrompt(false);
      moveTo(1);
      setError("Please enter a complete 10-digit phone number.");
      return;
    }
    setMapPrompt(false);
    setSaving(true);
    if (await draft.save(JSON.stringify({...JSON.parse(snapshot), submit: true}))) {
      setSavedPrice(Number(draft.savedOrder.current?.total_price || 0));
      setPaymentStatus(draft.savedOrder.current?.status || "");
      setPaymentReceived(Boolean(
        draft.savedOrder.current?.payment_confirmed_at ||
        draft.savedOrder.current?.payment_method === "paid_before_form"
      ));
      setOrderId(draft.id);
      window.scrollTo({top: 0, behavior: "smooth"});
    }
    setSaving(false);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step !== 3) return;
    if (!form.customer_maps_url.trim()) {
      setMapPrompt(true);
      return;
    }
    await finishOrder();
  }
  if (!draft.ready)
    return (
      <main className="confirm-page">
        <div className="confirm-card">Opening your order…</div>
      </main>
    );
  if (draft.locked)
    return (
      <main className="confirm-page">
        <div className="confirm-card">
          <p className="eyebrow">EVERSWEET · YOUR ORDER</p>
          <h1>Your personal order link</h1>
          <p>{draft.locked}</p>
          {draft.error && <p role="alert">{draft.error}</p>}
        </div>
      </main>
    );
  if (orderId)
    return (
      <main className="confirm-page" {...swipeHandlers}>
        <div className="confirm-card confirmation-done">
          <div className="customer-payment-nav">
            <button type="button" onClick={goBack}>
              <span aria-hidden="true">‹</span> Back to delivery
            </button>
            <small>Step 4 of 4</small>
          </div>
          <h1>Your order details are saved</h1>
          <OrderPayment amount={savedPrice} orderId={orderId} status={paymentStatus} paymentReceived={paymentReceived}/>
          <p>
            Keep this private link to edit this order before its date has
            passed. For a new order, please message us.
          </p>
          <button
            type="button"
            className="confirm-submit"
            onClick={() => {
              setOrderId("");
              moveTo(1);
            }}
          >
            Edit my details
          </button>
          <a
            href="https://instagram.com/byeversweet"
            target="_blank"
            rel="noopener noreferrer"
          >
            Follow @byeversweet on Instagram ↗
          </a>
        </div>
      </main>
    );
  return (
    <main className="confirm-page" {...swipeHandlers}>
      <form className={`confirm-card ${step === 2 ? "has-fixed-checkout" : ""}`} onSubmit={submit}>
        <div className="confirm-hero">
          <span>🍡</span>
          <div>
            <p>EVERSWEET · MADE FOR YOU</p>
            <h1>{step === 2 ? "Build your sweet box" : "A little box of happiness"}</h1>
          </div>
        </div>
        <div className="confirm-steps">
          {[
            { n: 1, label: "Details" },
            { n: 2, label: "Boxes" },
            { n: 3, label: "Delivery" },
            { n: 4, label: "Payment" },
          ].map((x) => (
            <div
              className={`${step === x.n ? "active" : ""} ${step > x.n ? "done" : ""}`}
              key={x.n}
            >
              <b>{step > x.n ? "✓" : x.n}</b>
              <span>{x.label}</span>
            </div>
          ))}
        </div>
        <p className={`confirm-note ${step === 2 ? "compact-box-note" : ""}`}>
          {step === 1
            ? "Enter your name and phone number to save your order."
            : step === 2
              ? "Choose your boxes and flavours. You can finish later."
              : "Add your delivery time and location."}
        </p>
        {draft.error && (
          <p className="confirm-error" role="alert">
            {draft.error}
          </p>
        )}
        {draft.id && (
          <p role="status" className="customer-save-status">{draft.status}</p>
        )}
        {step === 2 && (
          <div className="confirm-step-panel">
            <section className="box-choice-section">
              <div className="customer-box-toolbar">
                <h2>Your boxes</h2>
                <button type="button"
                  className="customer-add-box"
                  aria-expanded={showBoxSizes || !plan.length}
                  onClick={() => setShowBoxSizes(v => !v)}>
                  {showBoxSizes && plan.length ? "Close" : "+ Add another box"}
                </button>
              </div>
              {(showBoxSizes || !plan.length) && <div className="box-choice-grid">
                {[4, 5, 6, 8].map((size) => {
                  const box = boxes.find(
                    (b) => b.count === size && (b as any).is_active !== false,
                  );
                  return (
                    <button
                      type="button"
                      disabled={!box}
                      key={size}
                      onClick={() => box && addBox(box)}
                    >
                      <b>＋ {size}</b>
                      <small>piece box</small>
                    </button>
                  );
                })}
              </div>}
            </section>
            {plan.length > 0 && (
              <section className="box-builder">
                <div className={`box-tabs ${plan.length === 1 ? "single-box" : ""}`}>
                  {plan.map((box, i) => {
                    const size = boxes.find((b) => b.id === box.box_size_id),
                      count = used(box);
                    return (
                      <button
                        type="button"
                        className={box.key === active?.key ? "active" : ""}
                        aria-pressed={box.key === active?.key}
                        onClick={() => setActiveKey(box.key)}
                        key={box.key}
                      >
                        <small>BOX {i + 1}</small>
                        <b>{size?.count} pieces</b>
                        <span
                          className={count === size?.count ? "complete" : ""}
                        >
                          {count}/{size?.count}
                        <small className="customer-box-price">{money(boxPrices[i])}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {active && activeSize && (
                  <>
                    <div className="customer-active-box">
                    <div className="active-box-heading">
                      <div className="customer-active-box-info">
                        <h2>Box {plan.indexOf(active) + 1} · {activeSize.count} pieces</h2>
                        <small className={activeUsed === activeSize.count ? "box-filled" : ""}>
                          {activeUsed === activeSize.count
                            ? "✓ Box complete"
                            : `${activeSize.count - activeUsed} pieces remaining`}
                        </small>
                      </div>
                      <strong className="customer-active-price">{money(activePrice)}</strong>
                      <button
                        type="button"
                        onClick={() => removeBox(active.key)}
                      >
                        Remove
                      </button>
                    </div>
                    {activeUsed > 0 && (
                      <div className="selected-flavour-chips chosen-box">

                        {products
                          .filter((p) => active.flavours[p.id])
                          .map((p) => (
                            <button
                              type="button"
                              onClick={() => changeFlavour(p.id, -1)}
                              key={p.id}
                            >
                              <strong>{active.flavours[p.id]}×</strong>
                              {p.name}
                              <span>−</span>
                            </button>
                          ))}
                      </div>
                    )}
                    </div>
                    <div className="customer-flavour-heading">
                      <h2>Choose your flavours</h2>
                      <span className={activeUsed === activeSize.count ? "complete" : ""}>
                        {activeUsed}/{activeSize.count} filled
                      </span>
                    </div>
                    <div className="customer-category-tabs" aria-label="Flavour category">
                      {(["premium", "regular"] as const).map(category => (
                        <button
                          type="button"
                          key={category}
                          className={`${category} ${flavourCategory === category ? "active" : ""}`}
                          aria-pressed={flavourCategory === category}
                          onClick={() => {
                            setFlavourCategory(category);
                            setSearch("");
                          }}
                        >
                          <strong>{category === "premium" ? "♛ Premium" : "Regular"}</strong>
                          <small>{products.filter(p =>
                            Boolean(p.is_premium) === (category === "premium") &&
                            p.is_available !== false
                          ).length} flavours</small>
                        </button>
                      ))}
                    </div>
                    <div className="flavour-tools">
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={`Search ${flavourCategory} flavours…`}
                      />

                    </div>
                    <div className="alphabetical-flavours">
                      {groups.filter(([letter]) =>
                        letter === (flavourCategory === "premium" ? "Premium flavours" : "Regular flavours")
                      ).map(([letter, items]) => (
                        <section
                          className={`flavour-letter-group flavour-category-group ${
                            letter === "Premium flavours" ? "premium-group" : "regular-group"
                          }`}
                          key={letter}
                          aria-label={letter}
                        >

                          <div className="flavour-grid flavour-quantity-grid">
                            {items.map((p) => {
                              const qty = active.flavours[p.id] || 0;
                              return (
                                <div
                                  className={`flavour-choice text-flavour-card ${qty ? "checked" : ""}`}
                                  key={p.id}
                                >
                                  <div className="customer-flavour-name">
                                    <span>{p.name}</span>
                                    <small>{money(flavourPieceRate(pricing, activeSize.count, p))} / piece</small>
                                  </div>
                                  {p.is_available === false && (
                                    <small>
                                      Previously selected · unavailable
                                    </small>
                                  )}
                                  <div className="flavour-piece-stepper">
                                    <button
                                      type="button"
                                      aria-label={`Remove one ${p.name}`}
                                      disabled={!qty}
                                      onClick={() => changeFlavour(p.id, -1)}
                                    >
                                      −
                                    </button>
                                    <b>{qty}</b>
                                    <button
                                      type="button"
                                      aria-label={`Add one ${p.name}`}
                                      disabled={
                                        p.is_available === false ||
                                        activeUsed >= activeSize.count
                                      }
                                      onClick={() => changeFlavour(p.id, 1)}
                                    >
                                      ＋
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                    {!visible.length && (
                      <p className="no-flavour-results">No matching flavour</p>
                    )}
                  </>
                )}
              </section>
            )}
            {plan.length > 0 && (
              <div className="box-plan-total">
                <b>
                  {plan.length} box{plan.length === 1 ? "" : "es"}
                </b>
                <span>
                  {total}/{required} pieces arranged
                </span>
              </div>
            )}
            {error && <div className="confirm-error">{error}</div>}
            <div className="step-actions">
              <button
                type="button"
                className="step-back"
                onClick={() => moveTo(1)}
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                className="confirm-submit"
                onClick={continueBoxes}
              >
                Continue
              </button>
            </div>
          </div>
        )}
        {step === 1 && (
          <section>
            <h2>Who is this order for?</h2>
            <label>
              <span>Name</span>
              <input
                autoComplete="name"
                value={form.customer_name}
                onChange={(e) => update("customer_name", e.target.value)}
              />
            </label>
            <label>
              <span>Phone number</span>
              <input
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
              />
            </label>
            {dateLocked ? (
              <div className="fixed-order-date">
                <small>YOUR RESERVED DATE</small>
                <strong>
                  {form.delivery_date} ·{" "}
                  {form.location === "trivandrum" ? "Trivandrum" : form.location === "kozhikode" ? "Kozhikode" : "Kochi"}
                </strong>
                <p>
                  This date is fixed. Please contact Eversweet to reschedule or
                  place a new order.
                </p>
              </div>
            ) : (
              <>
                <h2>Where and when?</h2>
                <div className="location-toggle">
                  {["kochi", "trivandrum", "kozhikode"].map((city) => (
                    <button
                      type="button"
                      key={city}
                      aria-pressed={form.location === city}
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          location: city,
                          delivery_date: "",
                        }))
                      }
                    >
                      {city === "kochi" ? "Kochi" : city === "kozhikode" ? "Kozhikode" : "Trivandrum"}
                    </button>
                  ))}
                </div>
                <label>
                  <span>Order date</span>
                  {form.location !== "trivandrum" ? (
                    <input
                      type="date"
                      min={today()}
                      value={form.delivery_date}
                      onChange={(e) => update("delivery_date", e.target.value)}
                    />
                  ) : (
                    <select
                      value={form.delivery_date}
                      onChange={(e) => update("delivery_date", e.target.value)}
                    >
                      <option value="">Choose an available date</option>
                      {dates.map((date) => (
                        <option key={date} value={date}>
                          {date}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
                {form.location === "trivandrum" && !dates.length && (
                  <p>
                    No Trivandrum dates are available. You can finish other
                    details and contact us for a date.
                  </p>
                )}
                <p className="field-help">
                  Once saved, contact us if you need to change the date.
                </p>
              </>
            )}
            <button
              type="button"
              disabled={saving}
              className="confirm-submit"
              onClick={continueDetails}
            >
              {saving ? "Saving…" : "Continue"}
            </button>
          </section>
        )}
        {step === 3 && (
          <div className="confirm-step-panel">
            <section>
              <h2>When and where?</h2>
              <p>
                {form.location === "trivandrum" ? "Trivandrum" : form.location === "kozhikode" ? "Kozhikode" : "Kochi"} ·{" "}
                {form.delivery_date || "Date not chosen"}{" "}
                {dateLocked ? (
                  <small> Date fixed · contact us to reschedule</small>
                ) : (
                  <button type="button" onClick={() => moveTo(1)}>
                    Choose date
                  </button>
                )}
              </p>
              <label>
                <span>{form.location === "trivandrum" ? "Delivery" : "Time"}</span>
                {form.location === "trivandrum" ? <p>No time selection needed for Trivandrum.</p> : <>
                <select
                  value={form.delivery_slot}
                  onChange={(e) => update("delivery_slot", e.target.value)}
                >
                  <option value="">Choose a time</option>
                  {form.delivery_slot && !availableTimes(form.location).includes(form.delivery_slot) && <option value={form.delivery_slot}>{form.delivery_slot} (existing)</option>}
                  {availableTimes(form.location).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                </>}
              </label>
              <label>
                <span>Address</span>
                <textarea
                  rows={3}
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  placeholder="House, street, area and landmark"
                />
              </label>
              <label>
                <span>Google Maps location link</span>
                <input
                  type="url"
                  value={form.customer_maps_url}
                  onChange={(e) => update("customer_maps_url", e.target.value)}
                  placeholder="Paste the shared map link"
                />
              </label>
              <p className="field-help">
                In Google Maps, tap Share → Copy link, then paste it here.
              </p>
            </section>
            {error && <div className="confirm-error">{error}</div>}
            <div className="step-actions">
              <button
                type="button"
                className="step-back"
                onClick={() => moveTo(2)}
              >
                Back
              </button>
              <button className="confirm-submit" disabled={saving}>
                {saving ? "Saving your order…" : "Continue to payment"}
              </button>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="customer-fixed-checkout">
            <div className="customer-checkout-inner">
              <button type="button"
                className="customer-checkout-back"
                aria-label="Back to details"
                onClick={() => moveTo(1)}>‹</button>
              <div className="customer-checkout-amount" aria-live="polite">
                <small>Order total · {total}/{required} pieces</small>
                <strong>{money(runningPrice)}</strong>
              </div>
              <button type="button"
                className="customer-checkout-next"
                disabled={saving || !plan.length || !required ||
                  plan.some(b => used(b) !== boxes.find(x => x.id === b.box_size_id)?.count)}
                onClick={continueBoxes}>
                {saving ? "Saving…" : "Continue →"}
              </button>
            </div>
          </div>
        )}
        {step === 1 && error && (
          <p className="confirm-error" role="alert">
            {error}
          </p>
        )}
        {mapPrompt && (
          <div className="map-confirm-backdrop">
            <section
              className="map-confirm-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="map-confirm-title"
            >
              <div className="map-dialog-icon" aria-hidden="true">⌖</div>
              <h2 id="map-confirm-title">
                Missing Google Maps link
              </h2>
              <p>
                Sharing your location helps us deliver your order without delays.
              </p>
              <button
                type="button"
                className="confirm-submit"
                onClick={() => {
                  setMapPrompt(false);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLInputElement>('input[type="url"]')
                      ?.focus(),
                  );
                }}
              >
                Add location link
              </button>
              <button
                type="button"
                className="step-back"
                disabled={saving}
                onClick={() => void finishOrder()}
              >
                Continue without link
              </button>
            </section>
          </div>
        )}
      </form>
    </main>
  );
}
