import React, { useState } from 'react';

export function WebAppMockup() {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="https://shutteringapp.com/c0a85533a1991af36682.jpg"
        alt="shuttering"
        onError={() => setImgFailed(true)}
        className="w-full max-h-[360px] object-contain rounded-lg mx-auto block"
      />
    );
  }

  const bars = [
    { month: 'Apr', rent: 64, pay: 52 },
    { month: 'May', rent: 78, pay: 66 },
    { month: 'Jun', rent: 92, pay: 75 },
    { month: 'Jul', rent: 84, pay: 79 },
    { month: 'Aug', rent: 96, pay: 88 },
    { month: 'Sep', rent: 88, pay: 82 },
  ];

  return (
    <div className="rounded-lg overflow-hidden border-[8px] border-slate-800 bg-slate-50 shadow-md">
      <div className="flex min-h-[250px]">
        <div className="w-32 bg-[#314d67] text-white p-3 text-[11px]">
          <div className="font-bold mb-3">Scaffoldingapp</div>
          {['Current Accounts', 'Godown Stock', 'Daily Register', 'Rental Stats', 'Bulk Billing'].map(
            (item, idx) => (
              <div
                key={item}
                className={`py-1 px-2 mb-1 rounded ${idx === 3 ? 'bg-white/20' : ''}`}
              >
                {item}
              </div>
            )
          )}
        </div>
        <div className="flex-1 p-4">
          <div className="text-xs font-bold text-[#1e3a8a] mb-3">
            Rental Statistics (Monthwise Total Rent vs Payments)
          </div>
          <div className="flex items-end gap-3 h-40 pt-4">
            {bars.map((b) => (
              <div key={b.month} className="flex-1 text-center">
                <div className="flex items-end justify-center gap-1 h-32">
                  <div className="w-3 bg-[#1e3a8a] rounded-t" style={{ height: `${b.rent}%` }} />
                  <div className="w-3 bg-[#4CAF50] rounded-t" style={{ height: `${b.pay}%` }} />
                </div>
                <span className="text-[10px] text-slate-500">{b.month}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MobileAppMockup() {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="https://shutteringapp.com/5af1cb634b38a9ddb15b.jpeg"
        alt="shuttering"
        onError={() => setImgFailed(true)}
        className="w-full max-h-[380px] object-contain rounded-lg mx-auto block"
      />
    );
  }

  return (
    <div className="w-60 mx-auto rounded-3xl border-[7px] border-slate-900 overflow-hidden bg-slate-50 shadow-lg">
      <div className="bg-[#314d67] text-white p-3">
        <div className="text-sm font-bold mb-2">Accounts</div>
        <div className="flex gap-1.5">
          {['Current', 'Closed', 'Defaulter'].map((tab, i) => (
            <span
              key={tab}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                i === 0 ? 'bg-white text-[#314d67]' : 'bg-white/20 text-white'
              }`}
            >
              {tab}
            </span>
          ))}
        </div>
      </div>
      <div className="p-3 space-y-2.5">
        {[
          { site: 'Apex Metro Tower - Site A', due: '₹ 48,500' },
          { site: 'Shree Infra Residency', due: '₹ 21,900' },
        ].map((card) => (
          <div key={card.site} className="p-2.5 rounded-lg bg-white border border-slate-200">
            <div className="text-[11px] font-bold text-[#1e3a8a]">{card.site}</div>
            <div className="text-[11px] text-slate-500 mb-2">Balance Due: {card.due}</div>
            <div className="flex flex-wrap gap-1">
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-800">
                Issue Items
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-green-100 text-green-800">
                Receive
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-800">
                Lost Items
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
