"use client";

import { useRef, useState } from "react";
import type { ExtOrder } from "../_lib/constants";
import { mapLink } from "@/lib/order-draft";

export default function BulkDeliveryCopy({
  orders,
}: {
  orders: ExtOrder[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [fulfillmentOverrides, setFulfillmentOverrides] =
    useState<Record<string, "Pickup" | "Delivery">>({});


  const chosen = orders.filter(o => selected.includes(o.id));

  function open() {
    setSelected([]);
    setMessage("");
    dialog.current?.showModal();
  }

  function toggle(id: string) {
    setSelected(current =>
      current.includes(id)
        ? current.filter(value => value !== id)
        : [...current, id]
    );
    setMessage("");
  }

  function fulfillment(o: ExtOrder): "Pickup" | "Delivery" {
    if (fulfillmentOverrides[o.id]) {
      return fulfillmentOverrides[o.id];
    }

    const details = [
      o.customer_name,
      o.address,
      o.delivery_slot,
      o.batch_label,
    ].filter(Boolean).join(" ");

    const pickupPattern =
      /\b(?:pick[\s-]*up|pick|collect(?:ion|ing)?|self[\s-]*collect(?:ion)?|take[\s-]*away|pik[\s-]*up|pic[\s-]*up|pck[\s-]*up)\b/i;

    if (pickupPattern.test(details)) return "Pickup";

    return o.fulfillment_type === "pickup"
      ? "Pickup"
      : "Delivery";
  }

  function changeFulfillment(o: ExtOrder) {
    const current = fulfillment(o);
    const next = current === "Pickup" ? "Delivery" : "Pickup";
    const number = orders.findIndex(order => order.id === o.id) + 1;

    if (window.confirm(
      `Change Customer ${number} from ${current} to ${next}?`
    )) {
      setFulfillmentOverrides(previous => ({
        ...previous,
        [o.id]: next,
      }));
      setMessage("");
    }
  }

  const pickupOrders = orders.filter(o => fulfillment(o) === "Pickup");
  const deliveryOrders = orders.filter(o => fulfillment(o) === "Delivery");

  function selectGroup(group: ExtOrder[]) {
    setSelected(group.map(o => o.id));
    setMessage("");
  }

  function groupSelected(group: ExtOrder[]) {
    return group.length > 0 &&
      chosen.length === group.length &&
      group.every(o => selected.includes(o.id));
  }

  function formatOrder(o: ExtOrder) {
    return [
      `Customer ${orders.findIndex(order => order.id === o.id) + 1}`,
      fulfillment(o),
      o.customer_name || "Name not provided",
      o.phone || "Phone not provided",
      o.address || "Address not provided",
      mapLink(o.notes) || "Google Maps link not provided",
    ].join("\n");
  }

  async function shareDeliveryRun() {
    if (!chosen.length) return;

    try {
      setMessage("Creating delivery link…");

      const response = await fetch("/api/delivery-runs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          stops: chosen.map(o => ({
            id: o.id,
            number: orders.findIndex(v => v.id === o.id) + 1,
            name: o.customer_name || "",
            phone: o.phone || "",
            address: o.address || "",
            map: mapLink(o.notes) || "",
            fulfillment: fulfillment(o),
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      const url = `${window.location.origin}/delivery/run#${data.token}`;

      try {
        await navigator.clipboard.writeText(url);
        setMessage("Delivery link copied. Share it with your delivery person.");
      } catch {
        window.prompt("Copy this delivery link:", url);
        setMessage("Delivery link created.");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not create delivery link.");
    }
  }

  async function copy() {
    if (!chosen.length) return;

    const text = chosen.map(formatOrder).join("\n\n");

    try {
      await navigator.clipboard.writeText(text);
      setMessage(`${chosen.length} orders copied successfully.`);
    } catch {
      setMessage("Could not copy. Please try again.");
    }
  }

  return (
    <div className="bulk-delivery-copy">
      <button
        type="button"
        className="production-primary bulk-delivery-trigger"
        disabled={!orders.length}
        onClick={open}
      >
        Copy delivery details
      </button>

      <dialog
        ref={dialog}
        className="bulk-delivery-dialog"
        aria-labelledby="bulk-delivery-title"
      >
        <header>
          <h2 id="bulk-delivery-title">Copy delivery details</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </header>

        <p>Select the orders you want to copy.</p>

        <div className="bulk-delivery-summary">
          {[
            { label: "Total orders", group: orders, type: "all" },
            { label: "Pickup", group: pickupOrders, type: "pickup" },
            { label: "Delivery", group: deliveryOrders, type: "delivery" },
          ].map(({ label, group, type }) => (
            <button
              key={type}
              type="button"
              className={`bulk-summary-card ${type} ${groupSelected(group) ? "active" : ""}`}
              aria-pressed={groupSelected(group)}
              disabled={!group.length}
              onClick={() => selectGroup(group)}
            >
              <strong>{group.length}</strong>
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="bulk-delivery-toolbar">
          <span>{chosen.length} of {orders.length} selected</span>
          <button
            type="button"
            onClick={() => {
              setSelected(
                chosen.length === orders.length
                  ? []
                  : orders.map(o => o.id)
              );
              setMessage("");
            }}
          >
            {chosen.length === orders.length
              ? "Deselect all"
              : "Select all"}
          </button>
        </div>

        <div className="bulk-delivery-list">
          {orders.map((o, index) => (
            <label
              key={o.id}
              className={`bulk-delivery-row ${selected.includes(o.id) ? "is-selected" : ""}`}
            >
              <div className="bulk-order-heading">
                <input
                  type="checkbox"
                  checked={selected.includes(o.id)}
                  onChange={() => toggle(o.id)}
                  aria-label={`Select ${o.customer_name || "order " + (index + 1)}`}
                />
                <strong>Customer {index + 1}</strong>
                <button
                  type="button"
                  className={`bulk-fulfillment ${fulfillment(o).toLowerCase()}`}
                  title="Click to change pickup or delivery"
                  onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    changeFulfillment(o);
                  }}
                >
                  {fulfillment(o)} ↔
                </button>
              </div>
              <div className="bulk-order-preview">
                {formatOrder(o).split("\n").map((line, i) => (
                  <div
                    key={i}
                    className={line.endsWith("not provided") || line.endsWith("not specified")
                      ? "bulk-missing"
                      : line.startsWith("http")
                        ? "bulk-map"
                        : undefined}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </label>
          ))}
        </div>

        <footer>
          <button
            type="button"
            className="production-primary"
            disabled={!chosen.length}
            onClick={copy}
          >
            Copy {chosen.length} selected orders
          </button>
          <button
            type="button"
            className="production-primary"
            disabled={!chosen.length}
            onClick={shareDeliveryRun}
            style={{ marginTop: 8 }}
          >
            Create delivery link
          </button>
          {message && <p role="status">{message}</p>}
        </footer>
      </dialog>
    </div>
  );
}
