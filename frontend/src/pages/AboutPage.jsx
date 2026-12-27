import React, { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { FOUNDERS } from '../data/about';
import { useBranding } from '../context/BrandingContext';

function FounderCard({ founder }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="p-8 rounded-lg bg-white border border-black/8 flex flex-col items-center text-center">
      {!imgFailed ? (
        <img
          src={founder.photoUrl}
          alt={founder.name}
          onError={() => setImgFailed(true)}
          className="w-36 h-36 rounded-full object-cover mb-4 border-4 border-slate-200"
        />
      ) : (
        <div
          className="w-36 h-36 rounded-full flex items-center justify-center text-4xl font-bold text-white mb-4"
          style={{ backgroundColor: founder.avatarBg }}
        >
          {founder.initials}
        </div>
      )}
      <h3 className="text-xl font-bold text-[#1e3a8a] mb-3">{founder.name}</h3>
      <p className="text-sm text-[#475569] leading-relaxed">{founder.bio}</p>
    </div>
  );
}

export default function AboutPage() {
  const { brandName, companyAddress } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';

  useEffect(() => {
    document.title = `About Us – ${displayBrand}`;
  }, [displayBrand]);

  return (
    <div className="bg-[#f8fafc] min-h-[70vh]">
      <PageHeader
        title={displayBrand}
        subtitle="Guided by experienced professionals from the scaffolding and shuttering industry, we have utilized over a decade of knowledge in this intricate field to make it our objective to streamline its billing system."
        tone="primary"
        minHeight="min-h-[34vh]"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="space-y-6 mb-12">
          <div className="bg-white p-6 md:p-8 rounded-lg border border-black/8">
            <h2 className="text-2xl font-bold text-[#1e3a8a] mb-3">Our Mission</h2>
            <p className="text-[#334155] leading-relaxed">
              {displayBrand} has a mission to simplify the shuttering and scaffolding
              billing system and make it 100% paperless. The traditional manual billing system used
              in this business is challenging and error-prone. Due to the complexity of manual
              mathematical calculations, errors are common, which can result in financial losses or
              dissatisfied customers who discover faults in their invoice total. Our mission is to
              perfect the shuttering billing system and make it super easy to operate so that
              everyone can use it without any training. We are excited to announce that our web app
              (for laptops) and mobile apps are fully loaded with features, making invoicing and
              stock management effortless. Our team is working hard to advance this mission and
              make the shuttering business easy for everyone.
            </p>
          </div>

          <div className="bg-white p-6 md:p-8 rounded-lg border border-black/8">
            <h2 className="text-2xl font-bold text-[#1e3a8a] mb-3">Our History</h2>
            <div className="space-y-4 text-[#334155] leading-relaxed">
              <p>
                We come from a background in the shuttering and scaffolding industry, which has been
                a part of our family business for many years. We have experienced firsthand the
                complexity of its billing and stock management. We would spend hours creating bills
                and searching for balanced items, which was a time-consuming and frustrating process.
              </p>
              <p>
                In 2017, after spending over 12 years in the industry, we decided to leverage
                technology to simplify this process. We created an Android App for our own stores,
                and after using it extensively for four years, we realized how effective it was. In
                September 2021, we released the app on Google Play Store for other shuttering and
                scaffolding stores to use, and it quickly gained popularity. Currently, it is being
                used by more than 10,000 stores actively throughout the country.
              </p>
              <p>
                Due to the success of the mobile app, we decided to expand to other platforms, such
                as tablets and computers. We are proud to announce that our solution is now
                available on all types of devices. If you have a mobile or tablet device, you can
                download it from the Play Store, and if you have a laptop or computer, you can use
                our web application.
              </p>
            </div>
          </div>

          {companyAddress && (
            <div className="bg-white p-6 md:p-8 rounded-lg border border-black/8">
              <h2 className="text-2xl font-bold text-[#1e3a8a] mb-2">Registered Office</h2>
              <p className="font-bold text-[#1e3a8a] mb-1">{displayBrand}</p>
              <p className="text-[#334155]">{companyAddress}</p>
            </div>
          )}
        </div>

        <h2 className="text-3xl font-bold text-[#1e3a8a] text-center mb-8">Founders</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FOUNDERS.map((founder) => (
            <FounderCard key={founder.name} founder={founder} />
          ))}
        </div>
      </div>
    </div>
  );
}
