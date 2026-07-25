import React from 'react';

export const Button = ({ variant = 'primary', className = '', children, ...props }) => {
  const baseStyles = 'inline-flex items-center justify-center font-sans text-[15px] font-medium h-[40px] rounded-full transition-all duration-300 cursor-pointer hover:-translate-y-0.5 hover:shadow-md';
  
  const variants = {
    primary: 'bg-emerald-600 text-[#ffffff] hover:bg-emerald-700 px-[20px]',
    outline: 'bg-[#ffffff] text-slate-700 border border-slate-300 hover:bg-slate-50 px-[19px]',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 px-[20px]',
  };

  return (
    <button className={`${baseStyles} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};
