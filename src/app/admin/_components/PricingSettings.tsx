"use client";

import { useEffect, useState } from "react";
import {
  EMPTY_PRICING,
  effectiveBoxRate,
  type Pricing,
  type Rate,
} from "@/lib/pricing";

type Category = "regular" | "premium";
type Size = {
  id: string;
  label: string;
  count: number;
  is_active: boolean;
};

const money = (n: Rate) => n === null
  ? "Not set"
  : `₹${n.toLocaleString("en-IN",{maximumFractionDigits:2})}`;

const inputValue = (n: Rate | undefined) =>
  n == null ? "" : String(n);

function parse(value: string): Rate {
  return value.trim() === "" ? null : Number(value);
}

export default function PricingSettings({
  onChanged,
}: {
  onChanged: () => Promise<void>;
}) {
  const [saved,setSaved] = useState<Pricing>(EMPTY_PRICING);
  const [regular,setRegular] = useState("");
  const [premium,setPremium] = useState("");
  const [sizes,setSizes] = useState<Size[]>([]);
  const [custom,setCustom] = useState<Record<string,{
    regular:string;
    premium:string;
  }>>({});
  const [busy,setBusy] = useState(true);
  const [ready,setReady] = useState(false);
  const [message,setMessage] = useState("");

  function apply(data: { pricing: Pricing; sizes: Size[] }) {
    setSaved(data.pricing);
    setRegular(inputValue(data.pricing.regular));
    setPremium(inputValue(data.pricing.premium));
    setSizes(data.sizes);
    setCustom(Object.fromEntries(
      Object.entries(data.pricing.boxes).map(([count,rates])=>[
        count,{
          regular:inputValue(rates.regular),
          premium:inputValue(rates.premium),
        }
      ])
    ));
  }

  useEffect(()=>{
    fetch("/api/admin/pricing",{cache:"no-store"})
      .then(async r=>{
        const data=await r.json();
        if(!r.ok) throw Error(data.error);
        apply(data);
        setReady(true);
      })
      .catch(e=>setMessage(e.message))
      .finally(()=>setBusy(false));
  },[]);

  const preview:Pricing={
    regular:parse(regular),
    premium:parse(premium),
    boxes:Object.fromEntries(
      Object.entries(custom)
        .filter(([,rates])=>rates.regular!==""||rates.premium!=="")
        .map(([count,rates])=>[
          count,{
            regular:parse(rates.regular),
            premium:parse(rates.premium),
          }
        ])
    ),
  };

  const valid=[preview.regular,preview.premium,
    ...Object.values(preview.boxes).flatMap(v=>[v.regular,v.premium])
  ].every(n=>n===null||(Number.isFinite(n)&&n>=0&&n<=1000000));

  function changeBox(count:number,category:Category,value:string){
    setMessage("");
    setCustom(prev=>({
      ...prev,
      [count]:{
        ...{regular:"",premium:""},
        ...prev[count],
        [category]:value,
      },
    }));
  }

  async function save(){
    if(!valid||busy||!ready)return;
    setBusy(true);
    setMessage("");

    try{
      const r=await fetch("/api/admin/pricing",{
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(preview),
      });

      const data=await r.json();
      if(!r.ok)throw Error(data.error);

      apply(data);
      window.dispatchEvent(new CustomEvent("pricing-updated", {
        detail: data.pricing
      }));
      await onChanged();
      setMessage("Pricing saved. Category rates updated.");
    }catch(e){
      setMessage(e instanceof Error?e.message:"Could not save pricing.");
    }finally{
      setBusy(false);
    }
  }

  const distinctSizes = sizes.filter((size,index)=>
    sizes.findIndex(s=>s.count===size.count)===index
  ).filter(size=>
    sizes.some(s=>s.count===size.count&&s.is_active)||
    saved.boxes[String(size.count)]
  );

  return <section className="pricing-settings">
    <h2>Pricing</h2>

    <h3>Default rates per piece</h3>
    <div className="pricing-default-grid">
      {(["regular","premium"] as const).map(category=>(
        <label key={category} className={`pricing-default ${category}`}>
          <strong>{category==="regular"?"Regular":"Premium"}</strong>
          <div className="pricing-input">
            <span>₹</span>
            <input
              type="number" inputMode="decimal"
              min="0" max="1000000" step=".01"
              aria-label={`${category} rate per piece`}
              placeholder="Not set"
              value={category==="regular"?regular:premium}
              disabled={busy||!ready}
              onChange={e=>{
                setMessage("");
                if(category==="regular")setRegular(e.target.value);
                else setPremium(e.target.value);
              }}
            />
          </div>
          <small>Per piece · All {category} flavours</small>
        </label>
      ))}
    </div>

    <h3>Custom box prices</h3>
    <p>Box prices automatically follow the per-piece rates. Edit an amount to customise it.</p>

    <div className="pricing-box-list">
      {distinctSizes.map(size=>(
        <article key={size.count} className="pricing-box-card">
          <header>
            <strong>Box of {size.count}</strong>
            <small>{size.count} pieces</small>
          </header>
          <div className="pricing-box-grid">
            {(["regular","premium"] as const).map(category=>{
              const value=custom[size.count]?.[category]||"";
              const automatic=preview[category]===null
                ? null
                : preview[category]!*size.count;
              return <label key={category}>
                <span className={`pricing-category ${category}`}>
                  {category==="regular"?"Regular":"Premium"}
                </span>
                <div className="pricing-input">
                  <span>₹</span>
                  <input
                    type="number" min="0" step=".01"
                    max="1000000" inputMode="decimal"
                    aria-label={`${category} box of ${size.count} price`}
                    placeholder={automatic===null?"Not set":String(automatic)}
                    value={value!==""?value:inputValue(automatic)}
                    disabled={busy||!ready}
                    onChange={e=>changeBox(size.count,category,e.target.value)}
                  />
                </div>
                <small>
                  {value!==""?"Custom":"Automatic"} · {money(
                    effectiveBoxRate(preview,size.count,category)
                  )}
                </small>
                {value!==""&&<button
                  type="button"
                  className="pricing-reset"
                  disabled={busy||!ready}
                  onClick={()=>changeBox(size.count,category,"")}
                >Reset to automatic</button>}
              </label>;
            })}
          </div>
        </article>
      ))}
    </div>

    <p className="pricing-help">
      Mixed boxes use the proportional Regular and Premium box rates.
      Previously saved order totals are not changed.
    </p>

    {!valid&&<p role="alert">Enter valid positive or zero prices.</p>}

    <button
      type="button" className="pricing-save"
      disabled={busy||!ready||!valid}
      onClick={save}
    >{busy?"Please wait…":"Save pricing"}</button>

    {message&&<p role="status" className="pricing-status">{message}</p>}
  </section>;
}
