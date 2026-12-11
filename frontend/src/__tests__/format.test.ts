import { describe, expect, it } from 'vitest';
import { formatCurrency } from '../utils/format';

describe('formatCurrency (INR / en-IN)', () => {
  it('formats standard INR amounts with ₹ symbol and two decimal places', () => {
    expect(formatCurrency(0)).toBe('₹0.00');
    expect(formatCurrency(499)).toBe('₹499.00');
    expect(formatCurrency(1499.5)).toBe('₹1,499.50');
  });

  it('uses Indian numbering system grouping for lakhs', () => {
    expect(formatCurrency(150000)).toBe('₹1,50,000.00');
    expect(formatCurrency(1250000)).toBe('₹12,50,000.00');
  });

  it('never formats prices in USD', () => {
    const formatted = formatCurrency(999);
    expect(formatted).not.toContain('$');
    expect(formatted).toContain('₹');
  });
});
