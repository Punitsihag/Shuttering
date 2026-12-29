import React from 'react';
import { Download, FileText } from 'lucide-react';

function downloadJson(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

import { exportBrandedExcel } from '../../utils/exportUtils';

function downloadCsv(filename, headers, rows) {
  return exportBrandedExcel(filename, headers, rows);
}

export function DailyRegisterView({ date, onDateChange, entries }) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1e3a8a]">Daily Register (Rojnamcha)</h2>
          <p className="text-xs text-slate-500">All challans, payments, charges, stock, and bills for selected date.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded text-sm"
          />
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `daily-register-${date}.csv`,
                ['Type', 'Ref', 'Party/Item', 'Details', 'Amount', 'Date'],
                entries.map((e) => [e.entryType, e.refNo, e.partyOrItem, e.details, e.amount, e.date])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1e3a8a] text-white rounded text-xs font-bold cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No transactions recorded on {date}.</div>
        ) : (
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="p-3 border-b">Entry Type</th>
                <th className="p-3 border-b">Ref #</th>
                <th className="p-3 border-b">Party / Site / Item</th>
                <th className="p-3 border-b">Details</th>
                <th className="p-3 border-b text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e, i) => (
                <tr key={i}>
                  <td className="p-3 font-bold text-xs text-[#1e3a8a]">{e.entryType}</td>
                  <td className="p-3 font-mono text-xs">{e.refNo}</td>
                  <td className="p-3 font-semibold">{e.partyOrItem}</td>
                  <td className="p-3 text-slate-600">{e.details}</td>
                  <td className="p-3 text-right font-bold">₹{Number(e.amount || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function PartyPendingView({ data }) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-slate-200 p-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#1e3a8a]">Party Wise Pending Items</h2>
          <p className="text-xs text-slate-500">Live item counts and weight held across every party and site.</p>
        </div>
      </div>
      {data.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-slate-500 text-sm">
          No pending items across any party.
        </div>
      ) : (
        <div className="space-y-4">
          {data.map((p) => (
            <div key={p.partyName} className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-[#1e3a8a] text-base">{p.partyName}</h3>
                  <span className="text-xs text-slate-500">{p.siteCount} site(s)</span>
                </div>
                <div className="flex gap-4 text-sm font-bold">
                  <span className="text-[#1e3a8a]">Pending: {p.totalPendingQty} pcs</span>
                  <span className="text-slate-600">Weight: {p.totalPendingWeightKg} kg</span>
                </div>
              </div>
              {p.items.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">All items returned.</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-slate-500 uppercase border-b">
                    <tr>
                      <th className="p-3">Site</th>
                      <th className="p-3">Item</th>
                      <th className="p-3 text-right">Pending Qty</th>
                      <th className="p-3 text-right">Weight (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {p.items.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-medium">{row.siteName}</td>
                        <td className="p-3">{row.itemName}</td>
                        <td className="p-3 text-right font-bold text-[#1e3a8a]">{row.pendingQty}</td>
                        <td className="p-3 text-right">{row.pendingWeightKg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PartyLedgerView({ data }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#1e3a8a]">Party-Wise Ledger</h2>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              'party-wise-ledger.csv',
              ['Party', 'Sites', 'Billed', 'Other Charges', 'Paid', 'TDS', 'Net Due'],
              data.map((r) => [r.partyName, r.siteCount, r.totalBilled, r.totalOtherCharges, r.totalPaid, r.totalTds, r.netDue])
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1e3a8a] text-white rounded text-xs font-bold cursor-pointer"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>
      {data.length === 0 ? (
        <div className="p-8 text-center text-slate-500 text-sm">No party ledger records yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
              <tr>
                <th className="p-3 border-b">Party Name</th>
                <th className="p-3 border-b text-right">Sites</th>
                <th className="p-3 border-b text-right">Total Billed</th>
                <th className="p-3 border-b text-right">Other Charges</th>
                <th className="p-3 border-b text-right">Paid</th>
                <th className="p-3 border-b text-right">TDS</th>
                <th className="p-3 border-b text-right">Net Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((r) => (
                <tr key={r.partyName}>
                  <td className="p-3 font-bold text-[#1e3a8a]">{r.partyName}</td>
                  <td className="p-3 text-right">{r.siteCount}</td>
                  <td className="p-3 text-right">₹{Number(r.totalBilled).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right">₹{Number(r.totalOtherCharges).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right text-green-700 font-semibold">₹{Number(r.totalPaid).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right">₹{Number(r.totalTds).toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right font-bold text-red-600">₹{Number(r.netDue).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function MonthlyChartsView({ title, mode, data }) {
  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(Number(d.billedAmount), Number(d.collectedAmount), Number(d.estimatedRent)))
  );

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#1e3a8a]">{title}</h2>
        <div className="flex gap-4 text-xs font-semibold">
          {(mode === 'billing' || mode === 'comparison') && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#1e3a8a] inline-block" /> Billed
            </span>
          )}
          {mode === 'comparison' && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#4CAF50] inline-block" /> Collected
            </span>
          )}
          {mode === 'estimated' && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#FF9800] inline-block" /> Estimated Rent
            </span>
          )}
        </div>
      </div>

      <div className="h-60 flex items-end gap-4 pt-6 border-b border-slate-200 pb-2">
        {data.map((d) => (
          <div key={d.month} className="flex-1 flex flex-col items-center h-full justify-end">
            <div className="flex items-end justify-center gap-1.5 w-full h-48">
              {(mode === 'billing' || mode === 'comparison') && (
                <div
                  title={`Billed: ₹${d.billedAmount}`}
                  className="w-5 sm:w-7 bg-[#1e3a8a] rounded-t transition-all"
                  style={{ height: `${Math.max(4, (Number(d.billedAmount) / maxVal) * 100)}%` }}
                />
              )}
              {mode === 'comparison' && (
                <div
                  title={`Collected: ₹${d.collectedAmount}`}
                  className="w-5 sm:w-7 bg-[#4CAF50] rounded-t transition-all"
                  style={{ height: `${Math.max(4, (Number(d.collectedAmount) / maxVal) * 100)}%` }}
                />
              )}
              {mode === 'estimated' && (
                <div
                  title={`Est. Rent: ₹${d.estimatedRent}`}
                  className="w-6 sm:w-8 bg-[#FF9800] rounded-t transition-all"
                  style={{ height: `${Math.max(4, (Number(d.estimatedRent) / maxVal) * 100)}%` }}
                />
              )}
            </div>
            <span className="text-[11px] font-semibold text-slate-600 mt-2">{d.month}</span>
          </div>
        ))}
      </div>

      <table className="w-full text-left text-sm border-collapse">
        <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
          <tr>
            <th className="p-3 border-b">Month</th>
            <th className="p-3 border-b text-right">Billed (₹)</th>
            <th className="p-3 border-b text-right">Collected (₹)</th>
            <th className="p-3 border-b text-right">Estimated Rent (₹)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((d) => (
            <tr key={d.month}>
              <td className="p-3 font-bold text-[#1e3a8a]">{d.month}</td>
              <td className="p-3 text-right">₹{Number(d.billedAmount).toLocaleString('en-IN')}</td>
              <td className="p-3 text-right text-green-700 font-semibold">₹{Number(d.collectedAmount).toLocaleString('en-IN')}</td>
              <td className="p-3 text-right text-amber-700 font-semibold">₹{Number(d.estimatedRent).toLocaleString('en-IN')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GstReportsView({ mode, gstr1, gstr3b, onGoToInvoiceRegister }) {
  const [search, setSearch] = React.useState('');
  const filteredGstr1 = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = gstr1 || [];
    if (!q) return list;
    return list.filter(
      (r) =>
        (r.invoiceNumber || '').toLowerCase().includes(q) ||
        (r.partyName || '').toLowerCase().includes(q) ||
        (r.customerGstin || '').toLowerCase().includes(q) ||
        (r.hsnOrSac || '').toLowerCase().includes(q) ||
        (r.date || '').toLowerCase().includes(q)
    );
  }, [gstr1, search]);

  return (
    <div className="space-y-6">
      {/* Live Integrated GST Filing Card matching /reports/gstr1 & /reports/gstr-3b */}
      <div className="bg-white rounded-[6px] border border-slate-200 p-8 max-w-2xl mx-auto text-center space-y-4 shadow-xs">
        <div className="w-20 h-20 rounded-2xl bg-[#eef3f8] text-[#2c4762] mx-auto flex items-center justify-center">
          <FileText size={38} />
        </div>
        <h1 className="text-2xl font-bold text-[#223354]">🚀 Integrated GST Filing</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          You will soon be able to file GSTR1 and GSTR3B directly from scaffoldingapp.com with just one click. This feature is currently under development and is expected to launch by <strong>30 July 2026</strong>.
        </p>
        <p className="text-sm text-slate-600">
          Meanwhile, you can generate GST data by exporting <strong>Excel/PDF reports</strong> from the Invoice Register page.
        </p>
        {onGoToInvoiceRegister && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoToInvoiceRegister}
              className="bg-[#2c4762] hover:bg-[#1f3448] text-white font-bold text-sm px-6 py-2.5 rounded-[4px] cursor-pointer"
            >
              Go to Invoice Register
            </button>
          </div>
        )}
      </div>

      {mode === 'gstr1' ? (
        <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#1e3a8a]">GSTR-1 Outward Supplies Report</h2>
              <p className="text-xs text-slate-500">Includes all GST Rental &amp; Sale Invoices</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search invoice, party, GSTIN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded w-48 sm:w-56 focus:outline-none focus:border-[#1e3a8a]"
              />
              <button
                type="button"
                onClick={() => downloadJson('gstr1-report.json', filteredGstr1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1e3a8a] text-white rounded text-xs font-bold cursor-pointer"
              >
                <Download size={14} /> Export JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'gstr1-report.csv',
                    ['Invoice #', 'Party', 'GSTIN', 'HSN/SAC', 'Date', 'Taxable', 'GST %', 'CGST', 'SGST', 'Total'],
                    filteredGstr1.map((r) => [r.invoiceNumber, r.partyName, r.customerGstin, r.hsnOrSac, r.date, r.taxableValue, r.gstPercent, r.cgst, r.sgst, r.totalValue])
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#4CAF50] text-white rounded text-xs font-bold cursor-pointer"
              >
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          {filteredGstr1.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">No GST invoices found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-50 text-xs text-slate-600 uppercase">
                  <tr>
                    <th className="p-3 border-b">Invoice #</th>
                    <th className="p-3 border-b">Party</th>
                    <th className="p-3 border-b">GSTIN</th>
                    <th className="p-3 border-b">HSN/SAC</th>
                    <th className="p-3 border-b text-right">Taxable</th>
                    <th className="p-3 border-b text-right">CGST</th>
                    <th className="p-3 border-b text-right">SGST</th>
                    <th className="p-3 border-b text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGstr1.map((r) => (
                    <tr key={r.invoiceNumber}>
                      <td className="p-3 font-mono font-bold text-[#1e3a8a]">{r.invoiceNumber}</td>
                      <td className="p-3 font-semibold">{r.partyName}</td>
                      <td className="p-3 font-mono text-xs">{r.customerGstin || 'URP'}</td>
                      <td className="p-3 text-xs">{r.hsnOrSac}</td>
                      <td className="p-3 text-right">₹{Number(r.taxableValue).toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right">₹{Number(r.cgst).toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right">₹{Number(r.sgst).toLocaleString('en-IN')}</td>
                      <td className="p-3 text-right font-bold">₹{Number(r.totalValue).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-[#1e3a8a]">GSTR-3B Tax Summary</h2>
              <p className="text-xs text-slate-500">Consolidated monthly outward GST liability</p>
            </div>
            <button
              type="button"
              onClick={() => downloadJson('gstr3b-summary.json', gstr3b)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1e3a8a] text-white rounded text-xs font-bold cursor-pointer"
            >
              <Download size={14} /> Export JSON
            </button>
          </div>
          {gstr3b && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="p-4 rounded bg-slate-50 border">
                <div className="text-xs text-slate-500">GST Invoices</div>
                <div className="text-xl font-bold text-[#1e3a8a] mt-1">{gstr3b.invoiceCount}</div>
              </div>
              <div className="p-4 rounded bg-slate-50 border">
                <div className="text-xs text-slate-500">Taxable Supplies</div>
                <div className="text-xl font-bold text-[#1e3a8a] mt-1">₹{Number(gstr3b.totalTaxableSupplies).toLocaleString('en-IN')}</div>
              </div>
              <div className="p-4 rounded bg-slate-50 border">
                <div className="text-xs text-slate-500">CGST</div>
                <div className="text-xl font-bold text-[#1e3a8a] mt-1">₹{Number(gstr3b.totalCgst).toLocaleString('en-IN')}</div>
              </div>
              <div className="p-4 rounded bg-slate-50 border">
                <div className="text-xs text-slate-500">SGST</div>
                <div className="text-xl font-bold text-[#1e3a8a] mt-1">₹{Number(gstr3b.totalSgst).toLocaleString('en-IN')}</div>
              </div>
              <div className="p-4 rounded bg-blue-50 border border-blue-200">
                <div className="text-xs text-blue-800 font-bold">Total Tax Payable</div>
                <div className="text-xl font-bold text-[#1e3a8a] mt-1">₹{Number(gstr3b.totalTaxPayable).toLocaleString('en-IN')}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
