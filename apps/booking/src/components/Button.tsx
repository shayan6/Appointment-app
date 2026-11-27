import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
}

const variants = {
  primary:
    'bg-teal-700 text-white hover:bg-teal-800 disabled:bg-neutral-300 disabled:text-neutral-500',
  secondary: 'border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`w-full rounded-lg px-4 py-3 font-medium disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
