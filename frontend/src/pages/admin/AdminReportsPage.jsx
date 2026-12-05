import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import adminService, {
  ADMIN_FOOD_CATEGORIES,
} from '../../services/adminService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';

// Category icon helper
const getCategoryIcon = (categoryKey) => {
  const match = ADMIN_FOOD_CATEGORIES.find((c) => c.value === categoryKey);
  return match?.icon || '🍱';
};

const getCategoryLabel = (categoryKey) => {
  const match = ADMIN_FOOD_CATEGORIES.find((c) => c.value === categoryKey);
  return match?.label || categoryKey?.replace(/_/g, ' ') || 'Other';
};

// =========================================================================
// LIGHTWEIGHT SVG CHART COMPONENTS (Zero External Dependencies)
// =========================================================================

/**
 * Responsive Monthly Trend Chart (Bar + Polyline)
 */
const MonthlyTrendChart = ({ data, activeMetric, metricLabel, metricColor = '#059669' }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  if (!data || data.length === 0) {
    return <p className="text-xs text-slate-400 py-12 text-center">No trend data available for this year.</p>;
  }

  const values = data.map((d) => Number(d[activeMetric]) || 0);
  const maxValue = Math.max(...values, 10);
  const chartHeight = 180;
  const chartWidth = 600;
  const paddingX = 35;
  const paddingY = 25;
  const innerWidth = chartWidth - paddingX * 2;
  const innerHeight = chartHeight - paddingY * 2;
  const stepX = innerWidth / (data.length - 1);

  // Generate coordinates for line
  const points = data.map((d, i) => {
    const val = Number(d[activeMetric]) || 0;
    const x = paddingX + i * stepX;
    const y = chartHeight - paddingY - (val / maxValue) * innerHeight;
    return { x, y, val, month: d.month_name?.slice(0, 3) || `M${d.month}` };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  // SVG Area path for background gradient fill
  const areaPoints = `${paddingX},${chartHeight - paddingY} ${polylinePoints} ${
    paddingX + (data.length - 1) * stepX
  },${chartHeight - paddingY}`;

  return (
    <div className="w-full space-y-2">
      <div className="relative">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-48 sm:h-56 overflow-visible select-none"
        >
          <defs>
            <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={metricColor} stopOpacity="0.3" />
              <stop offset="100%" stopColor={metricColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const y = chartHeight - paddingY - pct * innerHeight;
            const labelVal = Math.round(pct * maxValue);
            return (
              <g key={pct}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={chartWidth - paddingX}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
                <text
                  x={paddingX - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="#94a3b8"
                  className="font-mono font-medium"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {/* Gradient area under line */}
          <polygon points={areaPoints} fill="url(#trendGradient)" />

          {/* Trend line */}
          <polyline
            fill="none"
            stroke={metricColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />

          {/* Data points & hover triggers */}
          {points.map((p, i) => (
            <g key={i}>
              <circle
                cx={p.x}
                cy={p.y}
                r={hoveredIndex === i ? '5' : '3.5'}
                fill="#ffffff"
                stroke={metricColor}
                strokeWidth={hoveredIndex === i ? '3' : '2'}
                className="transition-all cursor-pointer"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              />

              {/* Month label on X-axis */}
              <text
                x={p.x}
                y={chartHeight - 6}
                textAnchor="middle"
                fontSize="10"
                fill={hoveredIndex === i ? '#0f172a' : '#64748b'}
                fontWeight={hoveredIndex === i ? '700' : '500'}
              >
                {p.month}
              </text>
            </g>
          ))}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredIndex !== null && (
          <div
            className="absolute -top-3 transform -translate-x-1/2 bg-slate-900 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shadow-lg pointer-events-none transition-all"
            style={{
              left: `${(points[hoveredIndex].x / chartWidth) * 100}%`,
            }}
          >
            <span>{data[hoveredIndex].month_name}: </span>
            <span className="text-emerald-400 font-extrabold">{points[hoveredIndex].val}</span>{' '}
            <span className="text-slate-300 font-normal">{metricLabel}</span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Donut Ring Chart for status distributions
 */
const DonutStatusChart = ({ segments, centerLabel, centerSub }) => {
  const total = segments.reduce((acc, s) => acc + (Number(s.value) || 0), 0);
  const size = 160;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
          {/* Base background ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />

          {total > 0 &&
            segments.map((seg, i) => {
              const val = Number(seg.value) || 0;
              const percent = val / total;
              const strokeDasharray = `${percent * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedPercent * circumference;
              accumulatedPercent += percent;

              return (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              );
            })}
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-black text-slate-900 leading-tight">
            {centerLabel !== undefined ? centerLabel : total}
          </span>
          {centerSub && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {centerSub}
            </span>
          )}
        </div>
      </div>

      {/* Legend list */}
      <div className="space-y-1.5 flex-1 min-w-[140px] text-xs">
        {segments.map((seg, i) => {
          const val = Number(seg.value) || 0;
          const pct = total > 0 ? Math.round((val / total) * 100) : 0;
          return (
            <div key={i} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                <span className="text-slate-600 truncate">{seg.label}</span>
              </div>
              <div className="font-mono font-bold text-slate-900 shrink-0">
                {val} <span className="text-[10px] font-normal text-slate-400 font-sans">({pct}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Radial Performance Gauge
 */
const RadialPerformanceGauge = ({ percentage = 0, label = 'Turnaround Efficiency' }) => {
  const size = 140;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  let gaugeColor = '#059669'; // Emerald
  if (percentage < 50) gaugeColor = '#e11d48'; // Rose
  else if (percentage < 75) gaugeColor = '#d97706'; // Amber

  return (
    <div className="flex flex-col items-center justify-center text-center">
      <div className="relative">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={gaugeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-black text-slate-900 leading-none">
            {percentage.toFixed(1)}%
          </span>
          <span className="text-[10px] font-bold text-slate-400 mt-1 uppercase">Completion</span>
        </div>
      </div>
      <p className="text-xs font-semibold text-slate-600 mt-2">{label}</p>
    </div>
  );
};

// =========================================================================
// MAIN PAGE COMPONENT: AdminReportsPage
// =========================================================================

export const AdminReportsPage = () => {
  const { user } = useAuth();

  // Active section anchor state for easy navigation
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'trends' | 'categories' | 'organizations' | 'pickups'

  // =======================================================================
  // 1. Donation Overview State (GET /api/admin/reports/donations)
  // =======================================================================
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');
  const [activeStartDate, setActiveStartDate] = useState('');
  const [activeEndDate, setActiveEndDate] = useState('');
  const [donationsReport, setDonationsReport] = useState(null);
  const [donationsLoading, setDonationsLoading] = useState(true);
  const [donationsError, setDonationsError] = useState(null);

  const fetchDonationsReport = useCallback(async () => {
    setDonationsLoading(true);
    setDonationsError(null);
    try {
      const params = {};
      if (activeStartDate) params.start_date = activeStartDate;
      if (activeEndDate) params.end_date = activeEndDate;

      const res = await adminService.getDonationReport(params);
      setDonationsReport(res.metrics || null);
    } catch (err) {
      setDonationsError(
        err.response?.data?.message || 'Failed to load donation overview report.'
      );
    } finally {
      setDonationsLoading(false);
    }
  }, [activeStartDate, activeEndDate]);

  const handleApplyDateFilter = (e) => {
    e.preventDefault();
    if (startDateInput && endDateInput && startDateInput > endDateInput) {
      setDonationsError('Start date cannot be later than end date.');
      return;
    }
    setActiveStartDate(startDateInput);
    setActiveEndDate(endDateInput);
  };

  const handleResetDateFilter = () => {
    setStartDateInput('');
    setEndDateInput('');
    setActiveStartDate('');
    setActiveEndDate('');
  };

  // =======================================================================
  // 2. Monthly Trends State (GET /api/admin/reports/monthly-trends)
  // =======================================================================
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [monthlyTrends, setMonthlyTrends] = useState([]);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [trendsError, setTrendsError] = useState(null);
  const [activeTrendMetric, setActiveTrendMetric] = useState('quantity_donated');

  const fetchMonthlyTrends = useCallback(async () => {
    setTrendsLoading(true);
    setTrendsError(null);
    try {
      const res = await adminService.getMonthlyTrends(selectedYear);
      setMonthlyTrends(res.monthly_trends || []);
    } catch (err) {
      setTrendsError(
        err.response?.data?.message || 'Failed to load monthly trend analytics.'
      );
    } finally {
      setTrendsLoading(false);
    }
  }, [selectedYear]);

  // =======================================================================
  // 3. Organization Activity State (GET /api/admin/reports/organization-activity)
  // =======================================================================
  const [orgLimit, setOrgLimit] = useState(10);
  const [orgActivity, setOrgActivity] = useState(null);
  const [orgLoading, setOrgLoading] = useState(true);
  const [orgError, setOrgError] = useState(null);

  const fetchOrgActivity = useCallback(async () => {
    setOrgLoading(true);
    setOrgError(null);
    try {
      const res = await adminService.getOrganizationActivity(orgLimit);
      setOrgActivity(res);
    } catch (err) {
      setOrgError(
        err.response?.data?.message || 'Failed to load organization activity reports.'
      );
    } finally {
      setOrgLoading(false);
    }
  }, [orgLimit]);

  // =======================================================================
  // 4. Food Category State (GET /api/admin/reports/food-categories)
  // =======================================================================
  const [foodCategories, setFoodCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(null);

  const fetchFoodCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const res = await adminService.getFoodCategoryReport();
      setFoodCategories(res.categories || []);
    } catch (err) {
      setCategoriesError(
        err.response?.data?.message || 'Failed to load food category distributions.'
      );
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  // =======================================================================
  // 5. Pickup Performance State (GET /api/admin/reports/pickup-performance)
  // =======================================================================
  const [pickupPerformance, setPickupPerformance] = useState(null);
  const [pickupsLoading, setPickupsLoading] = useState(true);
  const [pickupsError, setPickupsError] = useState(null);

  const fetchPickupPerformance = useCallback(async () => {
    setPickupsLoading(true);
    setPickupsError(null);
    try {
      const res = await adminService.getPickupPerformanceReport();
      setPickupPerformance(res.pickup_performance || null);
    } catch (err) {
      setPickupsError(
        err.response?.data?.message || 'Failed to load pickup performance statistics.'
      );
    } finally {
      setPickupsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchDonationsReport();
  }, [fetchDonationsReport]);

  useEffect(() => {
    fetchMonthlyTrends();
  }, [fetchMonthlyTrends]);

  useEffect(() => {
    fetchOrgActivity();
  }, [fetchOrgActivity]);

  useEffect(() => {
    fetchFoodCategories();
  }, [fetchFoodCategories]);

  useEffect(() => {
    fetchPickupPerformance();
  }, [fetchPickupPerformance]);

  const handleRefreshAll = () => {
    fetchDonationsReport();
    fetchMonthlyTrends();
    fetchOrgActivity();
    fetchFoodCategories();
    fetchPickupPerformance();
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              Platform Analytics
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Phase 8C Administrative Intelligence API
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2.5">
            Reports & Platform Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Database-aggregated insights into donation throughput, 12-month trends, organization rankings, food category distributions, and physical pickup turnaround performance.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            to="/admin/dashboard"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            ← Admin Dashboard
          </Link>

          <button
            onClick={handleRefreshAll}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 text-white text-xs sm:text-sm font-bold hover:bg-purple-800 transition-colors shadow-xs"
            title="Refresh all reports"
          >
            <span>Refresh All</span>
          </button>
        </div>
      </div>

      {/* Navigation Anchor Tabs */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-1 text-xs font-bold sticky top-20 z-30">
        {[
          { id: 'overview', label: '📊 Donation Overview' },
          { id: 'trends', label: '📈 Monthly Trends' },
          { id: 'categories', label: '🍲 Food Categories' },
          { id: 'organizations', label: '🏢 Organization Activity' },
          { id: 'pickups', label: '🚚 Pickup Performance' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              document.getElementById(tab.id)?.scrollIntoView({ behavior: 'smooth' });
            }}
            className={`px-4 py-2 rounded-xl transition-all ${
              activeTab === tab.id
                ? 'bg-purple-700 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* =================================================================== */}
      {/* 1. DONATION OVERVIEW SECTION                                        */}
      {/* =================================================================== */}
      <section id="overview" className="space-y-4">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>📊</span>
                <span>Platform Donation Overview</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total surplus listings, available vs claimed quantities, and request status distributions
              </p>
            </div>

            {/* Date Range Filter Form */}
            <form onSubmit={handleApplyDateFilter} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Filter Dates:</span>
              <input
                type="date"
                value={startDateInput}
                onChange={(e) => setStartDateInput(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500"
                title="Start Date"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={endDateInput}
                onChange={(e) => setEndDateInput(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500"
                title="End Date"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-900 text-white font-bold rounded-lg hover:bg-slate-800 transition-colors shadow-2xs"
              >
                Apply
              </button>
              {(activeStartDate || activeEndDate) && (
                <button
                  type="button"
                  onClick={handleResetDateFilter}
                  className="px-2.5 py-1.5 text-slate-500 hover:text-slate-800 font-semibold rounded-lg hover:bg-slate-100 transition-colors"
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          {/* Important Accounting Distinction Note */}
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5 leading-relaxed">
            <span className="text-base shrink-0">ℹ️</span>
            <div>
              <strong className="font-bold">Quantity Accounting Note:</strong> Claimed quantity represents surplus portions approved/claimed by NGOs, which is distinct from completed physical pickups verified through OTP handovers.
            </div>
          </div>

          {donationsLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2">
              <LoadingSpinner size="md" color="emerald" />
              <p className="text-xs text-slate-500">Aggregating donation metrics...</p>
            </div>
          ) : donationsError ? (
            <ErrorMessage message={donationsError} retry={fetchDonationsReport} />
          ) : donationsReport ? (
            <div className="space-y-6">
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {/* Total Listings */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Listings</span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {donationsReport.total_food_listings ?? 0}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Total Created</span>
                </div>

                {/* Total Quantity Listed */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Total Listed</span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {donationsReport.total_listed_quantity?.toLocaleString() ?? 0}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Units / kg</span>
                </div>

                {/* Total Claimed Quantity */}
                <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">Claimed Qty</span>
                  <p className="text-2xl font-black text-emerald-800 mt-1">
                    {donationsReport.total_claimed_quantity?.toLocaleString() ?? 0}
                  </p>
                  <span className="text-[10px] text-emerald-600 mt-0.5 block">Portions Allocated</span>
                </div>

                {/* Total Available Quantity */}
                <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 block">Available Qty</span>
                  <p className="text-2xl font-black text-blue-800 mt-1">
                    {donationsReport.total_available_quantity?.toLocaleString() ?? 0}
                  </p>
                  <span className="text-[10px] text-blue-600 mt-0.5 block">Remaining Open</span>
                </div>

                {/* Total Donation Requests */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Requests</span>
                  <p className="text-2xl font-black text-slate-900 mt-1">
                    {donationsReport.total_donation_requests ?? 0}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">NGO Claims</span>
                </div>

                {/* Completed Pickups */}
                <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-200">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800 block">Completed</span>
                  <p className="text-2xl font-black text-purple-800 mt-1">
                    {donationsReport.completed_pickups ?? 0}
                  </p>
                  <span className="text-[10px] text-purple-600 mt-0.5 block">Verified Pickups</span>
                </div>
              </div>

              {/* Request Status Breakdown Donut & Visuals */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3">
                  <h3 className="text-sm font-bold text-slate-800">
                    Donation Requests Status Distribution
                  </h3>
                  <DonutStatusChart
                    centerLabel={donationsReport.total_donation_requests ?? 0}
                    centerSub="Total Claims"
                    segments={[
                      {
                        label: 'Completed',
                        value: donationsReport.donation_requests_by_status?.completed || 0,
                        color: '#059669', // Emerald
                      },
                      {
                        label: 'Approved',
                        value: donationsReport.donation_requests_by_status?.approved || 0,
                        color: '#2563eb', // Blue
                      },
                      {
                        label: 'Pending',
                        value: donationsReport.donation_requests_by_status?.pending || 0,
                        color: '#d97706', // Amber
                      },
                      {
                        label: 'Cancelled',
                        value: donationsReport.donation_requests_by_status?.cancelled || 0,
                        color: '#64748b', // Slate
                      },
                      {
                        label: 'Rejected',
                        value: donationsReport.donation_requests_by_status?.rejected || 0,
                        color: '#e11d48', // Rose
                      },
                    ]}
                  />
                </div>

                {/* Progress Ratios */}
                <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-4">
                  <h3 className="text-sm font-bold text-slate-800">
                    Claim & Rescue Allocation Rate
                  </h3>
                  {(() => {
                    const totalListed = donationsReport.total_listed_quantity || 1;
                    const claimed = donationsReport.total_claimed_quantity || 0;
                    const available = donationsReport.total_available_quantity || 0;
                    const claimRate = Math.min(100, Math.round((claimed / totalListed) * 100));
                    const availRate = Math.min(100, Math.round((available / totalListed) * 100));

                    return (
                      <div className="space-y-4 text-xs pt-1">
                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Claimed vs Listed Volume</span>
                            <span className="text-emerald-700">{claimRate}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                            <div
                              className="bg-emerald-600 h-3 rounded-full transition-all duration-700"
                              style={{ width: `${claimRate}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {claimed} of {totalListed} total quantity successfully assigned to NGOs.
                          </p>
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Available Remaining Volume</span>
                            <span className="text-blue-700">{availRate}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                            <div
                              className="bg-blue-600 h-3 rounded-full transition-all duration-700"
                              style={{ width: `${availRate}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {available} portions remaining open for food recovery.
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. MONTHLY TRENDS SECTION                                           */}
      {/* =================================================================== */}
      <section id="trends" className="space-y-4">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>📈</span>
                <span>Monthly Donation Trends</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Chronological 12-month activity progression across the calendar year
              </p>
            </div>

            {/* Year Selector */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Select Year:</span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                  <option key={y} value={y}>
                    {y} Calendar Year
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Metric Selector Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: 'quantity_donated', label: 'Quantity Donated (Units/kg)', color: '#059669' },
              { id: 'food_listings_created', label: 'Food Listings Posted', color: '#2563eb' },
              { id: 'donation_requests', label: 'Donation Claims Submitted', color: '#d97706' },
              { id: 'completed_pickups', label: 'Completed Handover Pickups', color: '#7c3aed' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveTrendMetric(m.id)}
                className={`px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                  activeTrendMetric === m.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {trendsLoading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <LoadingSpinner size="md" color="emerald" />
              <p className="text-xs text-slate-500">Plotting 12-month chronological trends...</p>
            </div>
          ) : trendsError ? (
            <ErrorMessage message={trendsError} retry={fetchMonthlyTrends} />
          ) : (
            <div className="space-y-4">
              <MonthlyTrendChart
                data={monthlyTrends}
                activeMetric={activeTrendMetric}
                metricLabel={
                  activeTrendMetric === 'quantity_donated'
                    ? 'Quantity Donated'
                    : activeTrendMetric === 'food_listings_created'
                    ? 'Listings Created'
                    : activeTrendMetric === 'donation_requests'
                    ? 'Requests'
                    : 'Pickups Completed'
                }
                metricColor={
                  activeTrendMetric === 'quantity_donated'
                    ? '#059669'
                    : activeTrendMetric === 'food_listings_created'
                    ? '#2563eb'
                    : activeTrendMetric === 'donation_requests'
                    ? '#d97706'
                    : '#7c3aed'
                }
              />

              {/* Monthly breakdown table preview */}
              <div className="overflow-x-auto pt-4 border-t border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 font-bold uppercase text-[10px]">
                      <th className="py-2">Month</th>
                      <th className="py-2 text-right">Listings</th>
                      <th className="py-2 text-right">Quantity Donated</th>
                      <th className="py-2 text-right">Requests</th>
                      <th className="py-2 text-right">Completed Pickups</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {monthlyTrends.map((m) => (
                      <tr key={m.month} className="hover:bg-slate-50">
                        <td className="py-2 font-bold text-slate-900">{m.month_name}</td>
                        <td className="py-2 text-right font-mono">{m.food_listings_created}</td>
                        <td className="py-2 text-right font-mono text-emerald-700 font-bold">
                          {m.quantity_donated}
                        </td>
                        <td className="py-2 text-right font-mono">{m.donation_requests}</td>
                        <td className="py-2 text-right font-mono text-purple-700 font-bold">
                          {m.completed_pickups}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 3. FOOD CATEGORY ANALYSIS SECTION                                   */}
      {/* =================================================================== */}
      <section id="categories" className="space-y-4">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>🍲</span>
                <span>Food Category Distribution & Velocity</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Surplus food volumes, active remaining quantities, and completed pickups by category
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              Sorted by volume volume descending
            </span>
          </div>

          {categoriesLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2">
              <LoadingSpinner size="md" color="emerald" />
              <p className="text-xs text-slate-500">Calculating category metrics...</p>
            </div>
          ) : categoriesError ? (
            <ErrorMessage message={categoriesError} retry={fetchFoodCategories} />
          ) : foodCategories.length === 0 ? (
            <p className="text-xs text-slate-400 py-12 text-center">No category data recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Category Volume Comparative Bars */}
              <div className="space-y-4 p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <h3 className="text-sm font-bold text-slate-800">
                  Total vs. Available Quantity by Category
                </h3>

                {(() => {
                  const maxQty = Math.max(
                    ...foodCategories.map((c) => Number(c.total_quantity) || 0),
                    10
                  );

                  return (
                    <div className="space-y-3.5 pt-2">
                      {foodCategories.map((cat) => {
                        const total = Number(cat.total_quantity) || 0;
                        const avail = Number(cat.available_quantity) || 0;
                        const totalPct = Math.round((total / maxQty) * 100);
                        const availPct = Math.round((avail / maxQty) * 100);

                        return (
                          <div key={cat.category} className="space-y-1 text-xs">
                            <div className="flex items-center justify-between font-bold text-slate-800">
                              <span className="flex items-center gap-1.5">
                                <span>{getCategoryIcon(cat.category)}</span>
                                <span>{getCategoryLabel(cat.category)}</span>
                              </span>
                              <span className="font-mono text-slate-600">
                                <span className="text-emerald-700 font-bold">{avail}</span> / {total} units
                              </span>
                            </div>

                            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden flex">
                              <div
                                className="bg-emerald-600 h-2.5 transition-all"
                                style={{ width: `${availPct}%` }}
                                title={`Available: ${avail}`}
                              />
                              <div
                                className="bg-emerald-200 h-2.5 transition-all"
                                style={{ width: `${Math.max(0, totalPct - availPct)}%` }}
                                title={`Claimed: ${total - avail}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Category Breakdown Table */}
              <div className="overflow-x-auto p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <h3 className="text-sm font-bold text-slate-800 mb-3">
                  Category Operations Table
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 font-bold uppercase text-[10px] border-b border-slate-100">
                      <th className="py-2.5">Category</th>
                      <th className="py-2.5 text-right">Listings</th>
                      <th className="py-2.5 text-right">Total Qty</th>
                      <th className="py-2.5 text-right">Available</th>
                      <th className="py-2.5 text-right">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {foodCategories.map((c) => (
                      <tr key={c.category} className="hover:bg-slate-50">
                        <td className="py-2.5 font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{getCategoryIcon(c.category)}</span>
                          <span>{getCategoryLabel(c.category)}</span>
                        </td>
                        <td className="py-2.5 text-right font-mono">{c.listing_count}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                          {c.total_quantity}
                        </td>
                        <td className="py-2.5 text-right font-mono text-emerald-700 font-bold">
                          {c.available_quantity}
                        </td>
                        <td className="py-2.5 text-right font-mono text-purple-700 font-bold">
                          {c.completed_pickups}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 4. ORGANIZATION ACTIVITY SECTION                                    */}
      {/* =================================================================== */}
      <section id="organizations" className="space-y-4">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>🏢</span>
                <span>Organization Activity & Impact Rankings</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Participation metrics for food donors and beneficiary NGOs across the network
              </p>
            </div>

            {/* Ranking Limit Selector */}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Show Top:</span>
              <select
                value={orgLimit}
                onChange={(e) => setOrgLimit(Number(e.target.value))}
                className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={20}>Top 20</option>
              </select>
            </div>
          </div>

          {orgLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2">
              <LoadingSpinner size="md" color="emerald" />
              <p className="text-xs text-slate-500">Ranking organizations by contribution...</p>
            </div>
          ) : orgError ? (
            <ErrorMessage message={orgError} retry={fetchOrgActivity} />
          ) : orgActivity ? (
            <div className="space-y-6">
              {/* Stakeholder Account Summary Strips */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Donor Summary */}
                <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                      Food Donors Network
                    </span>
                    <span className="text-lg">🍲</span>
                  </div>
                  <div className="flex items-baseline gap-4 mt-2">
                    <span className="text-3xl font-black text-slate-900">
                      {orgActivity.summary?.donors?.total ?? 0}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">
                      {orgActivity.summary?.donors?.verified ?? 0} Verified
                    </span>
                    <span className="text-xs font-semibold text-amber-700">
                      {orgActivity.summary?.donors?.pending ?? 0} Pending
                    </span>
                  </div>
                </div>

                {/* NGO Summary */}
                <div className="p-5 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-800">
                      NGO & Shelter Network
                    </span>
                    <span className="text-lg">🏢</span>
                  </div>
                  <div className="flex items-baseline gap-4 mt-2">
                    <span className="text-3xl font-black text-slate-900">
                      {orgActivity.summary?.ngos?.total ?? 0}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">
                      {orgActivity.summary?.ngos?.verified ?? 0} Verified
                    </span>
                    <span className="text-xs font-semibold text-amber-700">
                      {orgActivity.summary?.ngos?.pending ?? 0} Pending
                    </span>
                  </div>
                </div>
              </div>

              {/* Top Donors vs Top NGOs Rankings */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Active Donors */}
                <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>🏆</span>
                      <span>Top Active Food Donors</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-medium">By Listings & Volume</span>
                  </div>

                  {orgActivity.top_active_donors?.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">No donor listings recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      {orgActivity.top_active_donors?.map((donor, idx) => (
                        <div
                          key={donor.donor_id}
                          className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 font-black text-[11px] flex items-center justify-center shrink-0">
                              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {donor.organization_name}
                              </p>
                              <p className="text-[11px] text-slate-400">{donor.city || 'City unset'}</p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-black text-slate-800 font-mono">
                              {donor.total_quantity_listed} units
                            </span>
                            <span className="text-[10px] text-slate-400 block font-medium">
                              {donor.listings_count} listings
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Top Active NGOs */}
                <div className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>🤝</span>
                      <span>Top Active NGOs & Shelters</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-medium">By Rescued Food Volume</span>
                  </div>

                  {orgActivity.top_active_ngos?.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center">No completed NGO requests recorded yet.</p>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      {orgActivity.top_active_ngos?.map((ngo, idx) => (
                        <div
                          key={ngo.ngo_id}
                          className="p-3 bg-slate-50/80 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-900 font-black text-[11px] flex items-center justify-center shrink-0">
                              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {ngo.organization_name}
                              </p>
                              <p className="text-[11px] text-slate-400">{ngo.city || 'City unset'}</p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-black text-emerald-700 font-mono">
                              {ngo.total_quantity_received} units
                            </span>
                            <span className="text-[10px] text-slate-400 block font-medium">
                              {ngo.completed_requests_count} rescues completed
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. PICKUP PERFORMANCE SECTION                                       */}
      {/* =================================================================== */}
      <section id="pickups" className="space-y-4">
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>🚚</span>
                <span>Pickup Performance & Fulfillment Rates</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Physical collection outcomes, turnaround times, and verified completion efficiency
              </p>
            </div>
          </div>

          {pickupsLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-2">
              <LoadingSpinner size="md" color="emerald" />
              <p className="text-xs text-slate-500">Analyzing physical pickup fulfillment...</p>
            </div>
          ) : pickupsError ? (
            <ErrorMessage message={pickupsError} retry={fetchPickupPerformance} />
          ) : pickupPerformance ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              {/* Gauge Meter */}
              <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col items-center justify-center">
                <RadialPerformanceGauge
                  percentage={pickupPerformance.completion_rate_percentage ?? 0}
                  label="Pickup Completion Rate"
                />
                <p className="text-[11px] text-slate-400 mt-2 text-center">
                  Percentage of scheduled pickups successfully verified with OTP.
                </p>
              </div>

              {/* Status Breakdown Donut */}
              <div className="p-6 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Pickup Status Counts
                </h3>
                <DonutStatusChart
                  centerLabel={pickupPerformance.total_pickups ?? 0}
                  centerSub="Pickups"
                  segments={[
                    {
                      label: 'Completed',
                      value: pickupPerformance.completed_pickups || 0,
                      color: '#059669', // Emerald
                    },
                    {
                      label: 'Scheduled',
                      value: pickupPerformance.currently_scheduled || 0,
                      color: '#2563eb', // Blue
                    },
                    {
                      label: 'Failed',
                      value: pickupPerformance.failed_pickups || 0,
                      color: '#e11d48', // Rose
                    },
                    {
                      label: 'Expired',
                      value: pickupPerformance.expired_pickups || 0,
                      color: '#d97706', // Amber
                    },
                  ]}
                />
              </div>

              {/* Turnaround Duration Card */}
              <div className="p-6 rounded-2xl border border-purple-200 bg-purple-50/40 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-900">
                    Turnaround Duration
                  </span>
                  <span className="text-xl">⏱️</span>
                </div>

                <div>
                  <div className="text-3xl font-black text-purple-950 font-mono">
                    {pickupPerformance.average_completion_time_minutes !== null
                      ? `${pickupPerformance.average_completion_time_minutes.toFixed(1)} min`
                      : 'N/A'}
                  </div>
                  {pickupPerformance.average_completion_time_hours !== null && (
                    <span className="text-xs text-purple-800 font-semibold block mt-0.5">
                      (~{pickupPerformance.average_completion_time_hours.toFixed(2)} hours)
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-purple-900/80 leading-relaxed border-t border-purple-200/60 pt-2">
                  Average time interval between pickup record creation and OTP verification at the donor venue.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
};

export default AdminReportsPage;
