const DEFAULT_COMPANY = {
  name: 'SKYWINN SCAFFOLDING AND SHUTTERING',
  gstin: '03AFMFS9648M1Z5',
  addressLine1: 'Rakba No. 286, Khasra No. 698/2, Behind Pradhan Dhaba',
  addressLine2: 'Zirakpur, Chhat, Mohali, Punjab- 140603',
  phones: ['8447778758', '9266606347', '9266606348'],
};

const DEFAULT_TERMS = [
  '1. Subject to Punjab Jurisdiction only .',
  '2. Payment has to be made immediately to presentation of the bills.',
  '3. On none payment of two bills the firm have right to take the goods back at customer cost & risk In case of loss damage full value of material will be charged as per actual along with hire charges.',
  '4. The goods all the times remains the sole property of firm .',
  '5. Responsibility of goods once removed from our Godown rest with customer .',
  '6. Customer will be responsible for transportation of goods both ways.',
  '7. Work time 9.00 am to 6.00 pm Sunday closed .',
  '8. On 25th of each month loading and unloading will be remain closed .',
];

const STATE_CODE_MAP = {
  'JAMMU': '01', 'HIMACHAL': '02', 'PUNJAB': '03', 'CHANDIGARH': '04', 'UTTARAKHAND': '05',
  'HARYANA': '06', 'DELHI': '07', 'RAJASTHAN': '08', 'UTTAR PRADESH': '09', 'BIHAR': '10',
  'SIKKIM': '11', 'ARUNACHAL': '12', 'NAGALAND': '13', 'MANIPUR': '14', 'MIZORAM': '15',
  'TRIPURA': '16', 'MEGHALAYA': '17', 'ASSAM': '18', 'WEST BENGAL': '19', 'JHARKHAND': '20',
  'ODISHA': '21', 'CHHATTISGARH': '22', 'MADHYA PRADESH': '23', 'GUJARAT': '24', 'MAHARASHTRA': '27',
  'KARNATAKA': '29', 'GOA': '30', 'KERALA': '32', 'TAMIL NADU': '33', 'TELANGANA': '36',
  'ANDHRA PRADESH': '37',
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatChallanDate(dateStr) {
  if (!dateStr) {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getFullYear()).slice(-2)}`;
  }
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getFullYear()).slice(-2)}`;
}

function extractStateCode(gstin, stateText, addressText) {
  const g = String(gstin || '').trim();
  if (/^\d{2}[A-Z0-9]{13}$/i.test(g) || /^\d{2}/.test(g)) {
    const code = g.slice(0, 2);
    if (code >= '01' && code <= '38') return code;
  }
  const combined = `${stateText || ''} ${addressText || ''}`.toUpperCase();
  const paren = combined.match(/\((\d{2})\)/);
  if (paren) return paren[1];
  for (const [k, v] of Object.entries(STATE_CODE_MAP)) {
    if (combined.includes(k)) return v;
  }
  return '';
}

export function numberToWordsIndian(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return 'ZERO ONLY';
  const ones = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE',
    'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
  const tens = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
  const belowThousand = (x) => {
    let out = '';
    if (x >= 100) {
      out += `${ones[Math.floor(x / 100)]} HUNDRED `;
      x %= 100;
    }
    if (x >= 20) {
      out += `${tens[Math.floor(x / 10)]} `;
      x %= 10;
    }
    if (x > 0) out += `${ones[x]} `;
    return out;
  };
  let rem = n;
  let words = '';
  if (rem >= 10000000) { words += `${belowThousand(Math.floor(rem / 10000000))}CRORE `; rem %= 10000000; }
  if (rem >= 100000) { words += `${belowThousand(Math.floor(rem / 100000))}LAKH `; rem %= 100000; }
  if (rem >= 1000) { words += `${belowThousand(Math.floor(rem / 1000))}THOUSAND `; rem %= 1000; }
  if (rem > 0) words += belowThousand(rem);
  return `${words.trim()} ONLY`;
}

export function compareChallanNumberAsc(a, b) {
  return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
}

