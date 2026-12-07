import { describe, expect, it } from 'vitest';
import { errorText } from '@/lib/errors';

describe('errorText', () => {
  it('translates what the API says to shoppers', () => {
    expect(errorText('Invalid coupon code', 'ar')).toBe('كود الخصم غير صحيح.');
    expect(errorText('Invalid coupon code', 'en')).toBe('Invalid coupon code');
    expect(errorText(new Error('This coupon has expired'), 'ar')).toBe('انتهت صلاحية كود الخصم.');
  });

  it('keeps the amounts inside a message', () => {
    expect(errorText('Minimum order for this coupon is EGP 500', 'ar')).toContain('EGP 500');
    expect(errorText('The 14-day return window has passed', 'ar')).toContain('14');
  });

  it('never shows technical text', () => {
    for (const locale of ['en', 'ar'])
      for (const raw of ['Unauthorized', 'Internal server error', 'ThrottlerException: Too Many Requests', 'Failed to fetch', 'Request failed (502)']) {
        const text = errorText(raw, locale);
        expect(text).not.toBe(raw);
        expect(text).not.toMatch(/Exception|fetch|50\d/);
      }
  });

  it('explains validation errors field by field', () => {
    expect(errorText('phone: Invalid Egyptian mobile number · password: Too small: expected string to have >=8 characters', 'en')).toBe(
      'phone: Invalid Egyptian mobile number · password: must be at least 8 characters',
    );
    expect(errorText('phone: Invalid Egyptian mobile number', 'ar')).toBe('رقم هاتف مصري غير صحيح.');
  });

  it('shows unknown text as it is, and survives odd input', () => {
    expect(errorText('Something new', 'ar')).toBe('Something new');
    expect(errorText('constructor', 'ar')).toBe('constructor');
    expect(errorText(null, 'ar')).toBe('');
  });
});
