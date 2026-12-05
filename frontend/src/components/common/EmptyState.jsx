import React from 'react';
import { Link } from 'react-router-dom';

export const EmptyState = ({
  icon = '📦',
  title = 'No items found',
  description = 'There is no information to display here at the moment.',
  actionText,
  actionLink,
  onActionClick,
}) => {
  return (
    <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md mx-auto my-8">
      <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 text-3xl flex items-center justify-center mb-4 text-slate-500">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-slate-800 mb-2">{title}</h3>
      <p className="text-sm text-slate-500 mb-6 leading-relaxed">{description}</p>
      {actionText && actionLink && (
        <Link
          to={actionLink}
          className="inline-flex items-center px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-all"
        >
          {actionText}
        </Link>
      )}
      {actionText && onActionClick && !actionLink && (
        <button
          onClick={onActionClick}
          className="inline-flex items-center px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-all"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
