import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { useBranding } from '../context/BrandingContext';

function LegalWrapper({ title, subtitle, pageTitle, children }) {
  useEffect(() => {
    document.title = pageTitle;
    window.scrollTo(0, 0);
  }, [pageTitle]);

  return (
    <div className="bg-[#f8fafc] min-h-[72vh]">
      <PageHeader title={title} subtitle={subtitle} tone="primary" minHeight="min-h-[25vh]" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white p-6 md:p-10 rounded-lg border border-black/8 text-[#334155] leading-relaxed space-y-5">
          {children}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  const { brandName, companyAddress, supportEmail } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <LegalWrapper title="Privacy Policy" pageTitle={`Privacy Policy | ${displayBrand}`}>
      <h2 className="text-2xl font-bold text-[#1e3a8a]">Privacy Policy</h2>
      <p>
        This privacy policy sets out how {displayBrand} uses and protects any information that you
        give {displayBrand} when you use this website.
      </p>
      <p>
        {displayBrand} is committed to ensuring that your privacy is protected. Should we ask you to
        provide certain information by which you can be identified when using this website, and then
        you can be assured that it will only be used in accordance with this privacy statement.
      </p>
      <p>
        {displayBrand} may change this policy from time to time by updating this page. You should
        check this page from time to time to ensure that you are happy with any changes.
      </p>
      <div>
        <h3 className="font-bold text-[#1e3a8a] mb-1">Registered Office</h3>
        <p>{displayBrand}</p>
        <p>{companyAddress}</p>
      </div>
      <div>
        <h3 className="font-bold text-[#1e3a8a] mb-1">We may collect the following information:</h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>Name and job title</li>
          <li>Contact information including email address</li>
          <li>Demographic information such as postcode, preferences and interests</li>
          <li>Other information relevant to customer surveys and/or offers</li>
        </ul>
      </div>
      <div>
        <h3 className="font-bold text-[#1e3a8a] mb-1">What we do with the information we gather</h3>
        <p className="mb-2">
          We require this information to understand your needs and provide you with a better
          service, and in particular for the following reasons:
        </p>
        <ul className="list-disc pl-6 space-y-1">
          <li>Internal record keeping.</li>
          <li>We may use the information to improve our products and services.</li>
          <li>
            We may periodically send promotional emails about new products, special offers or other
            information which we think you may find interesting using the email address which you
            have provided.
          </li>
          <li>
            From time to time, we may also use your information to contact you for market research
            purposes. We may contact you by email, phone, fax or mail. We may use the information to
            customise the website according to your interests.
          </li>
        </ul>
      </div>
      <p>
        We are committed to ensuring that your information is secure. In order to prevent
        unauthorised access or disclosure we have put in suitable measures.
      </p>
      <div>
        <h3 className="font-bold text-[#1e3a8a] mb-1">How we use cookies</h3>
        <div className="space-y-3">
          <p>
            A cookie is a small file which asks permission to be placed on your computer&apos;s hard
            drive. Once you agree, the file is added and the cookie helps analyses web traffic or
            lets you know when you visit a particular site. Cookies allow web applications to
            respond to you as an individual. The web application can tailor its operations to your
            needs, likes and dislikes by gathering and remembering information about your
            preferences.
          </p>
          <p>
            We use traffic log cookies to identify which pages are being used. This helps us
            analyses data about webpage traffic and improve our website in order to tailor it to
            customer needs. We only use this information for statistical analysis purposes and then
            the data is removed from the system.
          </p>
          <p>
            Overall, cookies help us provide you with a better website, by enabling us to monitor
            which pages you find useful and which you do not. A cookie in no way gives us access to
            your computer or any information about you, other than the data you choose to share with
            us.
          </p>
          <p>
            You can choose to accept or decline cookies. Most web browsers automatically accept
            cookies, but you can usually modify your browser setting to decline cookies if you
            prefer. This may prevent you from taking full advantage of the website.
          </p>
        </div>
      </div>
      <div>
        <h3 className="font-bold text-[#1e3a8a] mb-1">
          You may choose to restrict the collection or use of your personal information in the
          following ways:
        </h3>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            whenever you are asked to fill in a form on the website, look for the box that you can
            click to indicate that you do not want the information to be used by anybody for direct
            marketing purposes
          </li>
          <li>
            if you have previously agreed to us using your personal information for direct marketing
            purposes, you may change your mind at any time by writing to or emailing us at{' '}
            <a href={`mailto:${supportEmail}`} className="text-[#1e3a8a] underline">
              {supportEmail}
            </a>
          </li>
        </ul>
      </div>
      <p>
        We will not sell, distribute or lease your personal information to third parties unless we
        have your permission or are required by law to do so. We may use your personal information to
        send you promotional information about third parties which we think you may find interesting
        if you tell us that you wish this to happen.
      </p>
      <p>
        If you believe that any information we are holding on you is incorrect or incomplete, please
        write to or email us as soon as possible, at the above address. We will promptly correct any
        information found to be incorrect.
      </p>
      <p>
        To request account and data deletion, please see our{' '}
        <Link to="/account-data-deletion" className="text-[#1e3a8a] underline">
          Account &amp; Data deletion
        </Link>{' '}
        instructions page.
      </p>
      <p className="text-sm text-slate-500 italic">
        <strong>Disclaimer:</strong> The above content is created at Chhinderpal Kour&apos;s sole
        discretion. Razorpay shall not be liable for any content provided here and shall not be
        responsible for any claims and liability that may arise due to merchant’s non-adherence to
        it.
      </p>
    </LegalWrapper>
  );
}

export function TermsPage() {
  const { brandName, companyAddress } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <LegalWrapper title="Terms & Conditions" pageTitle={`Terms & Conditions | ${displayBrand}`}>
      <h2 className="text-2xl font-bold text-[#1e3a8a]">Terms &amp; Conditions</h2>
      <p>
        The Website Owner, including subsidiaries and affiliates (“Website” or “Website Owner” or
        “we” or “us” or “our”) provides the information contained on the website or any of the pages
        comprising the website (“website”) to visitors (“visitors”) (cumulatively referred to as
        “you” or “your” hereinafter) subject to the terms and conditions set out in these website
        terms and conditions, the privacy policy and any other relevant terms and conditions,
        policies and notices which may be applicable to a specific section or module of the website.
      </p>
      <p>
        Welcome to our website. If you continue to browse and use this website you are agreeing to
        comply with and be bound by the following terms and conditions of use, which together with
        our privacy policy govern {displayBrand}&apos;s relationship with you in relation to this
        website.
      </p>
      <p>
        The term &apos;{displayBrand}&apos; or &apos;us&apos; or &apos;we&apos; refers to the owner
        of the website whose registered/operational office is {companyAddress}. The term
        &apos;you&apos; refers to the user or viewer of our website.
      </p>
      <h3 className="font-bold text-[#1e3a8a]">
        The use of this website is subject to the following terms of use:
      </h3>
      <ul className="list-disc pl-6 space-y-2">
        <li>The content of the pages of this website is for your general information and use only. It is subject to change without notice.</li>
        <li>Neither we nor any third parties provide any warranty or guarantee as to the accuracy, timeliness, performance, completeness or suitability of the information and materials found or offered on this website for any particular purpose.</li>
        <li>Your use of any information or materials on this website is entirely at your own risk, for which we shall not be liable.</li>
        <li>This website contains material which is owned by or licensed to us. Reproduction is prohibited other than in accordance with the copyright notice.</li>
        <li>All trademarks reproduced in this website which are not the property of, or licensed to, the operator are acknowledged on the website.</li>
        <li>Unauthorized use of this website may give rise to a claim for damages and/or be a criminal offense.</li>
        <li>From time to time this website may also include links to other websites for your convenience.</li>
        <li>You may not create a link to this website from another website or document without {displayBrand}’s prior written consent.</li>
        <li>Your use of this website and any dispute arising out of such use of the website is subject to the laws of India or other regulatory authority.</li>
        <li>We as a merchant shall be under no liability whatsoever in respect of any loss or damage arising directly or indirectly out of the decline of authorization for any Transaction.</li>
      </ul>
    </LegalWrapper>
  );
}

