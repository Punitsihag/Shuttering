import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import FeatureIcon from '../components/FeatureIcon';
import PlatformsSection from '../components/PlatformsSection';
import { FAIR_PRICING_PILLARS, PRICING_CHECKLIST, PRICING_PLANS } from '../data/pricing';
import { useBranding } from '../context/BrandingContext';

export default function PricingPage() {
  const { brandName, whatsappPricingUrl } = useBranding();

  useEffect(() => {
    document.title = `Pricing – ${brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING'}`;
  }, [brandName]);

  return (
    <div>
      <PageHeader
        title="Fair Pricing That Grows With Your Business"
        subtitle="We believe in transparent, fair pricing that makes sense for your business. Our flexible plans are designed to grow with you, ensuring you get exceptional value for every rupee you invest."
        tone="primary"
        minHeight="min-h-[40vh]"
      >
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href={whatsappPricingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#128C7E] text-white font-bold px-6 py-3 rounded-md text-[15px]"
          >
            <MessageCircle size={18} />
            Get Pricing on WhatsApp
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 border border-white text-white hover:bg-white/10 font-bold px-6 py-3 rounded-md text-[15px]"
          >
            Contact Us
          </Link>
        </div>
      </PageHeader>

      {/* Section 1 */}
      <section className="bg-[#f8fafc] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-[28px] md:text-[36px] font-bold text-[#1e3a8a] mb-3">
              Why Our Pricing is Fair &amp; Transparent
            </h2>
            <p className="text-[#64748b] max-w-2xl mx-auto leading-relaxed">
              We&apos;ve designed our pricing to be straightforward, fair, and flexible. No hidden
              costs, no surprises - just honest pricing that works for businesses of all sizes.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FAIR_PRICING_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="p-6 rounded-lg bg-white border border-black/8 flex flex-col items-center text-center transition-all hover:-translate-y-1 hover:shadow-lg"
              >
                <div
                  className="w-15 h-15 rounded-full flex items-center justify-center mb-4"
                  style={{ backgroundColor: `${pillar.color}15` }}
                >
                  <FeatureIcon iconKey={pillar.iconKey} color={pillar.color} size={28} />
                </div>
                <h3 className="text-[17px] font-bold text-[#1e3a8a] mb-2">{pillar.title}</h3>
                <p className="text-sm text-[#64748b] leading-relaxed">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2 */}
      <PlatformsSection
        variant="pricing"
        subtitle="All plans work seamlessly across all platforms. Work from your computer, manage on-the-go with mobile apps, or use tablets - we've got you covered."
      />

      {/* Section 3: Choose Your Plan */}
      <section className="bg-[#f8fafc] py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-[28px] md:text-[36px] font-bold text-[#1e3a8a] mb-3">
              Choose Your Plan
            </h2>
            <p className="text-[#64748b] max-w-2xl mx-auto leading-relaxed">
              All plans include full access to features and work on all devices (Web, Android &amp;
              iOS). Choose the pricing model that best fits your business needs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col rounded-lg overflow-hidden bg-white ${
                  plan.highlighted
                    ? 'border-2 border-[#1e3a8a] shadow-lg'
                    : 'border border-black/10'
                }`}
              >
                <div
                  className={`p-6 text-center border-b border-black/6 ${
                    plan.highlighted ? 'bg-[#eff6ff]' : 'bg-white'
                  }`}
                >
                  <h3 className="text-2xl font-bold text-[#1e3a8a] mb-2">{plan.title}</h3>
                  <p className="text-sm text-[#475569]">{plan.subtitle}</p>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  {plan.showChecklist ? (
                    <ul className="space-y-2 mb-6">
                      {PRICING_CHECKLIST.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-[13.5px] text-[#334155]">
                          <CheckCircle2 size={17} className="text-[#4CAF50] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="flex-1 flex items-center justify-center py-10 text-center">
                      <span className="text-lg font-semibold text-[#1e3a8a]">{plan.bodyText}</span>
                    </div>
                  )}

                  {plan.ctaType === 'trial' ? (
                    <Link
                      to="/signup"
                      className="w-full text-center border border-[#1e3a8a] text-[#1e3a8a] hover:bg-blue-50 font-bold py-3 rounded-md"
                    >
                      {plan.ctaText}
                    </Link>
                  ) : (
                    <a
                      href={whatsappPricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full text-center bg-[#1e3a8a] hover:bg-[#172554] text-white font-bold py-3 rounded-md"
                    >
                      {plan.ctaText}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4 */}
      <section className="bg-white py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-[28px] md:text-[36px] font-bold text-[#1e3a8a] mb-3">
              What You Get With Every Plan
            </h2>
            <p className="text-[#64748b] max-w-2xl mx-auto leading-relaxed">
              Every plan includes our complete feature set and works on all devices (Web, Android
              &amp; iOS). The only difference is the pricing model.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {PRICING_CHECKLIST.map((item) => (
              <div
                key={item}
                className="p-4 rounded-md bg-[#f8fafc] border border-black/6 flex items-center gap-3"
              >
                <CheckCircle2 size={18} className="text-[#4CAF50] shrink-0" />
                <span className="text-sm font-medium text-[#223354]">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-[#1e3a8a] text-white py-14 text-center">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-white/90 leading-relaxed mb-8">
            Contact us today to discover our competitive pricing and see how we can help transform
            your scaffolding rental business. Our team is ready to answer your questions and
            provide a custom quote tailored to your needs.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
            <a
              href={whatsappPricingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#25D366] hover:bg-[#128C7E] text-white font-bold px-6 py-3 rounded-md"
            >
              <MessageCircle size={18} />
              Get Pricing on WhatsApp
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 border border-white text-white hover:bg-white/10 font-bold px-6 py-3 rounded-md"
            >
              <Mail size={18} />
              Contact via Email
            </Link>
          </div>
          <p className="text-sm text-white/80">
            We&apos;re here to help you find the perfect plan for your business. Reach out anytime -
            we&apos;d love to hear from you!
          </p>
        </div>
      </section>
    </div>
  );
}
