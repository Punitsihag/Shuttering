import React, { useState } from 'react';
import { X } from 'lucide-react';
import SearchableItemSelect from './SearchableItemSelect';
import VehicleNoAutocomplete from './VehicleNoAutocomplete';
import { useDriverDirectory } from '../../utils/driverDirectory';
import { showTopToast } from './TopToast';

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 pb-2 border-b">
          <h3 className="text-lg font-bold text-[#1e3a8a]">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 cursor-pointer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CoreActionModal({
  modalType,
  onClose,
  sites,
  parties,
  inventory,
  vendors,
  invoices,
  preselectedSiteId,
  onSubmit,
}) {
  const [siteForm, setSiteForm] = useState({
    partyName: parties[0]?.name || '',
    siteName: '',
    gstin: '',
    phone: '',
    address: '',
    rentalType: 'PER_PIECE',
  });

  const [partyForm, setPartyForm] = useState({
    name: '',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
    address: '',
    city: '',
    state: '',
  });

  const [vendorForm, setVendorForm] = useState({
    name: '',
    phone: '',
    gstin: '',
    address: '',
  });

  const [quotationForm, setQuotationForm] = useState({
    partyName: parties[0]?.name || '',
    siteName: '',
    phone: '',
    itemSummary: 'MS Shuttering Plates + Props',
    estimatedQty: 100,
    ratePerDay: 2.5,
    gstPercent: 18,
    terms: 'Standard monthly rental billing.',
  });

  const [agreementForm, setAgreementForm] = useState({
    partyName: parties[0]?.name || '',
    siteName: '',
    rateSummary: 'Per piece per day as per challan',
    terms: 'Material loss charged at replacement cost.',
  });

  const [stockForm, setStockForm] = useState({
    itemName: '',
    category: 'Plates',
    availableQty: 100,
    unitWeightKg: 14.5,
    dailyRate: 2.5,
    unitValue: 850,
  });

  const [stockTxForm, setStockTxForm] = useState({
    inventoryItemId: inventory[0]?.id || '',
    vendorId: vendors[0]?.id || '',
    type: 'PURCHASE',
    quantity: 50,
    unitRate: 800,
    billNo: '',
    notes: '',
  });

  const initialChallanType =
    modalType === 'challan-receive'
      ? 'RECEIVE'
      : modalType === 'challan-excess'
      ? 'RECEIVE_EXCESS'
      : modalType === 'challan-lost'
      ? 'LOST'
      : 'ISSUE';

  const [challanForm, setChallanForm] = useState({
    siteId: preselectedSiteId || sites[0]?.id || '',
    inventoryItemId: inventory[0]?.id || '',
    type: initialChallanType,
    quantity: 10,
    ratePerDay: '',
    transportCharge: 0,
    damagedCharge: 0,
    vehicleNo: '',
    transporterName: '',
    driverMobile: '',
    notes: '',
  });

  const [transferForm, setTransferForm] = useState({
    fromSiteId: preselectedSiteId || sites[0]?.id || '',
    toSiteId: sites[1]?.id || sites[0]?.id || '',
    inventoryItemId: inventory[0]?.id || '',
    quantity: 10,
    vehicleNo: '',
    transporterName: '',
    notes: '',
  });
  const { drivers: savedDrivers, saveDriver } = useDriverDirectory();

  const [chargeForm, setChargeForm] = useState({
    siteId: preselectedSiteId || sites[0]?.id || '',
    chargeType: 'TRANSPORT',
    description: 'Tempo / Cartage Charges',
    amount: 1000,
    gstPercent: 0,
  });

  const [paymentForm, setPaymentForm] = useState({
    siteId: preselectedSiteId || sites[0]?.id || '',
    invoiceId: '',
    amount: '',
    tdsAmount: 0,
    paymentMode: 'UPI',
    referenceNo: '',
    notes: '',
  });

  const [invoiceForm, setInvoiceForm] = useState({
    siteId: preselectedSiteId || sites[0]?.id || '',
    baseAmount: '',
    gstPercent: 18,
  });

  const [bulkForm, setBulkForm] = useState({
    billingFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
    billingTo: new Date().toISOString().slice(0, 10),
    gstPercent: 18,
  });

  const [saleForm, setSaleForm] = useState({
    partyName: '',
    customerGstin: '',
    itemName: '',
    quantity: 10,
    unitPrice: 500,
    gstPercent: 18,
  });

  const [saving, setSaving] = useState(false);

  const runSave = async (url, method, payload) => {
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit(url, method, payload);
    } finally {
      setSaving(false);
    }
  };

  if (!modalType) return null;

  const titles = {
    site: 'Add Site (F2)',
    party: 'Add Party (F3)',
    vendor: 'Add Vendor',
    quotation: 'New Quotation',
    agreement: 'New Agreement',
    stock: 'Add Stock Item',
    'stock-tx': 'Record Stock Transaction (Purchase / Scrap / Hire)',
    'challan-issue': 'Issue Items – Delivery Challan (F4)',
    'challan-receive': 'Receive Items – Receiving Challan (F5)',
    'challan-excess': 'Receive Excess Qty',
    'challan-lost': 'Lost / Damaged Items (F6)',
    'site-transfer': 'Site To Site Transfer',
    'other-charge': 'Add Other Charges (F9)',
    payment: 'Receive Payment (F8)',
    invoice: 'Create Invoice (F10)',
    'bulk-invoice': 'Create Bulk Invoices (All Active Sites)',
    'sale-invoice': 'Create Sale Invoice',
  };

  return (
    <Modal title={titles[modalType] || 'Action'} onClose={onClose}>
      {modalType === 'site' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSave('/api/company/sites', 'POST', siteForm);
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Party Name *" value={siteForm.partyName} onChange={(e) => setSiteForm({ ...siteForm, partyName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" required placeholder="Site Name / Address *" value={siteForm.siteName} onChange={(e) => setSiteForm({ ...siteForm, siteName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="GSTIN (Optional)" value={siteForm.gstin} onChange={(e) => setSiteForm({ ...siteForm, gstin: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <select value={siteForm.rentalType} onChange={(e) => setSiteForm({ ...siteForm, rentalType: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
              <option value="PER_PIECE">Per Piece / Day</option>
              <option value="PLATE_AREA">Plate Area</option>
              <option value="SCAFFOLD_AREA">Scaffold Area</option>
            </select>
          </div>
          <input type="text" placeholder="Phone" value={siteForm.phone} onChange={(e) => setSiteForm({ ...siteForm, phone: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" disabled={saving} className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer disabled:opacity-60">{saving ? 'SAVING...' : 'Create Site'}</button>
        </form>
      )}

      {modalType === 'party' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSave('/api/company/parties', 'POST', partyForm);
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Party / Customer Name *" value={partyForm.name} onChange={(e) => setPartyForm({ ...partyForm, name: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Phone" value={partyForm.phone} onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="email" placeholder="Email" value={partyForm.email} onChange={(e) => setPartyForm({ ...partyForm, email: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="GSTIN" value={partyForm.gstin} onChange={(e) => setPartyForm({ ...partyForm, gstin: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="text" placeholder="PAN" value={partyForm.pan} onChange={(e) => setPartyForm({ ...partyForm, pan: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="City" value={partyForm.city} onChange={(e) => setPartyForm({ ...partyForm, city: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="text" placeholder="State" value={partyForm.state} onChange={(e) => setPartyForm({ ...partyForm, state: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <button type="submit" disabled={saving} className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer disabled:opacity-60">{saving ? 'SAVING...' : 'Save Party'}</button>
        </form>
      )}

      {modalType === 'vendor' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSave('/api/company/vendors', 'POST', vendorForm);
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Vendor / Partner Store Name *" value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="Phone" value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="GSTIN" value={vendorForm.gstin} onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="Address" value={vendorForm.address} onChange={(e) => setVendorForm({ ...vendorForm, address: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" disabled={saving} className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer disabled:opacity-60">{saving ? 'SAVING...' : 'Save Vendor'}</button>
        </form>
      )}

      {modalType === 'quotation' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/quotations', 'POST', {
              ...quotationForm,
              estimatedQty: Number(quotationForm.estimatedQty),
              ratePerDay: Number(quotationForm.ratePerDay),
              gstPercent: Number(quotationForm.gstPercent),
            });
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Party Name *" value={quotationForm.partyName} onChange={(e) => setQuotationForm({ ...quotationForm, partyName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="Site Name" value={quotationForm.siteName} onChange={(e) => setQuotationForm({ ...quotationForm, siteName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" required placeholder="Items Summary *" value={quotationForm.itemSummary} onChange={(e) => setQuotationForm({ ...quotationForm, itemSummary: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <div className="grid grid-cols-3 gap-2">
            <input type="number" required min={1} placeholder="Qty" value={quotationForm.estimatedQty} onChange={(e) => setQuotationForm({ ...quotationForm, estimatedQty: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="number" required step="0.1" placeholder="Rate/Day" value={quotationForm.ratePerDay} onChange={(e) => setQuotationForm({ ...quotationForm, ratePerDay: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="number" step="0.5" placeholder="GST %" value={quotationForm.gstPercent} onChange={(e) => setQuotationForm({ ...quotationForm, gstPercent: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
          </div>
          <textarea rows={2} placeholder="Terms" value={quotationForm.terms} onChange={(e) => setQuotationForm({ ...quotationForm, terms: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Create Quotation</button>
        </form>
      )}

      {modalType === 'agreement' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/agreements', 'POST', agreementForm);
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Party Name *" value={agreementForm.partyName} onChange={(e) => setAgreementForm({ ...agreementForm, partyName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" required placeholder="Site Name *" value={agreementForm.siteName} onChange={(e) => setAgreementForm({ ...agreementForm, siteName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="Rate Summary" value={agreementForm.rateSummary} onChange={(e) => setAgreementForm({ ...agreementForm, rateSummary: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <textarea rows={3} placeholder="Agreement Terms" value={agreementForm.terms} onChange={(e) => setAgreementForm({ ...agreementForm, terms: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Create Agreement</button>
        </form>
      )}

      {modalType === 'stock' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const norm = (v) => String(v || '').trim().toUpperCase().replace(/\s+/g, ' ');
            const candidate = norm(stockForm.itemName);
            if ((inventory || []).some((it) => norm(it.itemName) === candidate)) {
              showTopToast('error', `Duplicate item: "${candidate}" already exists in Stock Sheet / Godown.`);
              return;
            }
            runSave('/api/company/inventory', 'POST', {
              ...stockForm,
              itemName: candidate,
              availableQty: Number(stockForm.availableQty),
              unitWeightKg: Number(stockForm.unitWeightKg),
              dailyRate: Number(stockForm.dailyRate),
              unitValue: Number(stockForm.unitValue),
            });
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Item Name (e.g. MS PLATE 2X3 FT) *" value={stockForm.itemName} onChange={(e) => setStockForm({ ...stockForm, itemName: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border rounded text-sm uppercase" />
          <select value={stockForm.category} onChange={(e) => setStockForm({ ...stockForm, category: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="Plates">Plates</option>
            <option value="Props">Props</option>
            <option value="Scaffolding">Scaffolding</option>
            <option value="Spans">Spans</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold">Qty</label>
              <input type="number" required min={0} value={stockForm.availableQty} onChange={(e) => setStockForm({ ...stockForm, availableQty: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="text-[11px] font-bold">Weight (kg)</label>
              <input type="number" step="0.1" required value={stockForm.unitWeightKg} onChange={(e) => setStockForm({ ...stockForm, unitWeightKg: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="text-[11px] font-bold">Rate / Day (₹)</label>
              <input type="number" step="0.1" required value={stockForm.dailyRate} onChange={(e) => setStockForm({ ...stockForm, dailyRate: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="text-[11px] font-bold">Replacement Value (₹)</label>
              <input type="number" step="1" value={stockForm.unitValue} onChange={(e) => setStockForm({ ...stockForm, unitValue: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
          </div>
          <button type="submit" disabled={saving} className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer disabled:opacity-60">{saving ? 'SAVING...' : 'Save Stock Item'}</button>
        </form>
      )}

      {modalType === 'stock-tx' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/stock-transactions', 'POST', {
              ...stockTxForm,
              inventoryItemId: Number(stockTxForm.inventoryItemId),
              vendorId: stockTxForm.vendorId ? Number(stockTxForm.vendorId) : null,
              quantity: Number(stockTxForm.quantity),
              unitRate: Number(stockTxForm.unitRate || 0),
            });
          }}
          className="space-y-3"
        >
          <SearchableItemSelect
            items={inventory}
            value={stockTxForm.inventoryItemId}
            onChange={(val) => setStockTxForm({ ...stockTxForm, inventoryItemId: val })}
            placeholder="Select Stock Item... (type e.g. 24)"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select value={stockTxForm.type} onChange={(e) => setStockTxForm({ ...stockTxForm, type: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
              <option value="PURCHASE">PURCHASE (+Stock)</option>
              <option value="SCRAP">SCRAP (-Stock)</option>
              <option value="HIRE_IN">HIRE_IN (+Stock)</option>
              <option value="HIRE_RETURN">HIRE_RETURN (-Stock)</option>
              <option value="ADJUSTMENT">ADJUSTMENT (+Stock)</option>
            </select>
            <select value={stockTxForm.vendorId} onChange={(e) => setStockTxForm({ ...stockTxForm, vendorId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
              <option value="">No Vendor / Self</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" required min={1} placeholder="Qty" value={stockTxForm.quantity} onChange={(e) => setStockTxForm({ ...stockTxForm, quantity: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="number" step="0.01" placeholder="Unit Rate" value={stockTxForm.unitRate} onChange={(e) => setStockTxForm({ ...stockTxForm, unitRate: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="text" placeholder="Bill No" value={stockTxForm.billNo} onChange={(e) => setStockTxForm({ ...stockTxForm, billNo: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
          </div>
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Save Stock Transaction</button>
        </form>
      )}

      {(modalType === 'challan-issue' || modalType === 'challan-receive' || modalType === 'challan-excess' || modalType === 'challan-lost') && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (challanForm.vehicleNo && challanForm.vehicleNo.trim()) {
              saveDriver({
                vehicleNo: challanForm.vehicleNo,
                driverName: challanForm.transporterName,
                driverMobile: challanForm.driverMobile,
              });
            }
            onSubmit('/api/company/challans', 'POST', {
              siteId: Number(challanForm.siteId),
              inventoryItemId: Number(challanForm.inventoryItemId),
              type: challanForm.type,
              quantity: Number(challanForm.quantity),
              ratePerDay: challanForm.ratePerDay ? Number(challanForm.ratePerDay) : null,
              transportCharge: Number(challanForm.transportCharge || 0),
              damagedCharge: Number(challanForm.damagedCharge || 0),
              vehicleNo: challanForm.vehicleNo,
              transporterName: challanForm.transporterName,
              driverMobile: challanForm.driverMobile,
              notes: challanForm.notes,
            });
          }}
          className="space-y-3"
        >
          <select required value={challanForm.siteId} onChange={(e) => setChallanForm({ ...challanForm, siteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">Select Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} ({s.partyName})</option>)}
          </select>
          <SearchableItemSelect
            items={inventory}
            value={challanForm.inventoryItemId}
            onChange={(val) => setChallanForm({ ...challanForm, inventoryItemId: val })}
            placeholder="Select Item... (type e.g. 24)"
            getExtraMeta={(i) => ` | Issued: ${i.issuedQty ?? 0}`}
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" required min={1} placeholder="Quantity *" value={challanForm.quantity} onChange={(e) => setChallanForm({ ...challanForm, quantity: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <VehicleNoAutocomplete
              value={challanForm.vehicleNo}
              onChange={(val) => setChallanForm((prev) => ({ ...prev, vehicleNo: val }))}
              drivers={savedDrivers}
              onSelectDriver={(d) =>
                setChallanForm((prev) => ({
                  ...prev,
                  vehicleNo: d.vehicleNo || prev.vehicleNo,
                  transporterName: d.driverName || prev.transporterName,
                  driverMobile: d.driverMobile || prev.driverMobile,
                }))
              }
              onExactMatch={(d) =>
                setChallanForm((prev) => ({
                  ...prev,
                  transporterName: prev.transporterName || d.driverName || '',
                  driverMobile: prev.driverMobile || d.driverMobile || '',
                }))
              }
              placeholder="Vehicle No (e.g. CH)"
              className="w-full px-3 py-2 border rounded text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Driver Name" value={challanForm.transporterName} onChange={(e) => setChallanForm({ ...challanForm, transporterName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="tel" placeholder="Driver Mobile" value={challanForm.driverMobile} onChange={(e) => setChallanForm({ ...challanForm, driverMobile: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          {challanForm.type === 'LOST' && (
            <input type="number" step="0.01" placeholder="Lost/Damaged Recovery Charge (₹)" value={challanForm.damagedCharge} onChange={(e) => setChallanForm({ ...challanForm, damagedCharge: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          )}
          <input type="text" placeholder="Notes (optional)" value={challanForm.notes} onChange={(e) => setChallanForm({ ...challanForm, notes: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Save Challan</button>
        </form>
      )}

      {modalType === 'site-transfer' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (transferForm.vehicleNo && transferForm.vehicleNo.trim()) {
              saveDriver({
                vehicleNo: transferForm.vehicleNo,
                driverName: transferForm.transporterName,
                driverMobile: '',
              });
            }
            onSubmit('/api/company/site-transfer', 'POST', {
              fromSiteId: Number(transferForm.fromSiteId),
              toSiteId: Number(transferForm.toSiteId),
              inventoryItemId: Number(transferForm.inventoryItemId),
              quantity: Number(transferForm.quantity),
              vehicleNo: transferForm.vehicleNo,
              transporterName: transferForm.transporterName,
              notes: transferForm.notes,
            });
          }}
          className="space-y-3"
        >
          <select required value={transferForm.fromSiteId} onChange={(e) => setTransferForm({ ...transferForm, fromSiteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">From Source Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} ({s.partyName})</option>)}
          </select>
          <select required value={transferForm.toSiteId} onChange={(e) => setTransferForm({ ...transferForm, toSiteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">To Destination Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} ({s.partyName})</option>)}
          </select>
          <SearchableItemSelect
            items={inventory}
            value={transferForm.inventoryItemId}
            onChange={(val) => setTransferForm({ ...transferForm, inventoryItemId: val })}
            placeholder="Select Item... (type e.g. 24)"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" required min={1} placeholder="Transfer Qty" value={transferForm.quantity} onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <VehicleNoAutocomplete
              value={transferForm.vehicleNo}
              onChange={(val) => setTransferForm((prev) => ({ ...prev, vehicleNo: val }))}
              drivers={savedDrivers}
              onSelectDriver={(d) =>
                setTransferForm((prev) => ({
                  ...prev,
                  vehicleNo: d.vehicleNo || prev.vehicleNo,
                  transporterName: d.driverName || prev.transporterName,
                }))
              }
              onExactMatch={(d) =>
                setTransferForm((prev) => ({
                  ...prev,
                  transporterName: prev.transporterName || d.driverName || '',
                }))
              }
              placeholder="Vehicle No (e.g. CH)"
              className="w-full px-3 py-2 border rounded text-sm"
            />
          </div>
          <input type="text" placeholder="Driver Name (optional)" value={transferForm.transporterName} onChange={(e) => setTransferForm({ ...transferForm, transporterName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Transfer Items</button>
        </form>
      )}

      {modalType === 'other-charge' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/other-charges', 'POST', {
              siteId: Number(chargeForm.siteId),
              chargeType: chargeForm.chargeType,
              description: chargeForm.description,
              amount: Number(chargeForm.amount),
              gstPercent: Number(chargeForm.gstPercent || 0),
            });
          }}
          className="space-y-3"
        >
          <select required value={chargeForm.siteId} onChange={(e) => setChargeForm({ ...chargeForm, siteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">Select Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} ({s.partyName})</option>)}
          </select>
          <select value={chargeForm.chargeType} onChange={(e) => setChargeForm({ ...chargeForm, chargeType: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="TRANSPORT">TRANSPORT</option>
            <option value="LOADING">LOADING</option>
            <option value="UNLOADING">UNLOADING</option>
            <option value="LABOUR">LABOUR</option>
            <option value="CARTAGE">CARTAGE</option>
            <option value="CUSTOM">CUSTOM</option>
          </select>
          <input type="text" placeholder="Description" value={chargeForm.description} onChange={(e) => setChargeForm({ ...chargeForm, description: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" required min={1} placeholder="Amount (₹)" value={chargeForm.amount} onChange={(e) => setChargeForm({ ...chargeForm, amount: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="number" min={0} placeholder="GST %" value={chargeForm.gstPercent} onChange={(e) => setChargeForm({ ...chargeForm, gstPercent: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <button type="submit" className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Add Other Charge</button>
        </form>
      )}

      {modalType === 'payment' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/payments', 'POST', {
              siteId: Number(paymentForm.siteId),
              invoiceId: paymentForm.invoiceId ? Number(paymentForm.invoiceId) : null,
              amount: Number(paymentForm.amount || 0),
              tdsAmount: Number(paymentForm.tdsAmount || 0),
              paymentMode: paymentForm.paymentMode,
              referenceNo: paymentForm.referenceNo,
              notes: paymentForm.notes,
            });
          }}
          className="space-y-3"
        >
          <select required value={paymentForm.siteId} onChange={(e) => setPaymentForm({ ...paymentForm, siteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">Select Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} (Due: ₹{s.balanceDue})</option>)}
          </select>
          <select value={paymentForm.invoiceId} onChange={(e) => setPaymentForm({ ...paymentForm, invoiceId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">General Site Payment (or link Invoice)</option>
            {invoices.filter((i) => i.status !== 'PAID').map((i) => <option key={i.id} value={i.id}>{i.invoiceNumber} (₹{i.totalAmount})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" required step="0.01" placeholder="Amount Received (₹)" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
            <input type="number" step="0.01" placeholder="TDS Deducted (₹)" value={paymentForm.tdsAmount} onChange={(e) => setPaymentForm({ ...paymentForm, tdsAmount: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={paymentForm.paymentMode} onChange={(e) => setPaymentForm({ ...paymentForm, paymentMode: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
              <option value="UPI">UPI</option>
              <option value="CASH">CASH</option>
              <option value="NEFT_RTGS">NEFT / RTGS</option>
              <option value="CHEQUE">CHEQUE</option>
            </select>
            <input type="text" placeholder="UTR / Ref No" value={paymentForm.referenceNo} onChange={(e) => setPaymentForm({ ...paymentForm, referenceNo: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          </div>
          <button type="submit" className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Record Payment</button>
        </form>
      )}

      {modalType === 'invoice' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/invoices', 'POST', {
              siteId: Number(invoiceForm.siteId),
              baseAmount: Number(invoiceForm.baseAmount),
              gstPercent: Number(invoiceForm.gstPercent),
            });
          }}
          className="space-y-3"
        >
          <select required value={invoiceForm.siteId} onChange={(e) => setInvoiceForm({ ...invoiceForm, siteId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
            <option value="">Select Site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName} ({s.partyName})</option>)}
          </select>
          <input type="number" required min={1} step="0.01" placeholder="Base Rental Amount (₹) *" value={invoiceForm.baseAmount} onChange={(e) => setInvoiceForm({ ...invoiceForm, baseAmount: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="number" min={0} step="0.5" placeholder="GST % (0 or 18)" value={invoiceForm.gstPercent} onChange={(e) => setInvoiceForm({ ...invoiceForm, gstPercent: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Generate Invoice</button>
        </form>
      )}

      {modalType === 'bulk-invoice' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/invoices/bulk', 'POST', {
              billingFrom: bulkForm.billingFrom,
              billingTo: bulkForm.billingTo,
              gstPercent: Number(bulkForm.gstPercent),
            });
          }}
          className="space-y-3"
        >
          <p className="text-xs text-slate-600">
            Automatically calculates daily rental for all active (CURRENT) sites with pending material across the selected billing period.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold">From Date</label>
              <input type="date" required value={bulkForm.billingFrom} onChange={(e) => setBulkForm({ ...bulkForm, billingFrom: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
            <div>
              <label className="text-[11px] font-bold">To Date</label>
              <input type="date" required value={bulkForm.billingTo} onChange={(e) => setBulkForm({ ...bulkForm, billingTo: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            </div>
          </div>
          <input type="number" min={0} step="0.5" placeholder="GST %" value={bulkForm.gstPercent} onChange={(e) => setBulkForm({ ...bulkForm, gstPercent: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <button type="submit" className="w-full bg-[#4CAF50] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Generate Bulk Invoices</button>
        </form>
      )}

      {modalType === 'sale-invoice' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit('/api/company/sale-invoices', 'POST', {
              ...saleForm,
              quantity: Number(saleForm.quantity),
              unitPrice: Number(saleForm.unitPrice),
              gstPercent: Number(saleForm.gstPercent),
            });
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Buyer / Party Name *" value={saleForm.partyName} onChange={(e) => setSaleForm({ ...saleForm, partyName: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" placeholder="Buyer GSTIN (optional)" value={saleForm.customerGstin} onChange={(e) => setSaleForm({ ...saleForm, customerGstin: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
          <input type="text" required placeholder="Sold Item Name *" value={saleForm.itemName} onChange={(e) => setSaleForm({ ...saleForm, itemName: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border rounded text-sm uppercase" />
          <div className="grid grid-cols-3 gap-2">
            <input type="number" required min={1} placeholder="Qty" value={saleForm.quantity} onChange={(e) => setSaleForm({ ...saleForm, quantity: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="number" required step="0.01" placeholder="Unit Price" value={saleForm.unitPrice} onChange={(e) => setSaleForm({ ...saleForm, unitPrice: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
            <input type="number" min={0} step="0.5" placeholder="GST %" value={saleForm.gstPercent} onChange={(e) => setSaleForm({ ...saleForm, gstPercent: e.target.value })} className="w-full px-2.5 py-2 border rounded text-sm" />
          </div>
          <button type="submit" className="w-full bg-[#1e3a8a] text-white font-bold py-2.5 rounded text-sm cursor-pointer">Create Sale Invoice</button>
        </form>
      )}
    </Modal>
  );
}
