import React from 'react';

export default function PageHeader({
  title,
  subtitle,
  tone = 'primary',
  minHeight = 'min-h-[34vh]',
  children,
}) {
  const isPrimary = tone === 'primary';

  return (
    <section
      className={`relative overflow-hidden ${minHeight} flex items-center py-12 md:py-16 ${
        isPrimary
          ? 'industrial-hero text-white'
          : 'bg-gradient-to-br from-[#f8fafc] to-white text-[#0f172a] border-b border-slate-200'
      }`}
    >
      <div
        className={`absolute inset-0 pointer-events-none ${
          isPrimary ? 'blueprint-grid opacity-70' : 'light-dot-pattern opacity-60'
        }`}
      />
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center w-full animate-fade-up">
        <h1
          className={`text-3xl md:text-[2.75rem] font-extrabold leading-tight tracking-tight ${
            subtitle ? 'mb-4' : ''
          } ${isPrimary ? 'text-white' : 'text-[#0f172a]'}`}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className={`text-base md:text-lg max-w-3xl mx-auto leading-relaxed ${
              isPrimary ? 'text-slate-200 font-normal' : 'text-slate-600 font-normal'
            }`}
          >
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}