export function ShippingPolicyPage() {
  const { brandName } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <LegalWrapper title="Shipping Policy" pageTitle={`Shipping Policy | ${displayBrand}`}>
      <h2 className="text-2xl font-bold text-[#1e3a8a]">Shipping Policy</h2>
      <p>Shipping is not applicable for business.</p>
    </LegalWrapper>
  );
}

export function RefundPolicyPage() {
  const { brandName, whatsappDirectUrl, phoneDisplay } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <LegalWrapper
      title="Cancellation & Refund Policy"
      pageTitle={`Cancellation & Refund Policy | ${displayBrand}`}
    >
      <h2 className="text-2xl font-bold text-[#1e3a8a]">Cancellation &amp; Refund Policy</h2>
      <div>
        <h3 className="text-lg font-bold text-[#1e3a8a] mb-2">Cancellation Policy</h3>
        <p className="mb-2">
          <strong>Cancellation by User:</strong> This is a postpaid service, users have the option to
          cancel their account at any time. To cancel your account, please contact us at WhatsApp
          number{' '}
          <a href={whatsappDirectUrl} target="_blank" rel="noopener noreferrer" className="text-[#1e3a8a] underline">
            {phoneDisplay}
          </a>
          . Upon cancellation, your account will be closed, and no further charges will be incurred.
        </p>
        <p>
          <strong>Cancellation by {displayBrand}:</strong> We reserve the right to cancel or suspend
          your account or service at our discretion, without prior notice, if we believe you have
          violated our terms of service or engaged in fraudulent activities.
        </p>
      </div>
      <div>
        <h3 className="text-lg font-bold text-[#1e3a8a] mb-2">Refund Policy</h3>
        <p className="mb-2">
          <strong>Eligibility for Refund:</strong> Refunds are issued solely at the discretion of{' '}
          {displayBrand}. Refunds may be provided in cases of billing errors or if the service fails
          to meet our stated guarantees. No refunds will be issued for charges already incurred
          during the billing period.
        </p>
        <p className="mb-2">
          <strong>Refund Process:</strong> To request a refund, please contact us at WhatsApp number{' '}
          <a href={whatsappDirectUrl} target="_blank" rel="noopener noreferrer" className="text-[#1e3a8a] underline">
            {phoneDisplay}
          </a>{' '}
          with your refund request and relevant details. Please allow 5-7 working days for the refund
          to reflect in your account.
        </p>
        <p>
          <strong>Non-Refundable Charges:</strong> Please note that certain charges, such as
          transaction fees and taxes, are non-refundable.
        </p>
      </div>
      <div>
        <h3 className="text-lg font-bold text-[#1e3a8a] mb-2">Disputes and Chargebacks</h3>
        <p className="mb-2">
          <strong>Dispute Resolution:</strong> We encourage users to contact us first to resolve any
          billing issues or disputes before initiating a chargeback with their bank or payment
          provider.
        </p>
        <p>
          <strong>Chargebacks:</strong> Chargebacks initiated without prior communication with{' '}
          {displayBrand} may result in the suspension or termination of your account or service.
        </p>
      </div>
    </LegalWrapper>
  );
}

