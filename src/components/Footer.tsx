import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';

interface FooterProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigateSection, onOpenAdmin }) => {
  return (
    <footer
      id="contact"
      className="border-t border-[#D8B98A]/25 bg-[#292421] text-[#FFF9F1]"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5">
            <h2 className="font-serif-luxury text-3xl font-semibold tracking-tight text-[#D8B98A]">
              AY Sarees
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#E8DCD1]/80">
              An international luxury house devoted to quiet architectural form,
              heirloom Florentine leathercraft, Swiss horology, and bespoke silk and
              fragrance editions.
            </p>
            <div className="mt-6 flex items-center gap-5 text-xs font-medium text-[#D8B98A]">
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('contact');
                }}
                className="transition-opacity hover:opacity-75"
              >
                Instagram
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('contact');
                }}
                className="transition-opacity hover:opacity-75"
              >
                Pinterest
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection('contact');
                }}
                className="transition-opacity hover:opacity-75"
              >
                Editorial Journal
              </a>
            </div>
          </div>

          {/* Navigation column */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold tracking-[0.12em] text-[#D8B98A]">
              House Directory
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E8DCD1]/85">
              {[
                { label: 'Home', target: 'home' },
                { label: 'Shop Collection', target: 'shop' },
                { label: 'Categories', target: 'categories' },
                { label: 'About the Atelier', target: 'about' },
              ].map((link) => (
                <li key={link.target}>
                  <button
                    type="button"
                    onClick={() => onNavigateSection(link.target)}
                    className="cursor-pointer transition-colors hover:text-[#D8B98A]"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="cursor-pointer transition-colors hover:text-[#D8B98A]"
                >
                  Owner Administration
                </button>
              </li>
            </ul>
          </div>

          {/* Concierge & Contact column */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold tracking-[0.12em] text-[#D8B98A]">
              Private Client Concierge
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#E8DCD1]/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D8B98A]" />
                <span>Hingoni</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#D8B98A]" />
                <a href="tel:9834966658" className="tabular-nums transition-colors hover:text-[#D8B98A]">
                  9834966658
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#D8B98A]" />
                <a
                  href="mailto:chandane7150@gmail.com"
                  className="transition-colors hover:text-[#D8B98A]"
                >
                  chandane7150@gmail.com
                </a>
              </li>
            </ul>
            <p className="mt-4 text-xs text-[#E8DCD1]/60">
              Monday – Saturday · 10:00 AM to 7:00 PM
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#E8DCD1]/15 pt-6 text-xs text-[#E8DCD1]/60 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AY Sarees. All rights reserved.</p>
          <p>Hingoni · Insured Delivery Across All Locations</p>
        </div>
      </div>
    </footer>
  );
};
