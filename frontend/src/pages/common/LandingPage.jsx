import React from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';

export const LandingPage = () => {
  const { isAuthenticated, user } = useAuth();

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === ROLES.DONOR) return '/donor/dashboard';
    if (user.role === ROLES.NGO) return '/ngo/dashboard';
    if (user.role === ROLES.ADMIN) return '/admin/dashboard';
    return '/';
  };

  return (
    <div className="bg-slate-50 text-slate-800">
      {/* =================================================================== */}
      {/* 1. HERO SECTION                                                     */}
      {/* =================================================================== */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-950 via-emerald-900 to-slate-900 text-white py-20 lg:py-28">
        {/* Subtle grid pattern overlay */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Mission & CTAs */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-800/80 border border-emerald-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider shadow-sm">
                <span>🌱</span> Surplus Food Redistribution Platform
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.1]">
                Rescue Surplus Food. <br />
                <span className="text-amber-400">Feed Communities.</span>
              </h1>

              <p className="text-base sm:text-lg text-emerald-100/90 max-w-2xl leading-relaxed mx-auto lg:mx-0">
                FoodBridge connects commercial food donors—restaurants, caterers, hotels, and supermarkets—directly with verified NGOs, orphanages, and community shelters. Built with transparent portion allocation, hygiene tracking, and cryptographically verified OTP collections.
              </p>

              {/* CTAs */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-3">
                {isAuthenticated ? (
                  <Link
                    to={getDashboardPath()}
                    className="w-full sm:w-auto px-8 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-center shadow-lg hover:shadow-amber-500/25 transition-all text-base"
                  >
                    Go to Your Dashboard →
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register/donor"
                      className="w-full sm:w-auto px-8 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-center shadow-lg hover:shadow-amber-500/25 transition-all text-sm sm:text-base"
                    >
                      Donate Surplus Food
                    </Link>
                    <Link
                      to="/register/ngo"
                      className="w-full sm:w-auto px-8 py-3.5 bg-emerald-800/90 hover:bg-emerald-700 text-white font-bold rounded-xl text-center border border-emerald-400/40 hover:border-emerald-300 transition-all text-sm sm:text-base shadow-sm"
                    >
                      Find Available Food (NGO)
                    </Link>
                    <Link
                      to="/login"
                      className="w-full sm:w-auto px-6 py-3.5 text-emerald-200 hover:text-white font-semibold text-center text-sm transition-colors"
                    >
                      Sign In →
                    </Link>
                  </>
                )}
              </div>

              {/* Trust Badges Bar */}
              <div className="pt-6 border-t border-emerald-800/60 flex flex-wrap items-center justify-center lg:justify-start gap-6 text-xs text-emerald-200/90 font-medium">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs border border-emerald-400/30">
                    ✓
                  </span>
                  <span>Verified Non-Profits Only</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs border border-emerald-400/30">
                    ✓
                  </span>
                  <span>Two-Factor OTP Handover</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs border border-emerald-400/30">
                    ✓
                  </span>
                  <span>Zero Commercial Resale</span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Pipeline Graphic */}
            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6 sm:p-8 shadow-2xl text-white space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <span className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-2xl font-black shadow-md">
                      🍲
                    </span>
                    <div>
                      <h3 className="font-bold text-base sm:text-lg leading-tight">Live Redistribution</h3>
                      <p className="text-xs text-emerald-200">End-to-End Custody Pipeline</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30">
                    Active System
                  </span>
                </div>

                {/* Pipeline Steps Cards */}
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 border border-emerald-400/30">
                      1
                    </span>
                    <div>
                      <p className="font-bold text-white text-sm">Donor Publishes Surplus</p>
                      <p className="text-slate-300 mt-0.5">
                        Quantity, category, prep time, expiry cutoff & storage guidelines.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-300 font-bold flex items-center justify-center shrink-0 border border-blue-400/30">
                      2
                    </span>
                    <div>
                      <p className="font-bold text-white text-sm">Verified NGO Claims Portions</p>
                      <p className="text-slate-300 mt-0.5">
                        Matches local shelter capacity and requests exact needed portions.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-300 font-bold flex items-center justify-center shrink-0 border border-amber-400/30">
                      3
                    </span>
                    <div>
                      <p className="font-bold text-white text-sm">Donor Approves Request</p>
                      <p className="text-slate-300 mt-0.5">
                        Portions reserved atomically; collection schedule agreed.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-start gap-3">
                    <span className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 font-bold flex items-center justify-center shrink-0 border border-purple-400/30">
                      4
                    </span>
                    <div>
                      <p className="font-bold text-white text-sm">OTP-Verified Handover</p>
                      <p className="text-slate-300 mt-0.5">
                        Donor validates secret 6-digit OTP presented by NGO at physical pickup.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-emerald-200">
                  <span>Cryptographic custody validation</span>
                  <span className="font-bold text-white">Zero Fraud Policy</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. HOW IT WORKS SECTION                                             */}
      {/* =================================================================== */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Four Clear Steps
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-3">
              How FoodBridge Closes the Loop
            </h2>
            <p className="text-slate-600 mt-3 text-sm sm:text-base leading-relaxed">
              A reliable, transparent operational workflow engineered to eliminate food waste while maintaining strict safety, hygiene, and audit compliance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200/80 hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl font-black mb-4">
                  1
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                  Donors Publish Listings
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Food businesses list surplus portions specifying category, preparation timestamp, expiry cutoff, pickup window, and handling instructions.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 text-xs font-bold text-emerald-700">
                Portion & Expiry Controls
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200/80 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center text-xl font-black mb-4">
                  2
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                  NGOs Discover Donations
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Verified non-profits browse available donations in real-time, filtering by food type, city, and quantity, then submit precise claim requests.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 text-xs font-bold text-blue-700">
                Verified Community Match
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200/80 hover:border-amber-300 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center text-xl font-black mb-4">
                  3
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                  Donors Approve Claims
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Donors review incoming claims, verify NGO profiles, and confirm requests. Portions are automatically reserved, preventing double-claims.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 text-xs font-bold text-amber-700">
                Atomic Quantity Lock
              </div>
            </div>

            {/* Step 4 */}
            <div className="bg-slate-50/80 rounded-3xl p-6 border border-slate-200/80 hover:border-purple-300 hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center text-xl font-black mb-4">
                  4
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">
                  OTP Pickup Handover
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  During collection, the authorized NGO provides the secret 6-digit OTP. The donor validates it online, certifying verified completion.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200 text-xs font-bold text-purple-700">
                Verified Chain of Custody
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 3. PLATFORM CAPABILITIES SECTION                                    */}
      {/* =================================================================== */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              Engineered Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-3">
              Platform Features Built for Trust
            </h2>
            <p className="text-slate-600 mt-3 text-sm sm:text-base leading-relaxed">
              Every workflow on FoodBridge is designed for operational safety, regulatory transparency, and effortless coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-2xl border border-emerald-200">
                🍲
              </div>
              <h3 className="text-lg font-bold text-slate-900">Food Listing Management</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Publish surplus food batches in seconds with portion counts, standard food categories, expiry cutoffs, dietary notes, and storage instructions.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center text-2xl border border-blue-200">
                🔍
              </div>
              <h3 className="text-lg font-bold text-slate-900">NGO Surplus Food Discovery</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Browse available donations in a responsive live catalog. Search by title, filter by category or city, and inspect complete donor establishment profiles.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center text-2xl border border-amber-200">
                📋
              </div>
              <h3 className="text-lg font-bold text-slate-900">Donation Request Console</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Streamlined claim workflows allow NGOs to claim exact needed quantities. Donors review, approve, or reject requests with complete portion protection.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center text-2xl border border-purple-200">
                🔐
              </div>
              <h3 className="text-lg font-bold text-slate-900">Pickup Scheduling & OTP</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Coordinate pickup dates, address locations, and physical handovers. 6-digit OTP verification ensures collections happen securely without disputes.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-2xl border border-emerald-200">
                🔔
              </div>
              <h3 className="text-lg font-bold text-slate-900">Live Notifications Center</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Role-tailored notification centers keep both donors and NGOs informed instantly when claims arrive, pickups are agreed, or handovers complete.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center text-2xl border border-rose-200">
                🛡️
              </div>
              <h3 className="text-lg font-bold text-slate-900">Admin Governance & Safety</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Vetting of FSSAI licenses and NGO Darpan certificates, food listing moderation for safety violations, and platform-wide performance analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 4. MISSION & CORE IMPACT PILLARS (NO FAKE NUMBERS!)                 */}
      {/* =================================================================== */}
      <section className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              Purpose-Driven
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-3">
              Our Mission: Waste Diversion & Food Security
            </h2>
            <p className="text-slate-600 mt-3 text-sm sm:text-base leading-relaxed">
              Every day, surplus food from commercial operations is needlessly disposed of while non-profit kitchens struggle to source nutritious meals. FoodBridge provides the technological bridge.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-2xl font-black">
                🌍
              </div>
              <h3 className="text-lg font-bold text-slate-900">Environmental Protection</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                When edible food decomposes in landfills, it generates methane, a greenhouse gas significantly more potent than carbon dioxide. Rescuing surplus food directly combats environmental degradation.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center text-2xl font-black">
                🤝
              </div>
              <h3 className="text-lg font-bold text-slate-900">Community Nourishment</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Prepared banquet meals, fresh produce, and packaged pantry items are redirected to verified non-profits that feed orphanages, elderly homes, day shelters, and disaster-relief operations.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center text-2xl font-black">
                ⚖️
              </div>
              <h3 className="text-lg font-bold text-slate-900">Strict Safety & Hygiene</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Transparent food safety protocols, clear pickup cutoffs, storage and temperature instructions, and verified donor credentials protect the dignity and health of every beneficiary.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. CALL TO ACTION SECTION                                           */}
      {/* =================================================================== */}
      <section className="py-20 bg-gradient-to-r from-emerald-900 via-emerald-800 to-emerald-950 text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-300 bg-emerald-800/80 px-3 py-1 rounded-full border border-emerald-600/40">
            Get Involved Today
          </span>

          <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Ready to Make a Measurable Difference?
          </h2>

          <p className="text-emerald-100 max-w-xl mx-auto text-sm sm:text-base leading-relaxed">
            Whether you are a food business looking to prevent waste or an NGO seeking fresh meals for your beneficiaries, FoodBridge is built for you.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
            <Link
              to="/register/donor"
              className="px-8 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl transition-all text-sm sm:text-base shadow-lg hover:shadow-amber-500/25"
            >
              Register as Food Donor
            </Link>
            <Link
              to="/register/ngo"
              className="px-8 py-3.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold rounded-xl border border-emerald-400/40 hover:border-emerald-300 transition-all text-sm sm:text-base shadow-sm"
            >
              Register as NGO Partner
            </Link>
          </div>

          <p className="text-xs text-emerald-300 pt-2">
            Already have an approved account?{' '}
            <Link to="/login" className="font-bold text-white underline hover:text-amber-300">
              Sign In to Your Portal
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
