const VALID_STATUSES = ['Pending', 'In Progress', 'Completed'];

// See if the date is a valid calendar date or or not
function isValidDateString(dateValue) {
  if (typeof dateValue !== 'string') {
    return false;
  }

  const trimmedDate = dateValue.trim();
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!datePattern.test(trimmedDate)) {
    return false;
  }

  const parts = trimmedDate.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  // Build a real UTC date and verify JavaScript did not roll it over
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  if (parsedDate.getUTCFullYear() !== year) {
    return false;
  }

  if (parsedDate.getUTCMonth() !== month - 1) {
    return false;
  }

  if (parsedDate.getUTCDate() !== day) {
    return false;
  }

  return true;
}

/**
 * Validates the request body when creating a new production order.
 * Returns { isValid, errors, cleanedData }.
 */
function validateCreateOrderInput(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    return {
      isValid: false,
      errors: ['Request body must be a valid JSON object.'],
      cleanedData: null,
    };
  }

  // 1. Validate Product Name
  let cleanedProductName = '';

  if (typeof payload.product_name !== 'string') {
    errors.push('Product Name is required and must be text.');
  } else {
    cleanedProductName = payload.product_name.trim();

    if (cleanedProductName.length === 0) {
      errors.push('Product Name cannot be empty.');
    } else if (cleanedProductName.length > 150) {
      errors.push('Product Name cannot be longer than 150 characters.');
    }
  }

  // 2. Validate Quantity
  const rawQuantity = payload.quantity;
  let parsedQuantity = NaN;

  if (
    rawQuantity !== null &&
    rawQuantity !== undefined &&
    rawQuantity !== '' &&
    typeof rawQuantity !== 'boolean'
  ) {
    parsedQuantity = Number(rawQuantity);
  }

  if (!Number.isInteger(parsedQuantity)) {
    errors.push('Quantity must be a whole number.');
  } else if (parsedQuantity <= 0) {
    errors.push('Quantity must be greater than 0.');
  } else if (parsedQuantity > 1000000) {
    errors.push('Quantity cannot exceed 1,000,000 units per order.');
  }

  // 3. Validate Due Date
  let cleanedDueDate = '';

  if (!isValidDateString(payload.due_date)) {
    errors.push('Due Date must be a valid calendar date in YYYY-MM-DD format.');
  } else {
    cleanedDueDate = payload.due_date.trim();
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      errors: errors,
      cleanedData: null,
    };
  }

  return {
    isValid: true,
    errors: [],
    cleanedData: {
      product_name: cleanedProductName,
      quantity: parsedQuantity,
      due_date: cleanedDueDate,
    },
  };
}

/**
 * Validates that a status value is one of the 3 allowed production statuses.
 */
function validateStatusInput(statusValue) {
  if (typeof statusValue !== 'string') {
    return {
      isValid: false,
      error: 'Status must be a text value.',
    };
  }

  const trimmedStatus = statusValue.trim();

  if (!VALID_STATUSES.includes(trimmedStatus)) {
    return {
      isValid: false,
      error: `Invalid status "${trimmedStatus}". Allowed values: ${VALID_STATUSES.join(', ')}.`,
    };
  }

  return {
    isValid: true,
    error: null,
    cleanedStatus: trimmedStatus,
  };
}

module.exports = {
  VALID_STATUSES,
  isValidDateString,
  validateCreateOrderInput,
  validateStatusInput,
};