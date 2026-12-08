const ALLOWED_TRANSITIONS = {
  'Pending': ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  'Completed': ['In Progress'],
};

// To check whether status from current to next is allowed or not, if not, return a reason why
function canTransitionStatus(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) {
    return {
      allowed: false,
      reason: `Order is already in "${currentStatus}" status.`,
    };
  }

  const validNextOptions = ALLOWED_TRANSITIONS[currentStatus];

  if (!validNextOptions) {
    return {
      allowed: false,
      reason: `Unknown current status "${currentStatus}".`,
    };
  }

  if (!validNextOptions.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `Cannot move order directly from "${currentStatus}" to "${nextStatus}". Allowed next status: ${validNextOptions.join(', ')}.`,
    };
  }

  return {
    allowed: true,
    reason: '',
  };
}


// Suggests the main next status for the quick-action button on the dashboard.
function getNextRecommendedStatus(currentStatus) {
  if (currentStatus === 'Pending') {
    return 'In Progress';
  }

  if (currentStatus === 'In Progress') {
    return 'Completed';
  }

  if (currentStatus === 'Completed') {
    return 'In Progress';
  }

  return 'Pending';
}

// Creates a clear human-readable note for the order_status_history table.
function getTransitionNote(currentStatus, nextStatus) {
  if (currentStatus === 'Pending' && nextStatus === 'In Progress') {
    return 'Production started on factory line';
  }

  if (currentStatus === 'In Progress' && nextStatus === 'Completed') {
    return 'Production batch marked as completed';
  }

  if (currentStatus === 'In Progress' && nextStatus === 'Pending') {
    return 'Order paused and returned to Pending queue';
  }

  if (currentStatus === 'Completed' && nextStatus === 'In Progress') {
    return 'Completed order reopened for rework';
  }

  return `Status updated from ${currentStatus} to ${nextStatus}`;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  canTransitionStatus,
  getNextRecommendedStatus,
  getTransitionNote,
};