export function AccountDataDeletionPage() {
  const { brandName, supportEmail, grievanceEmail, whatsappDirectUrl, phoneDisplay } = useBranding();
  const displayBrand = brandName || 'SKYWINN SCAFFOLDING AND SHUTTERING';
  return (
    <LegalWrapper
      title="Account & Data deletion"
      subtitle={`How to request deletion of your ${displayBrand} account and associated data.`}
      pageTitle={`Account & Data deletion | ${displayBrand}`}
    >
      <div>
        <h2 className="text-lg font-bold text-[#1e3a8a] mb-1">How to request deletion</h2>
        <p className="mb-2">
          To delete your account and personal data, please contact us from your registered email
          address and/or registered mobile number.
        </p>
        <p>
          <strong>Email:</strong>{' '}
          <a href={`mailto:${supportEmail}`} className="text-[#1e3a8a] underline">
            {supportEmail}
          </a>
        </p>
        <p className="mb-2">
          <strong>WhatsApp:</strong>{' '}
          <a href={whatsappDirectUrl} target="_blank" rel="noopener noreferrer" className="text-[#1e3a8a] underline">
            {phoneDisplay}
          </a>
        </p>
        <p>
          Once we receive your request, we may ask for a small amount of information to verify you
          own the account. After verification, we complete deletion within 30 days.
        </p>
      </div>
      <div>
        <h2 className="text-lg font-bold text-[#1e3a8a] mb-1">What we delete</h2>
        <p className="mb-2">
          We will delete or de-identify (as applicable) personal data linked to your account used to
          provide the service.
        </p>
        <p>
          On your device/browser, you can also remove locally stored data at any time by logging out
          and clearing your browser storage.
        </p>
      </div>
      <div>
        <h2 className="text-lg font-bold text-[#1e3a8a] mb-1">What we may retain</h2>
        <p>
          We may retain certain records if retention is necessary for compliance with applicable law
          (for example, billing, invoice, and payment records) or for security, fraud prevention,
          and dispute resolution.
        </p>
      </div>
      <div>
        <h2 className="text-lg font-bold text-[#1e3a8a] mb-1">Grievance / privacy contact</h2>
        <p className="mb-1">
          If you have questions or a complaint about how we process your data, you can contact our
          Grievance Officer:
        </p>
        <p>
          <strong>Grievance Officer:</strong>{' '}
          <a href={`mailto:${grievanceEmail}`} className="text-[#1e3a8a] underline">
            {grievanceEmail}
          </a>
        </p>
      </div>
      <p className="text-sm text-slate-500">
        This page applies to services operated by {displayBrand}. For more information, see our{' '}
        <Link to="/privacy-policy" className="text-[#1e3a8a] underline">
          Privacy Policy
        </Link>
        .
      </p>
    </LegalWrapper>
  );
}
