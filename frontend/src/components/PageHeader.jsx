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
          ? 'bg-[#1e3a8a] text-white'
          : 'bg-gradient-to-br from-[#f8fafc] to-white text-[#1e3a8a] border-b border-black/5'
      }`}
    >
      <div
        className={`absolute inset-0 pointer-events-none opacity-40 ${
          isPrimary ? 'hero-dot-pattern' : 'light-dot-pattern'
        }`}
      />
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center w-full">
        <h1
          className={`text-3xl md:text-[2.75rem] font-extrabold leading-tight ${
            subtitle ? 'mb-4' : ''
          } ${isPrimary ? 'text-white' : 'text-[#1e3a8a]'}`}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            className={`text-base md:text-lg max-w-3xl mx-auto leading-relaxed font-light ${
              isPrimary ? 'text-white/90' : 'text-[#475569] font-normal'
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
