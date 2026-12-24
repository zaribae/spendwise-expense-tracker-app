import { getCategoryMeta, parseQuickPreview } from './categories';

describe('parseQuickPreview', () => {
  test('parses shorthand thousands and detects Food expense', () => {
    expect(parseQuickPreview('beli kopi 15k')).toEqual({
      amount: 15000,
      type: 'expense',
      category: 'Food',
      description: 'beli kopi',
    });
  });

  test('parses rb unit and detects Transport expense', () => {
    expect(parseQuickPreview('grab ke kantor 32rb')).toEqual({
      amount: 32000,
      type: 'expense',
      category: 'Transport',
      description: 'grab ke kantor',
    });
  });

  test('parses decimal jt unit and detects Income', () => {
    expect(parseQuickPreview('gaji freelance 2.5jt')).toEqual({
      amount: 2500000,
      type: 'income',
      category: 'Income',
      description: 'gaji freelance',
    });
  });

  test('returns null when no valid amount is present', () => {
    expect(parseQuickPreview('beli kopi')).toBeNull();
    expect(parseQuickPreview('')).toBeNull();
  });
});

describe('getCategoryMeta', () => {
  test('returns Income meta when type is income', () => {
    const meta = getCategoryMeta('Other', 'income');
    expect(meta.bg).toContain('emerald');
  });

  test('falls back to Other meta for unknown category', () => {
    const unknown = getCategoryMeta('UnknownCat', 'expense');
    const other = getCategoryMeta('Other', 'expense');
    expect(unknown).toBe(other);
  });
});