function buildChallanData(lines, ctx = {}) {
  const list = Array.isArray(lines) ? lines : [lines];
  const first = list[0] || {};
  const isReceive = ['RECEIVE', 'RECEIVE_EXCESS', 'TRANSFER_IN'].includes(String(first.type || '').toUpperCase())
    || ctx.mode === 'IN';
  const site = ctx.site || null;
  const party = ctx.party || null;
  const invMap = ctx.inventoryMap instanceof Map ? ctx.inventoryMap : new Map();
  const settings = ctx.settings || {};

  const billToName = party?.name || first.partyName || site?.partyName || '';
  const billToAddr = [
    party?.billingAddress || party?.address || '',
    party?.billingAddressLine2 || '',
    party?.place || party?.city || '',
    party?.state || '',
    party?.pincode || '',
  ].filter(Boolean).join(', ') || (site?.address || '');
  const billToGstin = (party?.gstin && party.gstin !== 'Non-GST' ? party.gstin : '')
    || (site?.gstin && site.gstin !== 'Non-GST' ? site.gstin : '');
  const billToStateCode = (party?.stateCode && String(party.stateCode).trim())
    || extractStateCode(billToGstin, party?.state, billToAddr);

  const shipToName = (first.placeOfSupplyName && String(first.placeOfSupplyName).trim())
    || site?.partyName || first.partyName || billToName;
  const shipToAddr = (first.placeOfSupplyAddress && String(first.placeOfSupplyAddress).trim())
    || [site?.siteName || first.siteName, site?.addressLine2, site?.address].filter(Boolean).join(', ');
  const shipToGstin = (first.placeOfSupplyGstin && String(first.placeOfSupplyGstin).trim())
    || (site?.gstin && site.gstin !== 'Non-GST' ? site.gstin : '')
    || billToGstin;
  const shipToStateCode = (first.placeOfSupplyStateCode && String(first.placeOfSupplyStateCode).trim())
    || extractStateCode(shipToGstin, party?.state, shipToAddr);

  let totalQty = 0;
  let estValue = 0;
  let estWeight = 0;
  const hsnCodes = [];

  const items = list.map((c, idx) => {
    const inv = invMap.get(c.inventoryItemId);
    const qty = Number(c.quantity || 0);
    const unitWt = Number(inv?.unitWeightKg || 0);
    const unitVal = Number(inv?.unitValue || 0);
    const hsn = (c.hsnCode && String(c.hsnCode).trim()) || settings.hsnCode || '730890';
    totalQty += qty;
    estWeight += qty * unitWt;
    estValue += qty * unitVal;
    if (!hsnCodes.includes(hsn)) hsnCodes.push(hsn);
    return {
      srNo: idx + 1,
      description: c.itemName || inv?.itemName || '',
      hsn,
      qty,
      unit: 'PCS',
      rate: c.ratePerDay != null && Number(c.ratePerDay) > 0 ? Number(c.ratePerDay) : '',
    };
  });

  const cartage = list.reduce((sum, c) => sum + Number(c.transportCharge || 0), 0);
  const driverName = list.find((c) => c.transporterName)?.transporterName || '';
  const driverMobile = list.find((c) => c.driverMobile)?.driverMobile || '';
  const ewayBillNo = list.find((c) => c.ewayBillNo)?.ewayBillNo || '';
  const vehicleNo = list.find((c) => c.vehicleNo)?.vehicleNo || '';
  const timeSlot = list.find((c) => c.timeSlot)?.timeSlot || '';

  const manualEstVal = list.find((c) => Number(c.estimateValue || 0) > 0)?.estimateValue;
  const manualEstWt = list.find((c) => Number(c.estimateWeight || 0) > 0)?.estimateWeight;
  const finalEstValue = manualEstVal != null ? Number(manualEstVal) : estValue;
  const finalEstWeight = manualEstWt != null ? Number(manualEstWt) : estWeight;

  return {
    isReceive,
    docTitle: first.customDocTitle || (isReceive ? 'RECEIVED GOODS' : 'DELIVERY CHALLAN'),
    tagCode: isReceive ? 'RH' : 'IH',
    companyName: DEFAULT_COMPANY.name,
    companyGstin: ctx.user?.gstin || DEFAULT_COMPANY.gstin,
    companyAddr1: settings.godownAddress1 || settings.officeAddress1 || DEFAULT_COMPANY.addressLine1,
    companyAddr2: [settings.godownPlace || settings.officePlace, settings.godownState || settings.officeState, settings.godownPincode || settings.officePincode].filter(Boolean).join(', ')
      || DEFAULT_COMPANY.addressLine2,
    phones: DEFAULT_COMPANY.phones,
    challanNo: String(first.challanNumber || ''),
    dateText: formatChallanDate(first.challanDate),
    rawDate: first.challanDate || new Date().toISOString().slice(0, 10),
    vehicleNo,
    driverName,
    driverMobile,
    cartage: cartage > 0 ? `₹${cartage.toLocaleString('en-IN')}` : '',
    timeSlot,
    ewayBillNo,
    billTo: { name: billToName, address: billToAddr, stateCode: billToStateCode, gstin: billToGstin },
    placeOfSupply: { name: shipToName, address: shipToAddr, stateCode: shipToStateCode, gstin: shipToGstin },
    items,
    hsnSummary: hsnCodes[0] || '730890',
    totalQty,
    totalQtyWords: numberToWordsIndian(totalQty),
    estValue: Math.round(finalEstValue),
    estWeight: Math.round(finalEstWeight),
    calcWeight: Math.round(estWeight * 100) / 100,
    signatureUrl: settings.addSignatureOnPdf && settings.signatureDataUrl ? settings.signatureDataUrl : '',
    logoUrl: settings.logoDataUrl || `${typeof window !== 'undefined' ? window.location.origin : ''}/images/brand-logo.svg`,
    terms: DEFAULT_TERMS,
  };
}

export function buildVendorChallanExport(lines, type, vendors = [], settings = null, user = null, inventoryMap = null) {
  const list = Array.isArray(lines) ? lines : [lines];
  const first = list[0] || {};
  const t = String(type || first.challanType || 'PURCHASE').toUpperCase();
  const isReturn = t === 'RETURN_VENDOR';
  const docTitle = t === 'RENTAL_IN' ? 'RENTAL MATERIAL' : isReturn ? 'ISSUE TO VENDOR' : 'PURCHASED MATERIAL';

  const vNameLower = String(first.vendorName || '').trim().toLowerCase();
  const vendor = (vendors || []).find(
    (v) => (first.vendorId != null && String(v.id) === String(first.vendorId))
      || (vNameLower && String(v.name || '').trim().toLowerCase() === vNameLower)
  ) || null;

  const vendorBillAddr = [
    vendor?.address,
    vendor?.addressLine2,
    vendor?.place,
    vendor?.state,
    vendor?.pincode,
  ].filter(Boolean).join(', ');
  const vendorGstin = vendor?.gstin && vendor.gstin !== 'Non-GST' ? vendor.gstin : '';

  const vendorShipAddr = [
    vendor?.shipAddress,
    vendor?.shipAddressLine2,
    vendor?.shipPlace,
    vendor?.shipState,
    vendor?.shipPincode,
  ].filter(Boolean).join(', ');
  const vendorShipGstin = vendor?.shipGstin && vendor.shipGstin !== 'Non-GST' ? vendor.shipGstin : vendorGstin;
  const vendorShipName = (vendor?.shipName && String(vendor.shipName).trim()) || vendor?.name || first.vendorName || '';

  const billToName = (first.billToName && String(first.billToName).trim()) || vendor?.name || first.vendorName || '';
  const billToAddr = (first.billToAddress && String(first.billToAddress).trim()) || vendorBillAddr;
  const billToGstin = (first.billToGstin && String(first.billToGstin).trim()) || vendorGstin;
  const billToStateCode = (first.billToStateCode && String(first.billToStateCode).trim())
    || extractStateCode(billToGstin, vendor?.state, billToAddr);

  const vendorParty = {
    name: billToName,
    billingAddress: billToAddr,
    billingAddressLine2: '',
    place: '',
    state: first.billToStateCode ? '' : (vendor?.state || ''),
    pincode: '',
    gstin: billToGstin,
    stateCode: billToStateCode,
  };

  const s = settings || {};
  const godownAddr = [
    s.godownAddress1 || s.officeAddress1,
    s.godownAddress2 || s.officeAddress2,
    s.godownPlace || s.officePlace,
    s.godownState || s.officeState,
    s.godownPincode || s.officePincode,
  ].filter(Boolean).join(', ') || `${DEFAULT_COMPANY.addressLine1}, ${DEFAULT_COMPANY.addressLine2}`;
  const companyGstin = user?.gstin || DEFAULT_COMPANY.gstin;
  const companyName = user?.companyName || DEFAULT_COMPANY.name;

  const defaultShipName = isReturn ? (vendorShipAddr ? vendorShipName : billToName) : companyName;
  const defaultShipAddr = isReturn ? (vendorShipAddr || billToAddr) : godownAddr;
  const defaultShipGstin = isReturn ? (vendorShipAddr ? vendorShipGstin : billToGstin) : companyGstin;
  const defaultShipStateCode = isReturn
    ? extractStateCode(defaultShipGstin, vendorShipAddr ? vendor?.shipState : vendor?.state, defaultShipAddr)
    : extractStateCode(companyGstin, s.godownState || s.officeState, godownAddr);

  const placeOfSupplyName = (first.placeOfSupplyName && String(first.placeOfSupplyName).trim()) || defaultShipName;
  const placeOfSupplyAddress = (first.placeOfSupplyAddress && String(first.placeOfSupplyAddress).trim()) || defaultShipAddr;
  const placeOfSupplyGstin = (first.placeOfSupplyGstin && String(first.placeOfSupplyGstin).trim()) || defaultShipGstin;
  const placeOfSupplyStateCode = (first.placeOfSupplyStateCode && String(first.placeOfSupplyStateCode).trim())
    || (first.placeOfSupplyAddress ? extractStateCode(placeOfSupplyGstin, '', placeOfSupplyAddress) : defaultShipStateCode);

  const stdLines = list.map((l) => ({
    ...l,
    partyName: vendorParty.name,
    siteName: '',
    ratePerDay: l.ratePerUnit,
    type: isReturn ? 'ISSUE' : 'RECEIVE',
    customDocTitle: docTitle,
    placeOfSupplyName,
    placeOfSupplyAddress,
    placeOfSupplyGstin,
    placeOfSupplyStateCode,
  }));

  const ctx = {
    mode: isReturn ? 'OUT' : 'IN',
    party: vendorParty,
    settings: s,
    user,
    inventoryMap: inventoryMap instanceof Map ? inventoryMap : new Map(),
  };

  return { stdLines, ctx };
}

