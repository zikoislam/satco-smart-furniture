'use client';
export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { ShieldAlert, Tag, Factory, DollarSign, MessageSquare, Wrench, Box, Share2 } from 'lucide-react';

type AdminTab = 'aging' | 'fraud' | 'coupons' | 'production' | 'reviews' | 'ops' | 'designs' | 'growth';
const inputCls = 'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const btnCls = 'rounded-lg bg-stone-900 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-stone-700 disabled:opacity-50';

export default function AdminDashboardPage() {
  const locale = useLocale();
  const [tab, setTab] = useState<AdminTab>('ops');
  const [aging, setAging] = useState<any>(null);
  const [blacklist, setBlacklist] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [prodJobs, setProdJobs] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [phoneInput, setPhoneInput] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponValue, setCouponValue] = useState('10');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opsOut, setOpsOut] = useState('');

  const [settlement, setSettlement] = useState({ orderId: '', amountSar: '1000', method: 'BANK_TRANSFER', chequeNumber: '', chequeDueDate: '' });
  const [settlementAction, setSettlementAction] = useState({ settlementId: '', action: 'CLEAR', bankReference: '', bounceReason: '' });
  const [reverse, setReverse] = useState({ settlementId: '', reason: '' });
  const [transfer, setTransfer] = useState({ fromBranchId: '', toBranchId: '', itemType: 'MATERIAL_SHEET', materialSheetId: '', quantity: '1' });
  const [transferId, setTransferId] = useState('');
  const [fx, setFx] = useState({ baseCurrency: 'USD', quoteCurrency: 'SAR', rate: '3.75', effectiveFrom: new Date().toISOString() });
  const [receive, setReceive] = useState({ shipmentId: '', branchId: '' });
  const [recon, setRecon] = useState<any[]>([]);
  const [shipment, setShipment] = useState({ shipmentId: '', status: 'IN_TRANSIT' });
  const [sample, setSample] = useState({ colourSwatchId: '', sampleBoxOrderId: '', approvalId: '', decision: 'APPROVE', rejectedReason: '' });
  const [landed, setLanded] = useState({ shipmentId: '', allocationMethod: 'BY_VALUE', applyToMaterialCost: false });
  const [tier, setTier] = useState({ channel: 'RETAIL', itemKey: '', quantity: '1' });
  const [wholesalePkg, setWholesalePkg] = useState<'PANELS' | 'MARBLE_ONYX' | 'BLUM_HARDWARE' | 'VILLA_B2B'>('PANELS');
  const [wholesaleChannel, setWholesaleChannel] = useState<'telegram' | 'facebook' | 'haraj' | 'snapchat' | 'tiktok' | 'instagram' | 'linkedin'>('snapchat');
  const [dealerSqm, setDealerSqm] = useState<50 | 200 | 500>(200);
  const [storyTopic, setStoryTopic] = useState<'FACTORY_TO_SITE' | 'INSTALL' | 'FINISHING'>('FACTORY_TO_SITE');

  const [customDesigns, setCustomDesigns] = useState<any[]>([]);
  const [newDesign, setNewDesign] = useState({
    nameEn: '',
    nameAr: '',
    roomType: 'BEDROOM',
    interiorStyle: 'CONTEMPORARY_LUXURY',
    widthMm: 3600,
    heightMm: 2800,
    depthMm: 600,
    doorsCount: 6,
    drawersCount: 3,
    carcassColor: '#b68b5a',
    shutterColor: '#c2a382',
    hasIsland: false,
    hasTvUnit: false,
    promptText: '',
    basePriceSar: 7900,
    previewImageUri: '',
  });

  function authHeaders(): Record<string, string> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('satco_access_token') ?? '' : '';
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  }

  async function api(path: string, method = 'GET', body?: unknown) {
    setBusy(true);
    try {
      const res = await fetch(path, { method, headers: authHeaders(), body: body ? JSON.stringify(body) : undefined });
      const json = await res.json().catch(() => ({}));
      setOpsOut(JSON.stringify(json, null, 2));
      setNotice(json.message ?? json.code ?? res.statusText);
      return json;
    } finally { setBusy(false); }
  }

  async function loadTab(activeTab: AdminTab) {
    const headers = authHeaders();
    const get = (u: string) => fetch(u, { headers }).then(r => r.json()).catch(() => null);
    if (activeTab === 'aging') { const r = await get('/api/v1/admin/due-manager/aging'); if (r?.data) setAging(r.data); }
    if (activeTab === 'fraud') { const r = await get('/api/v1/admin/fraud/blacklist'); if (r?.data?.entries) setBlacklist(r.data.entries); }
    if (activeTab === 'coupons') { const r = await get('/api/v1/admin/coupons'); if (r?.data?.coupons) setCoupons(r.data.coupons); }
    if (activeTab === 'production') { const r = await get('/api/v1/production/jobs'); if (r?.data?.jobs) setProdJobs(r.data.jobs); }
    if (activeTab === 'reviews') { const r = await get('/api/v1/reviews'); if (r?.data?.reviews) setReviews(r.data.reviews); }
    if (activeTab === 'designs') { const r = await get('/api/v1/ai-studio/presets'); if (r?.data?.customDesigns) setCustomDesigns(r.data.customDesigns); }
  }
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t === 'designs') setTab('designs');
  }, []);
  useEffect(() => { loadTab(tab); }, [tab]);

  async function handleUploadCustomDesign(e: React.FormEvent) {
    e.preventDefault();
    const res = await api('/api/v1/ai-studio/presets', 'POST', {
      ...newDesign,
      widthMm: Number(newDesign.widthMm),
      heightMm: Number(newDesign.heightMm),
      depthMm: Number(newDesign.depthMm),
      doorsCount: Number(newDesign.doorsCount),
      drawersCount: Number(newDesign.drawersCount),
      basePriceSar: Number(newDesign.basePriceSar) || undefined,
      previewImageUri: newDesign.previewImageUri || undefined,
    });
    if (res?.success) {
      setNewDesign({ ...newDesign, nameEn: '', nameAr: '', promptText: '', previewImageUri: '' });
      loadTab('designs');
    }
  }

  async function handleBlacklistAdd(e: React.FormEvent) { e.preventDefault(); await api('/api/v1/admin/fraud/blacklist', 'POST', { phone: phoneInput, reason: 'MANUAL_ADMIN_BLOCK' }); setPhoneInput(''); loadTab('fraud'); }
  async function handleCreateCoupon(e: React.FormEvent) { e.preventDefault(); const now = new Date(); const nextMonth = new Date(Date.now() + 30 * 86400000); await api('/api/v1/admin/coupons', 'POST', { code: couponCode, discountType: 'PERCENTAGE', discountValue: couponValue, validFrom: now.toISOString(), validUntil: nextMonth.toISOString() }); setCouponCode(''); loadTab('coupons'); }

  const TabBtn = ({ id, icon: Icon, label }: any) => <button onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider ${tab===id?'bg-stone-900 text-white':'border border-stone-200 text-stone-600'}`}><Icon className="h-4 w-4" />{label}</button>;

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed"
      style={{
        backgroundImage:
          "linear-gradient(to bottom, rgba(250, 250, 249, 0.90), rgba(245, 245, 244, 0.94)), url('https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1600&auto=format&fit=crop&q=80')",
      }}
    >
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div><p className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-500">SATCO Admin Control Plane</p><h1 className="mt-1 text-3xl font-extrabold text-stone-900">Operations & Finance</h1></div>
        <a href={`/${locale}`} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-bold">Storefront</a>
      </header>
      {notice && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
      <div className="mb-6 flex flex-wrap gap-2">
        <TabBtn id="aging" icon={DollarSign} label="Aging" /><TabBtn id="fraud" icon={ShieldAlert} label="Fraud" /><TabBtn id="coupons" icon={Tag} label="Coupons" /><TabBtn id="production" icon={Factory} label="Production" /><TabBtn id="reviews" icon={MessageSquare} label="Reviews" /><TabBtn id="ops" icon={Wrench} label="Ops Wiring" /><TabBtn id="designs" icon={Box} label="3D Designs" /><TabBtn id="growth" icon={Share2} label="Marketplace & Wholesale" />
      </div>

      {tab === 'aging' && <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"><h2 className="mb-3 text-base font-bold">Overdue Aging</h2><p className="text-sm text-stone-600">Total overdue: {aging?.totalOverdueSar ?? '0.00'} SAR</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(aging?.buckets ?? {}).map(([k,v]: any) => <div key={k} className="rounded-xl bg-stone-50 p-4"><p className="text-xs uppercase text-stone-500">{k}</p><p className="text-lg font-bold">{v.totalDueSar} SAR</p><p className="text-xs text-stone-500">{v.count} items</p></div>)}</div></div>}
      {tab === 'fraud' && <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"><h2 className="mb-3 text-base font-bold">Fraud Blacklist</h2><form onSubmit={handleBlacklistAdd} className="mb-4 flex gap-2"><input className={inputCls} value={phoneInput} onChange={e=>setPhoneInput(e.target.value)} placeholder="+9665..." /><button className={btnCls}>Block</button></form><div className="space-y-2">{blacklist.map((b:any) => <div key={b.id} className="rounded-lg border border-stone-100 p-3 text-sm"><b>{b.phone}</b> — {b.reason}</div>)}</div></div>}
      {tab === 'coupons' && <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"><h2 className="mb-3 text-base font-bold">Coupons</h2><form onSubmit={handleCreateCoupon} className="mb-4 grid gap-2 sm:grid-cols-3"><input className={inputCls} value={couponCode} onChange={e=>setCouponCode(e.target.value)} placeholder="CODE" /><input className={inputCls} value={couponValue} onChange={e=>setCouponValue(e.target.value)} placeholder="10" /><button className={btnCls}>Create</button></form><div className="space-y-2 text-sm">{coupons.map((c:any) => <div key={c.id} className="flex justify-between rounded-lg border border-stone-100 p-3"><span>{c.code}</span><span>{c.discountValue}%</span></div>)}</div></div>}
      {tab === 'production' && <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"><h2 className="mb-3 text-base font-bold">Production Jobs</h2><div className="space-y-2 text-sm">{prodJobs.map((j:any) => <div key={j.id} className="flex justify-between rounded-lg border border-stone-100 p-3"><span>{j.jobNumber}</span><span>{j.currentStage} · {j.status}</span></div>)}</div></div>}
      {tab === 'reviews' && <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"><h2 className="mb-3 text-base font-bold">Reviews</h2><div className="space-y-2 text-sm">{reviews.map((r:any) => <div key={r.id} className="rounded-lg border border-stone-100 p-3"><b>{r.rating}/5</b> — {r.commentEn ?? 'Verified Buyer'}</div>)}</div></div>}

      {tab === 'ops' && <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3"><h3 className="font-bold">Settlements (BR-FIN-001/002)</h3><input className={inputCls} placeholder="orderId" value={settlement.orderId} onChange={e=>setSettlement({...settlement,orderId:e.target.value})} /><input className={inputCls} placeholder="amountSar" value={settlement.amountSar} onChange={e=>setSettlement({...settlement,amountSar:e.target.value})} /><select className={inputCls} value={settlement.method} onChange={e=>setSettlement({...settlement,method:e.target.value})}>{['BANK_TRANSFER','CASH','CHEQUE','MADA','APPLE_PAY','POS','OTHER'].map(m=><option key={m}>{m}</option>)}</select>{settlement.method==='CHEQUE' && <><input className={inputCls} placeholder="chequeNumber" value={settlement.chequeNumber} onChange={e=>setSettlement({...settlement,chequeNumber:e.target.value})} /><input className={inputCls} placeholder="chequeDueDate ISO" value={settlement.chequeDueDate} onChange={e=>setSettlement({...settlement,chequeDueDate:e.target.value})} /></>}<button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/admin/settlements','POST',{...settlement,amountSar:Number(settlement.amountSar), chequeNumber:settlement.chequeNumber||undefined, chequeDueDate:settlement.chequeDueDate||undefined})}>Record Settlement</button>
        <div className="grid gap-2 sm:grid-cols-2"><input className={inputCls} placeholder="settlementId" value={settlementAction.settlementId} onChange={e=>setSettlementAction({...settlementAction,settlementId:e.target.value})} /><select className={inputCls} value={settlementAction.action} onChange={e=>setSettlementAction({...settlementAction,action:e.target.value})}><option>CLEAR</option><option>DEPOSIT</option><option>BOUNCE</option></select></div><input className={inputCls} placeholder="bankReference / bounceReason" value={settlementAction.bankReference} onChange={e=>setSettlementAction({...settlementAction,bankReference:e.target.value,bounceReason:e.target.value})} /><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/admin/settlements/status','PATCH',{settlementId:settlementAction.settlementId,action:settlementAction.action,bankReference:settlementAction.bankReference||undefined,bounceReason:settlementAction.bounceReason||undefined})}>Transition Settlement</button>
        <div className="grid gap-2 sm:grid-cols-2"><input className={inputCls} placeholder="settlementId to reverse" value={reverse.settlementId} onChange={e=>setReverse({...reverse,settlementId:e.target.value})} /><input className={inputCls} placeholder="reason" value={reverse.reason} onChange={e=>setReverse({...reverse,reason:e.target.value})} /></div><button disabled={busy} className={btnCls} onClick={()=>api(`/api/v1/admin/settlements/${reverse.settlementId}/reverse`,'POST',{reason:reverse.reason})}>Reverse Settlement</button></section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3"><h3 className="font-bold">Stock Transfer (BR-BRN-002)</h3><input className={inputCls} placeholder="fromBranchId" value={transfer.fromBranchId} onChange={e=>setTransfer({...transfer,fromBranchId:e.target.value})} /><input className={inputCls} placeholder="toBranchId" value={transfer.toBranchId} onChange={e=>setTransfer({...transfer,toBranchId:e.target.value})} /><input className={inputCls} placeholder="materialSheetId" value={transfer.materialSheetId} onChange={e=>setTransfer({...transfer,materialSheetId:e.target.value})} /><input className={inputCls} placeholder="quantity" value={transfer.quantity} onChange={e=>setTransfer({...transfer,quantity:e.target.value})} /><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/inventory/transfers','POST',{...transfer,quantity:Number(transfer.quantity)})}>Create Transfer</button><input className={inputCls} placeholder="transferId" value={transferId} onChange={e=>setTransferId(e.target.value)} /><div className="flex flex-wrap gap-2">{['submit','approve','dispatch','receive','cancel'].map(a=><button key={a} disabled={busy} className={btnCls} onClick={()=>api(`/api/v1/inventory/transfers/${transferId}/${a}`,'POST',a==='receive'?{receivedQty:Number(transfer.quantity)}:a==='cancel'?{reason:'Admin cancel'}:undefined)}>{a}</button>)}</div></section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3"><h3 className="font-bold">FX / Shipment (BR-PRC-007/008)</h3><div className="grid gap-2 sm:grid-cols-2"><input className={inputCls} value={fx.baseCurrency} onChange={e=>setFx({...fx,baseCurrency:e.target.value})} /><input className={inputCls} value={fx.quoteCurrency} onChange={e=>setFx({...fx,quoteCurrency:e.target.value})} /></div><div className="grid gap-2 sm:grid-cols-2"><input className={inputCls} value={fx.rate} onChange={e=>setFx({...fx,rate:e.target.value})} /><input className={inputCls} value={fx.effectiveFrom} onChange={e=>setFx({...fx,effectiveFrom:e.target.value})} /></div><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/procurement/fx-rates','POST',{...fx,rate:Number(fx.rate)})}>Upsert FX Rate</button><input className={inputCls} placeholder="shipmentId" value={shipment.shipmentId} onChange={e=>setShipment({...shipment,shipmentId:e.target.value})} /><select className={inputCls} value={shipment.status} onChange={e=>setShipment({...shipment,status:e.target.value})}>{['PLANNED','BOOKED','IN_TRANSIT','ARRIVED_AT_PORT','CUSTOMS_CLEARANCE','RECEIVED_IN_WAREHOUSE','CLOSED','CANCELLED'].map(s=><option key={s}>{s}</option>)}</select><button disabled={busy} className={btnCls} onClick={()=>api(`/api/v1/procurement/shipments/${shipment.shipmentId}/status`,'PATCH',{status:shipment.status})}>Update Shipment Status</button></section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3"><h3 className="font-bold">Sample / Landed Cost / Price Tier</h3><input className={inputCls} placeholder="colourSwatchId" value={sample.colourSwatchId} onChange={e=>setSample({...sample,colourSwatchId:e.target.value})} /><input className={inputCls} placeholder="sampleBoxOrderId" value={sample.sampleBoxOrderId} onChange={e=>setSample({...sample,sampleBoxOrderId:e.target.value})} /><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/sample-box/approval','POST',{colourSwatchId:sample.colourSwatchId,sampleBoxOrderId:sample.sampleBoxOrderId,expiresInDays:90})}>Request Sample Approval</button><div className="grid gap-2 sm:grid-cols-2"><input className={inputCls} placeholder="approvalId" value={sample.approvalId} onChange={e=>setSample({...sample,approvalId:e.target.value})} /><select className={inputCls} value={sample.decision} onChange={e=>setSample({...sample,decision:e.target.value})}><option>APPROVE</option><option>REJECT</option></select></div><input className={inputCls} placeholder="rejectedReason" value={sample.rejectedReason} onChange={e=>setSample({...sample,rejectedReason:e.target.value})} /><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/sample-box/approval','PATCH',{approvalId:sample.approvalId,decision:sample.decision,rejectedReason:sample.rejectedReason||undefined})}>Resolve Approval</button>
        <hr/><input className={inputCls} placeholder="shipmentId for landed cost" value={landed.shipmentId} onChange={e=>setLanded({...landed,shipmentId:e.target.value})} /><select className={inputCls} value={landed.allocationMethod} onChange={e=>setLanded({...landed,allocationMethod:e.target.value})}>{['BY_VALUE','BY_WEIGHT','BY_CBM','EVEN_SPLIT'].map(m=><option key={m}>{m}</option>)}</select><label className="text-sm flex gap-2"><input type="checkbox" checked={landed.applyToMaterialCost} onChange={e=>setLanded({...landed,applyToMaterialCost:e.target.checked})} />Apply to material cost</label><button disabled={busy} className={btnCls} onClick={()=>api(`/api/v1/procurement/shipments/${landed.shipmentId}/allocate-landed-cost`,'POST',{allocationMethod:landed.allocationMethod,applyToMaterialCost:landed.applyToMaterialCost})}>Allocate Landed Cost</button>
        <hr/><div className="grid gap-2 sm:grid-cols-3"><select className={inputCls} value={tier.channel} onChange={e=>setTier({...tier,channel:e.target.value})}>{['RETAIL','WHOLESALE','CONTRACTOR','PROJECT'].map(c=><option key={c}>{c}</option>)}</select><input className={inputCls} placeholder="itemKey" value={tier.itemKey} onChange={e=>setTier({...tier,itemKey:e.target.value})} /><input className={inputCls} placeholder="qty" value={tier.quantity} onChange={e=>setTier({...tier,quantity:e.target.value})} /></div><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/pricing/tiers/resolve','POST',{...tier,quantity:Number(tier.quantity)})}>Resolve Price Tier</button></section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3"><h3 className="font-bold">Reconciliation / Receiving (Hardening)</h3><div className="flex gap-2"><button disabled={busy} className={btnCls} onClick={async()=>{const r=await api('/api/v1/admin/settlements/reconciliation'); if(r?.data?.settlements) setRecon(r.data.settlements);}}>Load Reconciliation</button></div><div className="max-h-56 overflow-auto border rounded-lg text-xs">{recon.map((r:any)=><div key={r.id} className="flex justify-between gap-2 border-b p-2"><span>{r.orderNumber||r.orderId} · {r.method} · {r.status}</span><span>{r.amountSar} SAR / due {r.orderDueSar ?? '-'}</span></div>)}{recon.length===0 && <div className="p-2 text-stone-500">No reconciliation loaded.</div>}</div><input className={inputCls} placeholder="shipmentId to receive" value={receive.shipmentId} onChange={e=>setReceive({...receive,shipmentId:e.target.value})} /><input className={inputCls} placeholder="branchId" value={receive.branchId} onChange={e=>setReceive({...receive,branchId:e.target.value})} /><button disabled={busy} className={btnCls} onClick={()=>api(`/api/v1/procurement/shipments/${receive.shipmentId}/receive`,'POST',{branchId:receive.branchId})}>Receive Shipment to Branch</button><button disabled={busy} className={btnCls} onClick={()=>api('/api/v1/procurement/fx-rates','POST',{action:'refresh',baseCurrency:fx.baseCurrency,quoteCurrency:fx.quoteCurrency,rate:Number(fx.rate),source:'manual_ops'})}>Refresh FX (Manual Source)</button></section>

        <section className="lg:col-span-2 rounded-2xl border border-stone-200 bg-stone-950 p-5 text-stone-100 shadow-sm"><h3 className="font-bold mb-2">Last API Response</h3><pre className="overflow-auto text-xs leading-relaxed">{opsOut || 'No call yet.'}</pre></section>
      </div>}

      {tab === 'designs' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleUploadCustomDesign} className="lg:col-span-7 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-stone-900">Upload Custom 3D Design for AI Room Studio</h2>
              <a href={`/${locale}/ai-studio`} className="text-xs font-bold text-sky-700 underline">Open AI 3D Studio →</a>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="block text-xs font-semibold text-stone-600 mb-1">Design Name (English)</label><input required className={inputCls} value={newDesign.nameEn} onChange={e=>setNewDesign({...newDesign,nameEn:e.target.value})} placeholder="e.g. Jeddah Royal Walk-in Wardrobe" /></div>
              <div><label className="block text-xs font-semibold text-stone-600 mb-1">Design Name (Arabic)</label><input required className={inputCls} value={newDesign.nameAr} onChange={e=>setNewDesign({...newDesign,nameAr:e.target.value})} placeholder="مثال: غرفة ملابس جدة الملكية" /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Room Space</label>
                <select className={inputCls} value={newDesign.roomType} onChange={e=>setNewDesign({...newDesign,roomType:e.target.value})}>
                  <option value="BEDROOM">BEDROOM</option><option value="WALK_IN_CLOSET">WALK_IN_CLOSET</option><option value="MAJLIS">MAJLIS</option><option value="LIVING_ROOM">LIVING_ROOM</option><option value="KITCHEN">KITCHEN</option><option value="HOME_OFFICE">HOME_OFFICE</option><option value="DINING_ROOM">DINING_ROOM</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Interior Style</label>
                <select className={inputCls} value={newDesign.interiorStyle} onChange={e=>setNewDesign({...newDesign,interiorStyle:e.target.value})}>
                  <option value="CONTEMPORARY_LUXURY">CONTEMPORARY_LUXURY</option><option value="NEOCLASSICAL_SAUDI">NEOCLASSICAL_SAUDI</option><option value="MODERN_MINIMALIST">MODERN_MINIMALIST</option><option value="SCANDINAVIAN">SCANDINAVIAN</option><option value="JAPANDI">JAPANDI</option><option value="TRADITIONAL_NAJDI_FUSION">TRADITIONAL_NAJDI_FUSION</option>
                </select>
              </div>
            </div>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
              <div><label className="block text-xs text-stone-600 mb-1">Width (mm)</label><input type="number" className={inputCls} value={newDesign.widthMm} onChange={e=>setNewDesign({...newDesign,widthMm:Number(e.target.value)})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Height (mm)</label><input type="number" className={inputCls} value={newDesign.heightMm} onChange={e=>setNewDesign({...newDesign,heightMm:Number(e.target.value)})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Depth (mm)</label><input type="number" className={inputCls} value={newDesign.depthMm} onChange={e=>setNewDesign({...newDesign,depthMm:Number(e.target.value)})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Doors</label><input type="number" min={1} max={8} className={inputCls} value={newDesign.doorsCount} onChange={e=>setNewDesign({...newDesign,doorsCount:Number(e.target.value)})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Drawers</label><input type="number" min={0} max={6} className={inputCls} value={newDesign.drawersCount} onChange={e=>setNewDesign({...newDesign,drawersCount:Number(e.target.value)})} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="block text-xs text-stone-600 mb-1">Carcass Color</label><input type="color" className="h-10 w-full rounded-lg border border-stone-300" value={newDesign.carcassColor} onChange={e=>setNewDesign({...newDesign,carcassColor:e.target.value})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Shutter Color</label><input type="color" className="h-10 w-full rounded-lg border border-stone-300" value={newDesign.shutterColor} onChange={e=>setNewDesign({...newDesign,shutterColor:e.target.value})} /></div>
              <div><label className="block text-xs text-stone-600 mb-1">Base Price (SAR)</label><input type="number" className={inputCls} value={newDesign.basePriceSar} onChange={e=>setNewDesign({...newDesign,basePriceSar:Number(e.target.value)})} /></div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={newDesign.hasIsland} onChange={e=>setNewDesign({...newDesign,hasIsland:e.target.checked})} /> Include 3D Center Island</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={newDesign.hasTvUnit} onChange={e=>setNewDesign({...newDesign,hasTvUnit:e.target.checked})} /> Include 3D TV Wall Unit</label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">AI Generation Prompt</label>
              <textarea required rows={2} className={inputCls} value={newDesign.promptText} onChange={e=>setNewDesign({...newDesign,promptText:e.target.value})} placeholder="e.g. 3.6m bronze glass wardrobe 6 doors with center island and warm LED" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Optional Reference Photo</label>
              <input type="file" accept="image/*" className="text-xs" onChange={(e)=>{ const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ if(typeof r.result==='string') setNewDesign({...newDesign,previewImageUri:r.result}); }; r.readAsDataURL(f); }} />
            </div>
            <button disabled={busy} className={btnCls}>{busy ? 'Uploading...' : 'Publish Custom 3D Design to AI Studio'}</button>
          </form>

          <div className="lg:col-span-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-stone-900">Uploaded Custom Designs ({customDesigns.length})</h3>
            <p className="text-xs text-stone-500">Note: Login as Staff Admin/Designer if publishing to protected Admin API.</p>
            <div className="space-y-2.5 max-h-[460px] overflow-auto">
              {customDesigns.map((d: any) => (
                <div key={d.id} className="rounded-xl border border-stone-200 p-3 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-stone-900 truncate">{d.nameEn}</div>
                    <div className="text-stone-500">{d.roomType} · {d.widthMm}×{d.heightMm}mm · {d.doorsCount} Doors</div>
                  </div>
                  <button type="button" disabled={busy} onClick={async()=>{ await api(`/api/v1/ai-studio/presets?id=${encodeURIComponent(d.id)}`,'DELETE'); loadTab('designs'); }} className="rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700 font-bold hover:bg-rose-100">Delete</button>
                </div>
              ))}
              {customDesigns.length === 0 && <div className="rounded-xl border border-dashed border-stone-200 p-4 text-center text-xs text-stone-400">No custom admin designs uploaded yet. Built-in Popular 3D Designs are already live in AI Studio.</div>}
            </div>
          </div>
        </div>
      )}

      {tab === 'growth' && (() => {
        const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://satco-smart-furniture-cywd.vercel.app';
        const trackedUrl = `${baseUrl}/${locale}/ai-studio?utm_source=${wholesaleChannel}_group&utm_medium=wholesale&utm_campaign=${wholesalePkg.toLowerCase()}`;
        const pkgMap: Record<typeof wholesalePkg, string> = {
          PANELS: `🏭 عرض الجملة للمقاولين ومصانع الأثاث (SATCO Jeddah & Riyadh)\n✅ ألواح Egger & Formica أصلية بأسعار المصنع\n✅ قص CNC ألماني + شريط ليزر Rehau 1mm\n🎁 استشارة مجانية + تصميم 3D لمشروعك:\n${trackedUrl}`,
          MARBLE_ONYX: `🏛️ توريد وتركيب بديل الرخام والأونيكس المضيء (Onyx & Artificial Marble)\n✅ للمقاولين والفنادق والمطاعم في الرياض وجدة\n🎁 معاينة وتصميم 3D مجاني:\n${trackedUrl}`,
          BLUM_HARDWARE: `🔩 أسعار الجملة لإكسسوارات Blum النمساوية (Tandembox / Aventos HF) + إنارة LED\n✅ توصيل سريع داخل المملكة + فواتير ZATCA 15%\n👉 اطلب تسعيرة المقاولين:\n${trackedUrl}`,
          VILLA_B2B: `🏠 عقود تنفيذ مشاريع الفلل والمكاتب والفنادق (B2B Turnkey)\n✅ خزائن، مطابخ ألمانية، وتكسيات جدارية\n🎁 احجز استشارة + تصميم 3D مجاني:\n${trackedUrl}`,
        };
        const generatedPost = pkgMap[wholesalePkg];
        return (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-stone-900">1. Accessories Marketplace Feeds (Haraj / Noon / Amazon.sa)</h2>
              <p className="text-xs text-stone-500">Download ready CSV/JSON feeds with SAR pricing + 15% ZATCA VAT to upload to Noon, Amazon.sa, or Haraj.</p>
              <div className="flex flex-wrap gap-2">
                <a href="/api/feeds/marketplace?channel=amazon&format=csv" className={btnCls}>Amazon.sa CSV</a>
                <a href="/api/feeds/marketplace?channel=noon&format=csv" className={btnCls}>Noon Seller CSV</a>
                <a href="/api/feeds/marketplace?channel=haraj&format=json" target="_blank" rel="noopener noreferrer" className={btnCls}>Haraj JSON Feed</a>
                <a href="/api/feeds/google-merchant.xml" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100">Google Merchant XML</a>
                <a href="/api/feeds/meta-catalog.xml" target="_blank" rel="noopener noreferrer" className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100">Meta Catalog XML</a>
              </div>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-stone-900">2. Contractor Wholesale Post (Facebook & Telegram Groups)</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                <select className={inputCls} value={wholesalePkg} onChange={e=>setWholesalePkg(e.target.value as any)}>
                  <option value="PANELS">Egger & Formica Bulk Sheets</option>
                  <option value="MARBLE_ONYX">Artificial Marble & Backlit Onyx</option>
                  <option value="BLUM_HARDWARE">Blum Hardware & LED Wholesale</option>
                  <option value="VILLA_B2B">Villa / Hotel / Office B2B Turnkey</option>
                </select>
                <select className={inputCls} value={wholesaleChannel} onChange={e=>setWholesaleChannel(e.target.value as any)}>
                  <option value="snapchat">Snapchat KSA (سناب شات)</option>
                  <option value="tiktok">TikTok KSA</option>
                  <option value="instagram">Instagram Reels</option>
                  <option value="linkedin">LinkedIn B2B Outreach</option>
                  <option value="telegram">Telegram Contractor Group</option>
                  <option value="facebook">Facebook Wholesale Group</option>
                  <option value="haraj">Haraj Listing</option>
                </select>
              </div>
              <textarea readOnly rows={5} className={`${inputCls} bg-stone-50 font-sans text-xs`} value={generatedPost} />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={()=>{ navigator.clipboard?.writeText(generatedPost); setNotice('Wholesale post copied to clipboard!'); }} className={btnCls}>Copy Post</button>
                <a href={`https://t.me/share/url?url=${encodeURIComponent(trackedUrl)}&text=${encodeURIComponent(generatedPost)}`} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-500">Share to Telegram</a>
              </div>
            </section>

            {/* 3. B2B Dealer / Reseller Volume Tiers (50 / 200 / 500 m²) + Sample Kit */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-stone-900">3. B2B Dealer & Reseller Program (m² Tiers)</h2>
                <a href={`/${locale}/sample-box`} className="text-xs font-bold text-amber-700 underline">Send Designer Sample Kit →</a>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { sqm: 50 as const, disc: '8% OFF', rate: 165 },
                  { sqm: 200 as const, disc: '15% OFF', rate: 153 },
                  { sqm: 500 as const, disc: '22% OFF', rate: 140 },
                ]).map((t) => (
                  <button key={t.sqm} type="button" onClick={()=>setDealerSqm(t.sqm)} className={`rounded-xl border p-3 text-left transition ${dealerSqm===t.sqm ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-200 bg-stone-50 text-stone-800'}`}>
                    <div className="text-xs font-black">{t.sqm} m² Tier</div>
                    <div className={`text-[11px] font-bold ${dealerSqm===t.sqm ? 'text-amber-300' : 'text-emerald-700'}`}>{t.disc} · {t.rate} SAR/m²</div>
                  </button>
                ))}
              </div>
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-xs flex justify-between items-center">
                <span>Estimated {dealerSqm} m² Dealer Order (Egger + CNC):</span>
                <strong className="font-mono text-stone-900">{(dealerSqm * (dealerSqm===50 ? 165 : dealerSqm===200 ? 153 : 140)).toLocaleString()} SAR</strong>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="https://www.linkedin.com/search/results/people/?keywords=interior%20designer%20Riyadh%20Jeddah" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-600">LinkedIn: Interior Designers</a>
                <a href="https://www.linkedin.com/search/results/companies/?keywords=fit%20out%20contractor%20engineering%20office%20Saudi%20Arabia" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-blue-900 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800">LinkedIn: Contractors & Offices</a>
              </div>
            </section>

            {/* 4. Snapchat, TikTok & Instagram Reels: "Factory to Site" Short Video Story */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-stone-900">4. Snapchat / TikTok / Reels: Factory-to-Site Stories</h2>
              <select className={inputCls} value={storyTopic} onChange={e=>setStoryTopic(e.target.value as any)}>
                <option value="FACTORY_TO_SITE">🏭 Factory to Site (من المصنع إلى الموقع)</option>
                <option value="INSTALL">🔧 Product Install & Blum Soft-Close</option>
                <option value="FINISHING">✨ Finishing Close-Up (Marble / Backlit Onyx / Egger)</option>
              </select>
              {(() => {
                const storyScripts: Record<typeof storyTopic, string> = {
                  FACTORY_TO_SITE: `🎬 [0-5s] قص ألواح Egger بالليزر CNC في مصنع جدة\n🚚 [5-15s] شحن وتغليف آمن إلى موقع الفيلا في الرياض\n✨ [15-30s] النتيجة النهائية: خزانة فاخرة مع إنارة LED!\n🎁 اطلب تصميمك 3D مجاناً: ${baseUrl}/${locale}/ai-studio?utm_source=${wholesaleChannel}_story&utm_campaign=factory_to_site`,
                  INSTALL: `🎬 [0-10s] تركيب مفصلات Blum ناعمة الإغلاق وأبواب سحاب\n💡 [10-20s] اختبار الجودة والمتانة 100%\n📲 احجز معاينة مجانية: ${baseUrl}/${locale}/ai-studio?utm_source=${wholesaleChannel}_story&utm_campaign=product_install`,
                  FINISHING: `🎬 [0-10s] لقطة قريبة لبديل الرخام والأونيكس المضيء Backlit Onyx\n⚡ [10-25s] تفاصيل شريط الحواف الألماني Rehau 1mm\n🎁 صمم غرفتك بـ 3D الآن: ${baseUrl}/${locale}/ai-studio?utm_source=${wholesaleChannel}_story&utm_campaign=finishing_closeup`,
                };
                const script = storyScripts[storyTopic];
                return (
                  <>
                    <textarea readOnly rows={4} className={`${inputCls} bg-stone-50 font-sans text-xs`} value={script} />
                    <button type="button" onClick={()=>{ navigator.clipboard?.writeText(script); setNotice('Video story script copied!'); }} className={btnCls}>Copy Snapchat / TikTok / Reels Script</button>
                  </>
                );
              })()}
            </section>
          </div>
        );
      })()}
    </main>
    </div>
  );
}
