import { useState } from 'react';
import { gymConfig } from '../config/gymConfig';

/**
 * Quiet, uncluttered footer mirroring core site links and exact gym contact details.
 * Adds bottom padding on mobile so the compact fixed action bar never covers text.
 */
export function Footer() {
  const [logoError, setLogoError] = useState(false);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#27272E] bg-[#0A0A0B] pb-20 pt-12 md:pb-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="flex items-start gap-4">
            {!logoError && gymConfig.identity.logoUrl && (
              <img
                src={gymConfig.identity.logoUrl}
                alt={gymConfig.identity.logoAlt}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-14 w-14 shrink-0 rounded-full bg-black object-cover ring-1 ring-[#27272E]"
              />
            )}
            <div>
              <a
                href="#top"
                className="font-display text-2xl font-bold tracking-wide text-[#FAFAFA]"
              >
                {gymConfig.identity.name}
              </a>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#A1A1AA]">
                {gymConfig.identity.fullAddress}
              </p>
              <p className="tabular-nums mt-1.5 text-xs text-[#A1A1AA]">
                Phone / WhatsApp:{' '}
                <a
                  href={gymConfig.contact.phoneHref}
                  className="font-medium text-[#FAFAFA] hover:text-[#E11D48]"
                >
                  +91 {gymConfig.contact.phoneDisplay}
                </a>
              </p>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#A1A1AA]"
          >
            {gymConfig.navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap transition-colors hover:text-[#FAFAFA]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-2 border-t border-[#1E1E24] pt-6 text-xs text-[#71717A] sm:flex-row sm:items-center">
          <p>
            © {year} {gymConfig.identity.name}. All rights reserved.
          </p>
          <p className="tabular-nums">
            Hours: {gymConfig.timings[0].shortHours} &amp;{' '}
            {gymConfig.timings[1].shortHours}
          </p>
        </div>
      </div>
    </footer>
  );
}