function renderChallanPageHtml(d) {
  const minRows = 14;
  const paddedRows = [...d.items];
  while (paddedRows.length < minRows) paddedRows.push(null);
  const totalBodyRows = paddedRows.length + 1; // +1 for TOTAL row
  const colCount = d.isReceive ? 7 : 6;

  const itemRowsHtml = paddedRows
    .map((it, idx) => {
      const hsnCell = idx === 2
        ? `<td class="hsn-mid">${escapeHtml(d.hsnSummary)}</td>`
        : '<td class="hsn-empty"></td>';
      const remarksCell = idx === 0
        ? `<td class="remarks-col" rowspan="${totalBodyRows}">
             <div class="rem-block"><div class="rem-lbl">Driver Name</div><div class="rem-val">${escapeHtml(d.driverName)}</div></div>
             <div class="rem-block"><div class="rem-lbl">Mobile No.</div><div class="rem-val">${escapeHtml(d.driverMobile)}</div></div>
             <div class="rem-block"><div class="rem-lbl">Cartage</div><div class="rem-val">${escapeHtml(d.cartage)}</div></div>
             <div class="rem-block"><div class="rem-lbl">Time</div><div class="rem-val">${escapeHtml(d.timeSlot)}</div></div>
           </td>`
        : '';
      if (d.isReceive) {
        return `<tr class="item-row">
          <td class="c">${it ? it.srNo : ''}</td>
          <td class="desc">${it ? escapeHtml(it.description) : ''}</td>
          ${hsnCell}
          <td class="c qty">${it ? it.qty : ''}</td>
          <td class="c">${it ? 'PCS' : ''}</td>
          <td class="c">${it && it.rate !== '' ? `₹${it.rate}` : ''}</td>
          ${remarksCell}
        </tr>`;
      }
      return `<tr class="item-row">
        <td class="c">${it ? it.srNo : ''}</td>
        <td class="desc">${it ? escapeHtml(it.description) : ''}</td>
        ${hsnCell}
        <td class="c qty">${it ? it.qty : ''}</td>
        <td class="c">${it ? 'PCS' : ''}</td>
        ${remarksCell}
      </tr>`;
    })
    .join('');

  const totalRowHtml = d.isReceive
    ? `<tr class="total-row">
         <td></td><td></td>
         <td class="c bold">TOTAL</td>
         <td class="c bold qty-box">${d.totalQty}</td>
         <td class="c bold">PCS</td>
         <td></td>
       </tr>`
    : `<tr class="total-row">
         <td></td><td></td>
         <td class="c bold">TOTAL</td>
         <td class="c bold qty-box">${d.totalQty}</td>
         <td class="c bold">PCS</td>
       </tr>`;

  const estValueStr = d.estValue > 0 ? `${d.estValue.toLocaleString('en-IN')}/-` : '';
  const estWeightStr = d.estWeight > 0 ? `${d.estWeight.toLocaleString('en-IN')} KGS` : '';

  return `<section class="challan-sheet">
    <!-- Top Header -->
    <div class="hdr">
      <div class="hdr-left">
        <div class="gst-top">GSTIN No: ${escapeHtml(d.companyGstin)}</div>
        <div class="logo-wrap">
          <img src="${escapeHtml(d.logoUrl)}" alt="SKYWINN Logo" class="logo-img" />
        </div>
      </div>
      <div class="hdr-mid">
        <div class="doc-type">${escapeHtml(d.docTitle)}</div>
        <div class="comp-name">${escapeHtml(d.companyName)}</div>
        <div class="comp-addr">${escapeHtml(d.companyAddr1)}<br/>${escapeHtml(d.companyAddr2)}</div>
      </div>
      <div class="hdr-right">
        <div class="phones">M: ${escapeHtml(d.phones[0] || '')}<br/>${d.phones.slice(1).map(escapeHtml).join('<br/>')}</div>
        <div class="issue-chno-top"><span class="lbl">Challan No.</span><div class="num">${escapeHtml(d.challanNo)}</div></div>
      </div>
    </div>

    <!-- Meta Box -->
    <div class="meta-grid">
      <div class="meta-box">
        <div class="meta-heading">Bill To</div>
        <div class="meta-line"><span class="ml">Name :</span><span class="mv">${escapeHtml(d.billTo.name)}</span></div>
        <div class="meta-line"><span class="ml">Address :</span><span class="mv">${escapeHtml(d.billTo.address)}</span></div>
        <div class="meta-line"><span class="ml">State Code :</span><span class="mv">${escapeHtml(d.billTo.stateCode)}</span></div>
        <div class="meta-line"><span class="ml">GSTIN/ Unique ID :</span><span class="mv">${escapeHtml(d.billTo.gstin)}</span></div>
      </div>
      <div class="meta-box">
        <div class="meta-heading">Place of Supply</div>
        <div class="meta-line"><span class="ml">Name :</span><span class="mv">${escapeHtml(d.placeOfSupply.name)}</span></div>
        <div class="meta-line"><span class="ml">Address :</span><span class="mv">${escapeHtml(d.placeOfSupply.address)}</span></div>
        <div class="meta-line"><span class="ml">State Code :</span><span class="mv">${escapeHtml(d.placeOfSupply.stateCode)}</span></div>
        <div class="meta-line"><span class="ml">GSTIN/ Unique ID :</span><span class="mv">${escapeHtml(d.placeOfSupply.gstin)}</span></div>
      </div>
      <div class="meta-right">
        <div class="mr-row single">
          <div class="mr-cell"><div class="mr-lbl">Date</div><div class="mr-val">${escapeHtml(d.dateText)}</div></div>
        </div>
        <div class="mr-row single no-bt">
          <div class="mr-cell"><div class="mr-lbl">Vehicle No.</div><div class="mr-val">${escapeHtml(d.vehicleNo)}</div></div>
        </div>
      </div>
    </div>

    <!-- Items Table -->
    <div class="tbl-wrap">
      ${!d.isReceive ? '<div class="watermark">NOT FOR SALE</div>' : ''}
      <table class="items-tbl">
        <thead>
          <tr>
            <th style="width:42px">SR.<br/>NO</th>
            <th>DESCRIPTION OF SERVICES</th>
            <th style="width:82px">HSN<br/>CODE</th>
            <th style="width:74px">QTY</th>
            <th style="width:76px">UNIT<br/>IN PCS</th>
            ${d.isReceive ? '<th style="width:92px">RATE/PCS/DAYS</th>' : ''}
            <th style="width:118px">REMARKS</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
          ${totalRowHtml}
        </tbody>
      </table>
    </div>

    <!-- Total Qty in Words -->
    <div class="words-row">
      <span class="w-lbl">Total Qty. in words :</span>
      <span class="w-val">${escapeHtml(d.totalQtyWords)}</span>
      ${d.calcWeight > 0 ? `<span class="wt-pill">Total Wt: ${d.calcWeight.toLocaleString('en-IN')} KG</span>` : ''}
    </div>

    <!-- E-Way / Basis + Estimate Value / Weight -->
    <div class="est-grid">
      <div class="est-left">
        ${d.isReceive
          ? '<div class="basis-inline">&bull; ON HIRE BASIS &nbsp;&nbsp; &bull; ON RETURNABLE BASIS &nbsp;&nbsp; &bull; NOT FOR SALE</div>'
          : `<div class="eway-line"><span class="ew-lbl">E-Way Bill No.</span><span class="ew-val">${escapeHtml(d.ewayBillNo)}</span></div>`
        }
      </div>
      <div class="est-right">
        <div class="est-line"><span class="el">Estimate Value</span><span class="ev">${escapeHtml(estValueStr)}</span></div>
        <div class="est-line est-wt-hl"><span class="el">Estimate Weight</span><span class="ev">${escapeHtml(estWeightStr)}</span></div>
      </div>
    </div>

    <!-- Terms & Signatory -->
    <div class="ftr-grid ${d.isReceive ? 'rec' : 'iss'}">
      <div class="terms-box">
        <div class="terms-title">Terms &amp; Conditions</div>
        ${d.terms.map((t) => `<div class="term-line">${escapeHtml(t)}</div>`).join('')}
      </div>
      ${!d.isReceive ? '<div class="basis-mid">&bull; ON HIRE BASIS<br/>&bull; ON RETURNABLE BASIS<br/>&bull; NOT FOR SALE</div>' : ''}
      <div class="sig-box">
        <div class="sig-for">For ${escapeHtml(d.companyName)}</div>
        <div class="sig-space">${d.signatureUrl ? `<img src="${escapeHtml(d.signatureUrl)}" alt="Signature" class="sig-img" />` : ''}</div>
        <div class="sig-auth">Authorised Signatory</div>
      </div>
    </div>

    <!-- Highlighted Total Qty & Total Weight Bar at Bottom of Challan -->
    ${(() => {
      const totalWtVal = d.estWeight > 0 ? d.estWeight : d.calcWeight;
      const showBoth = d.estWeight > 0 && d.calcWeight > 0 && Math.round(d.estWeight) !== Math.round(d.calcWeight);
      const wtLabel = totalWtVal > 0 ? `${totalWtVal.toLocaleString('en-IN')} KG` : '0 KG';
      const detail = showBoth ? ` (Item Wt: ${d.calcWeight.toLocaleString('en-IN')} KG | Kata Wt: ${d.estWeight.toLocaleString('en-IN')} KG)` : '';
      return `<div class="total-wt-banner">
        <span class="twb-qty">TOTAL QTY : ${d.totalQty.toLocaleString('en-IN')} PCS</span>
        <span class="twb-wt">TOTAL WT : ${escapeHtml(wtLabel)}${escapeHtml(detail)}</span>
      </div>`;
    })()}
  </section>`;
}

