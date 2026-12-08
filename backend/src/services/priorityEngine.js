const { getNextRecommendedStatus } = require('./workflow');

// Calculates whole calendar days between referenceDate and dueDateString (YYYY-MM-DD).
// Positive = due in the future. Zero = due today. Negative = overdue.
function getDaysUntilDue(dueDateString, referenceDate) {
  let today = referenceDate;

  if (!today) {
    today = new Date();
  }

  // Normalize today's date to UTC midnight so time-of-day does not skew the count
  const todayMidnightUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const parts = dueDateString.split('-');
  const dueYear = Number(parts[0]);
  const dueMonth = Number(parts[1]);
  const dueDay = Number(parts[2]);

  const dueMidnightUtc = Date.UTC(dueYear, dueMonth - 1, dueDay);

  const millisecondsPerDay = 1000 * 60 * 60 * 24;
  const differenceInDays = Math.round((dueMidnightUtc - todayMidnightUtc) / millisecondsPerDay);

  return differenceInDays;
}


// Helper to return "day" for 1 and "days" for everything else.
function formatDayWord(numberOfDays) {
  if (numberOfDays === 1) {
    return 'day';
  }

  return 'days';
}

// Calculates an explainable priority score (0-100), priority level, and plain-English reasons.
function calculateOrderPriority(order, referenceDate) {
  if (order.status === 'Completed') {
    return {
      score: 0,
      level: 'Done',
      reasons: ['Order already completed'],
    };
  }

  const reasons = [];

  // Due Date Urgency Score (0 to 60 points)
  const daysUntilDue = getDaysUntilDue(order.due_date, referenceDate);
  let urgencyPoints = 0;

  if (daysUntilDue < 0) {
    const overdueDays = Math.abs(daysUntilDue);
    urgencyPoints = 60;
    reasons.push(`Overdue by ${overdueDays} ${formatDayWord(overdueDays)}`);
  } else if (daysUntilDue === 0) {
    urgencyPoints = 55;
    reasons.push('Due today');
  } else if (daysUntilDue <= 2) {
    urgencyPoints = 48;
    reasons.push(`Due in ${daysUntilDue} ${formatDayWord(daysUntilDue)}`);
  } else if (daysUntilDue <= 5) {
    urgencyPoints = 34;
    reasons.push(`Due in ${daysUntilDue} days`);
  } else if (daysUntilDue <= 10) {
    urgencyPoints = 20;
    reasons.push(`Due in ${daysUntilDue} days`);
  } else {
    urgencyPoints = 10;
    reasons.push(`Due in ${daysUntilDue} days (comfortable lead time)`);
  }

  // Batch Quantity Score (0 to 30 points)
  const quantity = Number(order.quantity);
  let quantityPoints = 0;

  if (quantity >= 1000) {
    quantityPoints = 30;
    reasons.push(`Very large batch (${quantity} units)`);
  } else if (quantity >= 500) {
    quantityPoints = 22;
    reasons.push(`Large batch (${quantity} units)`);
  } else if (quantity >= 200) {
    quantityPoints = 14;
    reasons.push(`Medium batch (${quantity} units)`);
  } else {
    quantityPoints = 6;
    reasons.push(`Small batch (${quantity} units)`);
  }

  // Workflow Status Bonus (0 to 10 points)
  let statusPoints = 0;

  if (order.status === 'In Progress') {
    statusPoints = 10;
    reasons.push('Already active on production line');
  } else {
    statusPoints = 5;
    reasons.push('Waiting in production queue');
  }

  let totalScore = urgencyPoints + quantityPoints + statusPoints;

  if (totalScore > 100) {
    totalScore = 100;
  }

  // Convert numeric score into a clear priority label
  let priorityLevel = 'Low';

  if (totalScore >= 75) {
    priorityLevel = 'Critical';
  } else if (totalScore >= 55) {
    priorityLevel = 'High';
  } else if (totalScore >= 35) {
    priorityLevel = 'Medium';
  } else {
    priorityLevel = 'Low';
  }

  return {
    score: totalScore,
    level: priorityLevel,
    reasons: reasons,
  };
}

/**
 * Returns a copy of an order with priority details and the next recommended status attached.
 */
function attachPriorityToOrder(order, referenceDate) {
  const priority = calculateOrderPriority(order, referenceDate);
  const nextStatus = getNextRecommendedStatus(order.status);

  return {
    ...order,
    priority_score: priority.score,
    priority_level: priority.level,
    priority_reasons: priority.reasons,
    next_status: nextStatus,
  };
}

module.exports = {
  getDaysUntilDue,
  calculateOrderPriority,
  attachPriorityToOrder,
};