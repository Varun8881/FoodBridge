import React from 'react';
import LoadingSpinner from './LoadingSpinner';

export const PageLoader = ({ message = 'Loading FoodBridge...' }) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-3xl shadow-sm mb-4 animate-bounce">
        🍲
      </div>
      <LoadingSpinner size="lg" className="mb-4" />
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
};

export default PageLoader;