const CHALLAN_PRINT_CSS = `
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 10px; color: #111; background: #fff; }
  .challan-sheet { border: 1.8px solid #111; width: 100%; max-width: 760px; margin: 0 auto 20px; background: #fff; page-break-after: always; }
  .challan-sheet:last-child { page-break-after: auto; margin-bottom: 0; }
  .hdr { display: grid; grid-template-columns: 155px 1fr 140px; border-bottom: 1.5px solid #111; }
  .hdr-left { padding: 6px 8px; display: flex; flex-direction: column; }
  .gst-top { font-size: 9.5px; font-weight: 700; white-space: nowrap; }
  .logo-wrap { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
  .logo-img { width: 48px; height: 56px; object-fit: contain; }
  .ih-badge { font-size: 13px; font-weight: 800; color: #111; }
  .hdr-mid { padding: 6px 4px; text-align: center; }
  .doc-type { font-size: 11px; font-weight: 700; letter-spacing: 0.6px; text-decoration: underline; margin-bottom: 4px; }
  .comp-name { font-size: 19px; font-weight: 900; letter-spacing: 0.2px; color: #0f172a; line-height: 1.12; }
  .comp-addr { font-size: 10.5px; font-weight: 600; color: #222; margin-top: 4px; line-height: 1.3; }
  .hdr-right { padding: 6px 8px; text-align: right; font-size: 11px; font-weight: 700; line-height: 1.28; }
  .issue-chno-top { margin-top: 6px; text-align: center; }
  .issue-chno-top .lbl { font-size: 10px; font-weight: 700; }
  .issue-chno-top .num { font-size: 18px; font-weight: 900; color: #01276B; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr 190px; border-bottom: 1.5px solid #111; }
  .meta-box { padding: 6px 8px; border-right: 1.2px solid #111; font-size: 10.5px; }
  .meta-heading { font-weight: 800; font-size: 10.5px; margin-bottom: 3px; }
  .meta-line { display: flex; gap: 6px; min-height: 19px; align-items: baseline; margin-top: 2px; }
  .meta-line .ml { font-weight: 700; white-space: nowrap; }
  .meta-line .mv { flex: 1; border-bottom: 1px dotted #444; font-weight: 600; color: #01276B; font-size: 10px; min-height: 14px; }
  .meta-right { display: flex; flex-direction: column; }
  .mr-row { display: grid; grid-template-columns: 1fr 1fr; flex: 1; border-top: 1px solid #111; }
  .mr-row:first-child { border-top: none; }
  .mr-row.single { grid-template-columns: 1fr; }
  .mr-cell { padding: 5px 6px; display: flex; flex-direction: column; justify-content: flex-start; text-align: center; }
  .mr-cell.br { border-right: 1px solid #111; }
  .mr-cell.mid { justify-content: center; font-weight: 800; font-size: 12px; }
  .mr-lbl { font-size: 10px; font-weight: 700; }
  .mr-val { font-size: 11px; font-weight: 700; color: #01276B; margin-top: 4px; border-bottom: 1px dotted #666; min-height: 16px; }
  .mr-val.big { font-size: 17px; font-weight: 900; border-bottom: none; }
  .tbl-wrap { position: relative; }
  .watermark {
    position: absolute; top: 44%; left: 50%; transform: translate(-50%, -50%) rotate(-24deg);
    font-size: 54px; font-weight: 900; color: rgba(15, 23, 42, 0.11); letter-spacing: 3px;
    pointer-events: none; white-space: nowrap; z-index: 1;
  }
  .items-tbl { width: 100%; border-collapse: collapse; position: relative; z-index: 2; }
  .items-tbl th { background: #333; color: #fff; font-size: 10px; font-weight: 800; padding: 6px 4px; border-right: 1px solid #fff; border-bottom: 1.5px solid #111; }
  .items-tbl th:last-child { border-right: none; }
  .items-tbl td { border-right: 1.2px solid #111; padding: 4px 6px; font-size: 11px; height: 24px; vertical-align: middle; }
  .items-tbl td:last-child { border-right: none; }
  .items-tbl td.c { text-align: center; }
  .items-tbl td.desc { font-weight: 600; color: #01276B; }
  .items-tbl td.qty { font-weight: 700; color: #01276B; }
  .items-tbl td.hsn-mid { text-align: center; font-weight: 700; color: #01276B; }
  .items-tbl td.bold { font-weight: 800; }
  .total-row td { border-top: 1.2px solid #111; padding: 6px; font-size: 12px; }
  .total-row td.qty-box { border: 1.5px solid #111; color: #01276B; font-size: 13px; }
  .remarks-col { vertical-align: top !important; padding: 10px 6px !important; text-align: center; border-left: 1.2px solid #111; }
  .rem-block { margin-bottom: 24px; }
  .rem-lbl { font-size: 10px; font-weight: 800; color: #111; }
  .rem-val { font-size: 11px; font-weight: 700; color: #01276B; margin-top: 3px; min-height: 16px; }
  .words-row { border-top: 1.5px solid #111; border-bottom: 1.5px solid #111; padding: 6px 8px; display: flex; gap: 8px; font-size: 11px; align-items: baseline; }
  .w-lbl { font-weight: 800; white-space: nowrap; }
  .w-val { flex: 1; font-weight: 700; color: #01276B; border-bottom: 1px dotted #444; }
  .wt-pill { margin-left: 10px; font-weight: 800; color: #01276B; background: #fef08a; border: 1.2px solid #ca8a04; padding: 2px 8px; border-radius: 3px; white-space: nowrap; }
  .est-grid { display: grid; grid-template-columns: 1.15fr 1fr; border-bottom: 1.5px solid #111; }
  .est-left { padding: 8px; border-right: 1.2px solid #111; display: flex; align-items: center; }
  .basis-inline { font-size: 10px; font-weight: 800; }
  .eway-line { display: flex; gap: 6px; width: 100%; font-size: 11px; align-items: baseline; }
  .ew-lbl { font-weight: 800; white-space: nowrap; }
  .ew-val { flex: 1; font-weight: 700; color: #01276B; border-bottom: 1px dotted #444; }
  .est-right { padding: 5px 10px; font-size: 11px; }
  .est-line { display: flex; justify-content: space-between; align-items: baseline; margin: 2px 0; gap: 10px; }
  .est-line.est-wt-hl { background: #fef9c3; padding: 2px 4px; border-radius: 2px; border: 1px solid #eab308; }
  .est-line .el { font-weight: 800; }
  .est-line .ev { font-weight: 800; color: #01276B; font-size: 12px; border-bottom: 1px dotted #666; min-width: 110px; text-align: right; }
  .ftr-grid { display: grid; grid-template-columns: 1.5fr auto 1fr; min-height: 118px; }
  .ftr-grid.rec { grid-template-columns: 1.5fr 1fr; }
  .terms-box { padding: 6px 8px; font-size: 8.5px; line-height: 1.32; border-right: 1.2px solid #111; }
  .terms-title { font-size: 10px; font-weight: 800; margin-bottom: 3px; }
  .basis-mid { padding: 8px 10px; font-size: 9.5px; font-weight: 800; display: flex; align-items: flex-end; justify-content: center; border-right: 1.2px solid #111; line-height: 1.6; }
  .sig-box { padding: 6px 10px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; }
  .sig-for { font-size: 9.5px; font-weight: 800; white-space: nowrap; }
  .sig-space { flex: 1; display: flex; align-items: center; justify-content: center; min-height: 55px; }
  .sig-img { max-height: 52px; max-width: 140px; object-fit: contain; }
  .sig-auth { font-size: 10.5px; font-weight: 800; }
  .total-wt-banner { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 7px 12px; background: #fef08a; border-top: 2px solid #111; font-size: 12.5px; font-weight: 900; color: #01276B; letter-spacing: 0.2px; }
  .total-wt-banner .twb-wt { font-size: 13.5px; }
  @media print { body { padding: 0; } .challan-sheet { margin: 0 auto; border: 1.8px solid #111; } .items-tbl th, .wt-pill, .est-line.est-wt-hl, .total-wt-banner { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

export function exportChallanPdf(challanGroups, ctx = {}) {
  const groups = Array.isArray(challanGroups?.[0]) ? challanGroups : [challanGroups];
  if (!groups.length || !groups[0]?.length) return;
  const win = window.open('', '_blank', 'width=880,height=920');
  if (!win) return;

  const pages = groups.map((lines) => renderChallanPageHtml(buildChallanData(lines, {
    ...ctx,
    site: ctx.siteMap?.get(lines[0]?.siteId) || ctx.site,
    party: ctx.partyMap?.get(String(lines[0]?.partyName || '').toLowerCase()) || ctx.party,
  }))).join('');

  win.document.write(`<!doctype html><html><head><meta charset="utf-8"/>
    <title>${escapeHtml(DEFAULT_COMPANY.name)} - Challan</title>
    <style>${CHALLAN_PRINT_CSS}</style></head><body>${pages}
    <script>window.addEventListener('load',function(){setTimeout(function(){window.print();},250);});</script>
    </body></html>`);
  win.document.close();
}

async function fetchLogoPngBase64() {
  try {
    const res = await fetch('/images/brand-logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onloadend = () => {
        const s = String(r.result || '');
        const idx = s.indexOf(',');
        resolve(idx >= 0 ? s.slice(idx + 1) : null);
      };
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function borderAll(cell, style = 'thin', color = 'FF111111') {
  cell.border = {
    top: { style, color: { argb: color } },
    left: { style, color: { argb: color } },
    bottom: { style, color: { argb: color } },
    right: { style, color: { argb: color } },
  };
}

function borderRange(ws, r1, c1, r2, c2, style = 'thin', color = 'FF111111') {
  const edge = { style, color: { argb: color } };
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      const cell = ws.getCell(r, c);
      const b = { ...(cell.border || {}) };
      if (r === r1) b.top = edge;
      if (r === r2) b.bottom = edge;
      if (c === c1) b.left = edge;
      if (c === c2) b.right = edge;
      cell.border = b;
    }
  }
}

function populateChallanWorksheet(wb, ws, d, logoBase64) {
  const maxCol = d.isReceive ? 7 : 6;
  const lastLet = d.isReceive ? 'G' : 'F';

  ws.columns = d.isReceive
    ? [{ width: 7 }, { width: 34 }, { width: 12 }, { width: 10 }, { width: 11 }, { width: 14 }, { width: 19 }]
    : [{ width: 7 }, { width: 38 }, { width: 13 }, { width: 11 }, { width: 12 }, { width: 20 }];

  // Rows 1-3: Branded Header Box
  ws.getRow(1).height = 18;
  ws.getRow(2).height = 28;
  ws.getRow(3).height = 28;

  ws.getCell('A1').value = `GSTIN No: ${d.companyGstin}`;
  ws.getCell('A1').font = { name: 'Arial', size: 9, bold: true };
  ws.mergeCells('A1:B1');
  ws.mergeCells('A2:A3');
  ws.getCell('A2').value = '';
  ws.getCell('A2').font = { name: 'Arial', size: 11, bold: true };
  ws.getCell('A2').alignment = { horizontal: 'right', vertical: 'bottom' };

  const titleEnd = d.isReceive ? 'E' : 'D';
  ws.mergeCells(`C1:${titleEnd}1`);
  ws.getCell('C1').value = d.docTitle;
  ws.getCell('C1').font = { name: 'Arial', size: 10, bold: true, underline: true };
  ws.getCell('C1').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells(`B2:${titleEnd}2`);
  ws.getCell('B2').value = d.companyName;
  ws.getCell('B2').font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FF0F172A' } };
  ws.getCell('B2').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells(`B3:${titleEnd}3`);
  ws.getCell('B3').value = `${d.companyAddr1}\n${d.companyAddr2}`;
  ws.getCell('B3').font = { name: 'Arial', size: 9, bold: true };
  ws.getCell('B3').alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  const phCol = d.isReceive ? 'F' : 'E';
  ws.mergeCells(`${phCol}1:${lastLet}2`);
  ws.getCell(`${phCol}1`).value = `M: ${d.phones.join('\n')}`;
  ws.getCell(`${phCol}1`).font = { name: 'Arial', size: 9.5, bold: true };
  ws.getCell(`${phCol}1`).alignment = { horizontal: 'right', vertical: 'top', wrapText: true };

  ws.mergeCells(`${phCol}3:${lastLet}3`);
  ws.getCell(`${phCol}3`).value = `Challan No.  ${d.challanNo}`;
  ws.getCell(`${phCol}3`).font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF01276B' } };
  ws.getCell(`${phCol}3`).alignment = { horizontal: 'center', vertical: 'middle' };

  borderRange(ws, 1, 1, 3, maxCol, 'medium');

  if (logoBase64) {
    const imgId = wb.addImage({ base64: logoBase64, extension: 'png' });
    ws.addImage(imgId, { tl: { col: 0.15, row: 1.05 }, ext: { width: 34, height: 46 } });
  }

  // Rows 4-7: Bill To | Place of Supply | Date / Vehicle No
  ws.mergeCells('A4:B4');
  ws.getCell('A4').value = 'Bill To';
  ws.mergeCells('A5:B5');
  ws.getCell('A5').value = `Name : ${d.billTo.name}`;
  ws.mergeCells('A6:B6');
  ws.getCell('A6').value = `Address : ${d.billTo.address}`;
  ws.mergeCells('A7:B7');
  ws.getCell('A7').value = `State Code : ${d.billTo.stateCode}    GSTIN: ${d.billTo.gstin}`;

  const posEndCol = d.isReceive ? 'E' : 'D';
  ws.mergeCells(`C4:${posEndCol}4`);
  ws.getCell('C4').value = 'Place of Supply';
  ws.mergeCells(`C5:${posEndCol}5`);
  ws.getCell('C5').value = `Name : ${d.placeOfSupply.name}`;
  ws.mergeCells(`C6:${posEndCol}6`);
  ws.getCell('C6').value = `Address : ${d.placeOfSupply.address}`;
  ws.mergeCells(`C7:${posEndCol}7`);
  ws.getCell('C7').value = `State Code : ${d.placeOfSupply.stateCode}    GSTIN: ${d.placeOfSupply.gstin}`;

  ws.mergeCells(`${phCol}4:${lastLet}4`);
  ws.getCell(`${phCol}4`).value = 'Date';
  ws.mergeCells(`${phCol}5:${lastLet}5`);
  ws.getCell(`${phCol}5`).value = d.dateText;
  ws.mergeCells(`${phCol}6:${lastLet}6`);
  ws.getCell(`${phCol}6`).value = 'Vehicle No.';
  ws.mergeCells(`${phCol}7:${lastLet}7`);
  ws.getCell(`${phCol}7`).value = d.vehicleNo;

  for (let r = 4; r <= 7; r++) {
    ws.getRow(r).height = r === 6 ? 28 : 20;
    for (let c = 1; c <= maxCol; c++) {
      const cell = ws.getCell(r, c);
      cell.font = {
        name: 'Arial',
        size: 9.5,
        bold: r === 4 || c >= (d.isReceive ? 6 : 5),
        color: { argb: c >= (d.isReceive ? 6 : 5) && (r === 5 || r === 7) ? 'FF01276B' : 'FF111111' },
      };
      cell.alignment = {
        horizontal: c >= (d.isReceive ? 6 : 5) ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };
      borderAll(cell);
    }
  }
  borderRange(ws, 4, 1, 7, maxCol, 'medium');

  // Row 8: Table Header
  const hRow = ws.getRow(8);
  hRow.height = 28;
  const cols = d.isReceive
    ? ['SR. NO', 'DESCRIPTION OF SERVICES', 'HSN CODE', 'QTY', 'UNIT IN PCS', 'RATE/PCS/DAYS', 'REMARKS']
    : ['SR. NO', 'DESCRIPTION OF SERVICES', 'HSN CODE', 'QTY', 'UNIT IN PCS', 'REMARKS'];
  cols.forEach((lbl, idx) => {
    const cell = hRow.getCell(idx + 1);
    cell.value = lbl;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF333333' } };
    cell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    borderAll(cell, 'thin', 'FFFFFFFF');
  });

  // Rows 9..22 (at least 14 item rows)
  const itemRowCount = Math.max(14, d.items.length);
  const firstItemRow = 9;
  const lastItemRow = firstItemRow + itemRowCount - 1;
  const totalRowNum = lastItemRow + 1;

  for (let i = 0; i < itemRowCount; i++) {
    const rNum = firstItemRow + i;
    const it = d.items[i];
    ws.getRow(rNum).height = 20;
    ws.getCell(rNum, 1).value = it ? it.srNo : '';
    ws.getCell(rNum, 2).value = it ? it.description : '';
    ws.getCell(rNum, 3).value = i === 2 ? d.hsnSummary : '';
    ws.getCell(rNum, 4).value = it ? it.qty : '';
    ws.getCell(rNum, 5).value = it ? 'PCS' : '';
    if (d.isReceive) {
      ws.getCell(rNum, 6).value = it && it.rate !== '' ? it.rate : '';
    }
    for (let c = 1; c <= maxCol - 1; c++) {
      const cell = ws.getCell(rNum, c);
      cell.font = { name: 'Arial', size: 10, bold: c === 2 || c === 3 || c === 4, color: { argb: 'FF01276B' } };
      cell.alignment = { horizontal: c === 2 ? 'left' : 'center', vertical: 'middle', wrapText: c === 2 };
      cell.border = {
        left: { style: c === 1 ? 'medium' : 'thin', color: { argb: 'FF111111' } },
        right: { style: 'thin', color: { argb: 'FF111111' } },
      };
    }
  }

  // Merge Remarks sidebar column across all item rows + total row
  ws.mergeCells(`${lastLet}${firstItemRow}:${lastLet}${totalRowNum}`);
  const remCell = ws.getCell(`${lastLet}${firstItemRow}`);
  remCell.value = `Driver Name\n${d.driverName || ''}\n\n\nMobile No.\n${d.driverMobile || ''}\n\n\nCartage\n${d.cartage || ''}\n\n\nTime\n${d.timeSlot || ''}`;
  remCell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FF01276B' } };
  remCell.alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
  borderRange(ws, firstItemRow, maxCol, totalRowNum, maxCol, 'medium');

  // Total Row with LIVE Excel SUM formula
  ws.getRow(totalRowNum).height = 24;
  ws.getCell(totalRowNum, 3).value = 'TOTAL';
  ws.getCell(totalRowNum, 4).value = { formula: `SUM(D${firstItemRow}:D${lastItemRow})`, result: d.totalQty };
  ws.getCell(totalRowNum, 4).numFmt = '#,##0';
  ws.getCell(totalRowNum, 5).value = 'PCS';
  for (let c = 1; c <= maxCol - 1; c++) {
    const cell = ws.getCell(totalRowNum, c);
    cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: c === 4 ? 'FF01276B' : 'FF111111' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    borderAll(cell, c === 4 ? 'medium' : 'thin');
  }

  // Words row + Total Calculated Weight
  const wordsRow = totalRowNum + 1;
  ws.getRow(wordsRow).height = 22;
  if (d.calcWeight > 0) {
    const wordsEndCol = d.isReceive ? 'E' : 'D';
    const wtStartCol = d.isReceive ? 'F' : 'E';
    ws.mergeCells(`A${wordsRow}:${wordsEndCol}${wordsRow}`);
    ws.getCell(`A${wordsRow}`).value = `Total Qty. in words :   ${d.totalQtyWords}`;
    ws.getCell(`A${wordsRow}`).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF01276B' } };
    ws.getCell(`A${wordsRow}`).alignment = { horizontal: 'left', vertical: 'middle' };

    ws.mergeCells(`${wtStartCol}${wordsRow}:${lastLet}${wordsRow}`);
    const wtCell = ws.getCell(`${wtStartCol}${wordsRow}`);
    wtCell.value = `Total Wt: ${d.calcWeight.toLocaleString('en-IN')} KG`;
    wtCell.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF01276B' } };
    wtCell.alignment = { horizontal: 'right', vertical: 'middle' };
    wtCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF08A' } };
  } else {
    ws.mergeCells(`A${wordsRow}:${lastLet}${wordsRow}`);
    ws.getCell(`A${wordsRow}`).value = `Total Qty. in words :   ${d.totalQtyWords}`;
    ws.getCell(`A${wordsRow}`).font = { name: 'Arial', size: 10.5, bold: true, color: { argb: 'FF01276B' } };
    ws.getCell(`A${wordsRow}`).alignment = { horizontal: 'left', vertical: 'middle' };
  }
  borderRange(ws, wordsRow, 1, wordsRow, maxCol, 'medium');

  // Estimate + E-Way Row
  const estRow1 = wordsRow + 1;
  const estRow2 = wordsRow + 2;
  ws.getRow(estRow1).height = 20;
  ws.getRow(estRow2).height = 20;

  ws.mergeCells(`A${estRow1}:C${estRow2}`);
  ws.getCell(`A${estRow1}`).value = d.isReceive
    ? '• ON HIRE BASIS    • ON RETURNABLE BASIS    • NOT FOR SALE'
    : `E-Way Bill No.  ${d.ewayBillNo}`;
  ws.getCell(`A${estRow1}`).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF01276B' } };
  ws.getCell(`A${estRow1}`).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
  borderRange(ws, estRow1, 1, estRow2, 3, 'thin');

  const estValCol = d.isReceive ? 'F' : 'E';
  if (d.isReceive) {
    ws.mergeCells(`D${estRow1}:E${estRow1}`);
    ws.mergeCells(`D${estRow2}:E${estRow2}`);
  }
  ws.getCell(`D${estRow1}`).value = 'Estimate Value';
  ws.mergeCells(`${estValCol}${estRow1}:${lastLet}${estRow1}`);
  ws.getCell(`${estValCol}${estRow1}`).value = d.estValue > 0 ? `${d.estValue.toLocaleString('en-IN')}/-` : '';

  ws.getCell(`D${estRow2}`).value = 'Estimate Weight';
  ws.mergeCells(`${estValCol}${estRow2}:${lastLet}${estRow2}`);
  ws.getCell(`${estValCol}${estRow2}`).value = d.estWeight > 0 ? `${d.estWeight.toLocaleString('en-IN')} KGS` : '';

  for (const r of [estRow1, estRow2]) {
    for (let c = 4; c <= maxCol; c++) {
      const cell = ws.getCell(r, c);
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: c >= (d.isReceive ? 6 : 5) ? 'FF01276B' : 'FF111111' } };
      cell.alignment = { horizontal: c >= (d.isReceive ? 6 : 5) ? 'right' : 'left', vertical: 'middle' };
      if (r === estRow2) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9C3' } };
      }
      borderAll(cell);
    }
  }
  borderRange(ws, estRow1, 1, estRow2, maxCol, 'medium');

  // Terms & Conditions + Signatory
  const ftrStart = estRow2 + 1;
  const ftrEnd = ftrStart + 4;
  for (let r = ftrStart; r <= ftrEnd; r++) ws.getRow(r).height = 20;

  ws.mergeCells(`A${ftrStart}:${d.isReceive ? 'D' : 'C'}${ftrEnd}`);
  ws.getCell(`A${ftrStart}`).value = `Terms & Conditions\n${d.terms.join('\n')}`;
  ws.getCell(`A${ftrStart}`).font = { name: 'Arial', size: 7.5 };
  ws.getCell(`A${ftrStart}`).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  borderRange(ws, ftrStart, 1, ftrEnd, d.isReceive ? 4 : 3, 'thin');

  if (!d.isReceive) {
    ws.mergeCells(`D${ftrStart}:D${ftrEnd}`);
    ws.getCell(`D${ftrStart}`).value = '• ON HIRE BASIS\n• ON RETURNABLE BASIS\n• NOT FOR SALE';
    ws.getCell(`D${ftrStart}`).font = { name: 'Arial', size: 8.5, bold: true };
    ws.getCell(`D${ftrStart}`).alignment = { horizontal: 'center', vertical: 'bottom', wrapText: true };
    borderRange(ws, ftrStart, 4, ftrEnd, 4, 'thin');
  }

  ws.mergeCells(`E${ftrStart}:${lastLet}${ftrStart}`);
  ws.getCell(`E${ftrStart}`).value = `For ${d.companyName}`;
  ws.getCell(`E${ftrStart}`).font = { name: 'Arial', size: 9, bold: true };
  ws.getCell(`E${ftrStart}`).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  ws.mergeCells(`E${ftrStart + 1}:${lastLet}${ftrEnd - 1}`);
  ws.getCell(`E${ftrStart + 1}`).value = '';

  ws.mergeCells(`E${ftrEnd}:${lastLet}${ftrEnd}`);
  ws.getCell(`E${ftrEnd}`).value = 'Authorised Signatory';
  ws.getCell(`E${ftrEnd}`).font = { name: 'Arial', size: 9.5, bold: true };
  ws.getCell(`E${ftrEnd}`).alignment = { horizontal: 'center', vertical: 'middle' };

  borderRange(ws, ftrStart, 5, ftrEnd, maxCol, 'thin');
  borderRange(ws, ftrStart, 1, ftrEnd, maxCol, 'medium');

  // Highlighted Total Qty & Total Weight Bar at Bottom of Challan
  const summaryRow = ftrEnd + 1;
  ws.getRow(summaryRow).height = 28;
  const totalWtVal = d.estWeight > 0 ? d.estWeight : d.calcWeight;
  const showBoth = d.estWeight > 0 && d.calcWeight > 0 && Math.round(d.estWeight) !== Math.round(d.calcWeight);
  const wtLabel = totalWtVal > 0 ? `${totalWtVal.toLocaleString('en-IN')} KG` : '0 KG';
  const detail = showBoth ? ` (Item Wt: ${d.calcWeight.toLocaleString('en-IN')} KG | Kata Wt: ${d.estWeight.toLocaleString('en-IN')} KG)` : '';

  const qtyEndCol = d.isReceive ? 'C' : 'B';
  const wtBannerStart = d.isReceive ? 'D' : 'C';
  ws.mergeCells(`A${summaryRow}:${qtyEndCol}${summaryRow}`);
  const sQtyCell = ws.getCell(`A${summaryRow}`);
  sQtyCell.value = `TOTAL QTY : ${d.totalQty.toLocaleString('en-IN')} PCS`;
  sQtyCell.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF01276B' } };
  sQtyCell.alignment = { horizontal: 'left', vertical: 'middle' };

  ws.mergeCells(`${wtBannerStart}${summaryRow}:${lastLet}${summaryRow}`);
  const sWtCell = ws.getCell(`${wtBannerStart}${summaryRow}`);
  sWtCell.value = `TOTAL WT : ${wtLabel}${detail}`;
  sWtCell.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF01276B' } };
  sWtCell.alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };

  for (let c = 1; c <= maxCol; c++) {
    ws.getCell(summaryRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF08A' } };
  }
  borderRange(ws, summaryRow, 1, summaryRow, maxCol, 'medium');

  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    margins: { left: 0.25, right: 0.25, top: 0.25, bottom: 0.25, header: 0, footer: 0 },
  };
}

export async function exportChallanExcel(challanGroups, ctx = {}) {
  const groups = Array.isArray(challanGroups?.[0]) ? challanGroups : [challanGroups];
  if (!groups.length || !groups[0]?.length) return;

  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = DEFAULT_COMPANY.name;
  wb.created = new Date();
  const logoBase64 = await fetchLogoPngBase64();

  const usedNames = new Set();
  groups.forEach((lines, idx) => {
    const d = buildChallanData(lines, {
      ...ctx,
      site: ctx.siteMap?.get(lines[0]?.siteId) || ctx.site,
      party: ctx.partyMap?.get(String(lines[0]?.partyName || '').toLowerCase()) || ctx.party,
    });
    let sheetName = `${d.isReceive ? 'REC' : 'DEL'}-${d.challanNo || idx + 1}`.replace(/[\\/*?:[\]]/g, '-').slice(0, 28);
    if (usedNames.has(sheetName)) sheetName = `${sheetName}_${idx + 1}`.slice(0, 31);
    usedNames.add(sheetName);
    const ws = wb.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
    populateChallanWorksheet(wb, ws, d, logoBase64);
  });

  const buf = await wb.xlsx.writeBuffer();
  const firstNo = groups.length === 1 ? groups[0][0]?.challanNumber || 'sheet' : 'all';
  const kind = ctx.mode === 'IN' || ['RECEIVE', 'RECEIVE_EXCESS'].includes(String(groups[0][0]?.type || '').toUpperCase())
    ? 'Received-Goods'
    : 'Delivery-Challan';
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SKYWINN-${kind}-${firstNo}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
