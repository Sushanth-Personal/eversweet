"use client";
import PickupCodeSettings from "./PickupCodeSettings";
import DeliveryDatesSettings from "./DeliveryDatesSettings";
import AvailableTimesSettings from "./AvailableTimesSettings";
import PricingSettings from "./PricingSettings";
import {useState} from "react";
import {FlavourImage} from "@/components/FlavourImage";
import type {Product} from "@/lib/types";
function FlavourRow({
 product,onSave,busy,expanded,onToggle
}:{
 product:Product;
 onSave:(v:Record<string,unknown>)=>Promise<void>;
 busy:boolean;
 expanded:boolean;
 onToggle:()=>void;
}){
 const [name,setName]=useState(product.name);
 const [image,setImage]=useState(product.image_url||"");
 const [available,setAvailable]=useState(product.is_available);
 const [premium,setPremium]=useState(Boolean(product.is_premium));


 const dirty=name!==product.name ||
 image!==(product.image_url||"") ||
 available!==product.is_available ||
 premium!==Boolean(product.is_premium);

 return <article className={`compact-flavour ${expanded?"expanded":""}`}>
  <button type="button" className="compact-flavour-summary"
   aria-expanded={expanded} onClick={onToggle}>
   <div className="compact-flavour-image">
    <FlavourImage name={product.name} imageUrl={product.image_url}/>
   </div>
   <div className="compact-flavour-info">
    <strong>{product.name}</strong>
    <span className="compact-flavour-rate">
     {Number(product.price)>0
      ? `₹${Number(product.price).toLocaleString("en-IN")} / piece`
      : "Rate not set"}
    </span>
    <small className={product.is_available?"flavour-online":"flavour-offline"}>
     <i/>{product.is_available?"Available":"Unavailable"}
     {dirty?" · Unsaved changes":""}
    </small>
   </div>
   <span className="compact-flavour-chevron">{expanded?"⌃":"⌄"}</span>
  </button>

  {expanded&&<fieldset className="compact-flavour-editor" disabled={busy}>
   <label>Flavour name
    <input value={name} onChange={e=>setName(e.target.value)}/>
   </label>

   <label>Category</label>
   <div className="flavour-category-buttons">
    <button type="button" aria-pressed={!premium}
     onClick={()=>setPremium(false)}>Regular</button>
    <button type="button" aria-pressed={premium}
     onClick={()=>setPremium(true)}>Premium</button>
   </div>

   <div className="flavour-central-rate">
    <span>Catalogue rate per piece</span>
    <strong>₹{Number(product.price||0).toLocaleString("en-IN")}</strong>
    <small>Manage category rates in the Pricing tab.</small>
   </div>

   <label className="flavour-availability-toggle">
    <span>Available to customers</span>
    <input type="checkbox" role="switch" checked={available}
     onChange={e=>setAvailable(e.target.checked)}/>
   </label>

   <label>Image URL (optional)
    <input type="url" value={image}
     placeholder="https://..."
     onChange={e=>setImage(e.target.value)}/>
   </label>

   <button type="button" className="compact-flavour-save"
    disabled={!dirty||busy||!name.trim()}
    onClick={()=>onSave({
     id:product.id,name,image_url:image,
     is_available:available,is_premium:premium
    })}>
    {busy?"Saving…":"Save changes"}
   </button>
  </fieldset>}
 </article>;
}
export function FlavourSettingsModal({products,onClose,onChanged}:{products:Product[];onClose:()=>void;onChanged:()=>Promise<void>}){
 const[section,setSection]=useState("pickup");
 const[expandedId,setExpandedId]=useState<string|null>(null);
 const[category,setCategory]=useState("all");
 const[name,setName]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[query,setQuery]=useState("");
 async function send(method:string,body:Record<string,unknown>){setBusy(true);setMessage("");try{const response=await fetch("/api/admin/flavours",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),data=await response.json();if(!response.ok)throw Error(data.error);await onChanged();if(method==="POST")setName("");setMessage("Saved. Customer forms use this catalogue when opened or refreshed.")}catch(e){setMessage(e instanceof Error?e.message:"Could not save")}finally{setBusy(false)}}
 return <div className="order-modal-backdrop"><section className="flavour-settings" role="dialog" aria-modal="true" aria-label="Settings"><header><div><small>WORKSPACE</small><h2>Settings</h2><p>Manage pickup locations, dates, available times and your catalogue.</p></div><button onClick={onClose} aria-label="Close settings">✕</button></header><nav className="settings-tabs" aria-label="Settings sections">{[["pickup","Pickup locations"],["dates","Delivery dates"],["times","Available times"],["flavours","Flavours"],["pricing","Pricing"]].map(([id,label])=><button type="button" key={id} aria-pressed={section===id} onClick={()=>setSection(id)}>{label}</button>)}</nav><div className="settings-panel">{section==="pickup"?<PickupCodeSettings/>:section==="dates"?<DeliveryDatesSettings/>:section==="times"?<AvailableTimesSettings/>:section==="pricing"?<PricingSettings onChanged={onChanged}/>:<><div className="compact-catalogue">
 <div className="compact-catalogue-heading">
  <h2>Flavour catalogue</h2>
  <small>{products.length} flavours</small>
 </div>
 <div className="add-flavour-row">
  <input aria-label="New flavour name" value={name}
   onChange={e=>setName(e.target.value)}
   placeholder="New flavour name"/>
  <button disabled={busy||!name.trim()}
   onClick={()=>send("POST",{name})}>+ Add</button>
 </div>

 <input className="compact-flavour-search" type="search"
  aria-label="Search catalogue" placeholder="Search flavours…"
  value={query} onChange={e=>setQuery(e.target.value)}/>

 <div className="compact-catalogue-filters">
  {["all","premium","regular"].map(c=>
   <button type="button" key={c} aria-pressed={category===c}
    onClick={()=>setCategory(c)}>
    {c==="all"?"All flavours":c==="premium"?"Premium":"Regular"}
   </button>
  )}
 </div>

 {message&&<p className="compact-catalogue-status" role="status">{message}</p>}

 {["premium","regular"].filter(c=>category==="all"||category===c).map(c=>{
  const items=products.filter(p=>
   Boolean(p.is_premium)===(c==="premium") &&
   p.name.toLowerCase().includes(query.toLowerCase())
  ).sort((a,b)=>a.name.localeCompare(b.name));

  if(!items.length)return null;

  return <section key={c} className={`compact-catalogue-group ${c}`}>
   <h3>{c==="premium"?"Premium flavours":"Regular flavours"}
    <span>{items.length}</span>
   </h3>
   {items.map(p=><FlavourRow
    key={p.id+JSON.stringify([p.name,p.image_url,p.is_available,p.is_premium,p.price])}
    product={p} busy={busy}
    expanded={expandedId===p.id}
    onToggle={()=>setExpandedId(expandedId===p.id?null:p.id)}
    onSave={v=>send("PATCH",v)}
   />)}
  </section>;
 })}

 {!products.some(p=>
  (category==="all"||Boolean(p.is_premium)===(category==="premium")) &&
  p.name.toLowerCase().includes(query.toLowerCase())
 )&&<p className="compact-catalogue-status">No matching flavours.</p>}
 </div></>}</div></section></div>;
}
