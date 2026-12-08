const { validateCreateOrderInput } = require('../src/services/validation');
const { canTransitionStatus } = require('../src/services/workflow');
const { calculateOrderPriority } = require('../src/services/priorityEngine');

describe('Validation Service', function () {
  test('accepts valid order data and trims extra spaces from product name', function () {
    const result = validateCreateOrderInput({
      product_name: '  CNC Valve Block  ',
      quantity: 150,
      due_date: '2026-12-20',
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.cleanedData).toEqual({
      product_name: 'CNC Valve Block',
      quantity: 150,
      due_date: '2026-12-20',
    });
  });

  test('rejects empty product name, negative quantity, and impossible dates', function () {
    const result = validateCreateOrderInput({
      product_name: '   ',
      quantity: -10,
      due_date: '2026-02-31',
    });

    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBe(3);
    expect(result.cleanedData).toBeNull();
  });

  test('rejects decimal quantity like 12.5', function () {
    const result = validateCreateOrderInput({
      product_name: 'Optical Sensor',
      quantity: 12.5,
      due_date: '2026-12-18',
    });

    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('Quantity must be a whole number.');
  });
});

describe('Workflow State Machine Service', function () {
  test('allows Pending to move to In Progress and In Progress to Completed', function () {
    const startCheck = canTransitionStatus('Pending', 'In Progress');
    const finishCheck = canTransitionStatus('In Progress', 'Completed');

    expect(startCheck.allowed).toBe(true);
    expect(finishCheck.allowed).toBe(true);
  });

  test('blocks skipping straight from Pending to Completed', function () {
    const skipCheck = canTransitionStatus('Pending', 'Completed');

    expect(skipCheck.allowed).toBe(false);
    expect(skipCheck.reason).toContain('Cannot move order directly');
  });
});

describe('Explainable Priority Engine Service', function () {
  test('scores urgent large orders higher than distant small orders', function () {
    // Fixed date: 7 December 2026 (month 11 = December in JavaScript)
    const fixedToday = new Date(2026, 11, 7);

    const urgentOrder = {
      quantity: 850,
      status: 'Pending',
      due_date: '2026-12-08',
    };

    const lowPriorityOrder = {
      quantity: 50,
      status: 'Pending',
      due_date: '2026-12-30',
    };

    const urgentPriority = calculateOrderPriority(urgentOrder, fixedToday);
    const lowPriority = calculateOrderPriority(lowPriorityOrder, fixedToday);

    expect(urgentPriority.score).toBeGreaterThan(lowPriority.score);
    expect(urgentPriority.level).toBe('Critical');
    expect(lowPriority.level).toBe('Low');
    expect(urgentPriority.reasons.length).toBeGreaterThan(0);
  });

  test('gives score 0 and Done level for Completed orders', function () {
    const completedOrder = {
      quantity: 1000,
      status: 'Completed',
      due_date: '2026-12-01',
    };

    const result = calculateOrderPriority(completedOrder);

    expect(result.score).toBe(0);
    expect(result.level).toBe('Done');
  });
});