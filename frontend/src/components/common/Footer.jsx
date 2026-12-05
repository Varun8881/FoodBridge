import React from 'react';
import { Link } from 'react-router-dom';

export const Footer = () => {
  return (
    <footer className="bg-white border-t border-slate-200 text-slate-600 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand & Purpose Column */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center text-lg shadow-xs">
                🍲
              </span>
              <div>
                <span className="text-lg font-black text-emerald-900 tracking-tight block leading-none">
                  FoodBridge
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 block leading-tight mt-0.5">
                  Surplus Food Rescue Network
                </span>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 max-w-sm leading-relaxed">
              Empowering food businesses to divert edible surplus from landfills and deliver wholesome meals directly to verified non-profits, shelters, and community kitchens.
            </p>
            <div className="pt-2 flex flex-wrap gap-2 text-[11px] font-bold text-emerald-800">
              <span className="bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                Zero Waste
              </span>
              <span className="bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                Zero Hunger
              </span>
              <span className="bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                Verified Trust
              </span>
            </div>
          </div>

          {/* Platform Navigation Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Platform Links
            </h4>
            <ul className="space-y-2 text-xs text-slate-500 font-medium">
              <li>
                <Link to="/" className="hover:text-emerald-700 transition-colors">
                  Home Overview
                </Link>
              </li>
              <li>
                <Link to="/register/donor" className="hover:text-emerald-700 transition-colors">
                  Donate Food (Donor Registration)
                </Link>
              </li>
              <li>
                <Link to="/register/ngo" className="hover:text-emerald-700 transition-colors">
                  Claim Food (NGO Registration)
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-emerald-700 transition-colors">
                  Portal Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Safety & Protocol Column */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Trust & Safety
            </h4>
            <ul className="space-y-2 text-xs text-slate-500">
              <li className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Administrator-Verified NGOs</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Two-Factor OTP Handover</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Strict Expiry & Storage Guidance</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Tamper-Proof Audit Logging</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 text-center sm:text-left">
          <p>
            © {new Date().getFullYear()} FoodBridge Platform. All rights reserved. Built for community surplus rescue.
          </p>
          <p className="text-[11px]">
            Strictly non-commercial • Zero food resale permitted
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
