(function () {
  'use strict';
  const batches = ['A', 'B', 'C'];
  const limits = { players: [1, 100], days: [0, 999], daily: [1, 99999] };
  for (const id of batches) {
    limits['stock' + id] = [0, 99999999];
    limits['days' + id] = [0, 9999];
  }

  function valid(key, value) {
    const [min, max] = limits[key];
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function sequence(input) {
    return batches.slice().sort((a, b) => input['days' + a] - input['days' + b]);
  }

  function plan(input) {
    for (const key of Object.keys(limits)) {
      if (!input || !valid(key, input[key])) throw new RangeError('Invalid ' + key);
    }
    const dailyNeed = input.players * input.daily;
    const target = input.days * dailyNeed;
    let stock = 0, usable = 0, atRisk = 0, surplus = 0;
    const used = {};
    for (const id of sequence(input)) {
      const amount = input['stock' + id];
      const days = input['days' + id];
      stock += amount;
      // All earlier allocations fit before this cutoff. Fill only the demand left before it.
      const room = dailyNeed * Math.min(days, input.days) - usable;
      const eat = Math.min(room, amount);
      used['used' + id] = eat;
      usable += eat;
      if (days <= input.days) atRisk += amount - eat;
      else surplus += amount - eat;
    }
    const shortfall = target - usable;
    const firstGap = shortfall ? Math.floor(usable / dailyNeed) + 1 : 0;
    return { dailyNeed, target, stock, usable, shortfall, atRisk, surplus, firstGap, ...used };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { plan };
  if (typeof document === 'undefined') return;
  const form = document.getElementById('winter-form');
  if (!form) return;
  const result = document.getElementById('winter-result');
  const error = document.getElementById('winter-error');

  function update(focus) {
    const input = {};
    let firstInvalid;
    for (const key of Object.keys(limits)) {
      const field = form.elements.namedItem(key);
      const raw = field.value.trim();
      input[key] = /^\d+$/.test(raw) ? Number(raw) : NaN;
      field.removeAttribute('aria-errormessage');
      if (valid(key, input[key])) {
        field.removeAttribute('aria-invalid');
      } else {
        field.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = field;
      }
    }
    result.hidden = !!firstInvalid;
    error.hidden = !firstInvalid;
    if (firstInvalid) {
      const [min, max] = limits[firstInvalid.name];
      firstInvalid.setAttribute('aria-errormessage', 'winter-error');
      error.textContent = firstInvalid.labels[0].textContent.trim() + ' needs a whole number from ' + min + ' to ' + max + '.';
      if (focus) firstInvalid.focus();
      return;
    }
    const output = plan(input);
    const delay = document.getElementById('winter-delay');
    if (delay) {
      if (input.days > limits.days[1] - 2) {
        delay.textContent = 'The extra two days would exceed the 999-day planner limit.';
      } else {
        const late = plan({ ...input, days: input.days + 2 });
        const gap = late.shortfall - output.shortfall;
        const covered = late.usable - output.usable;
        delay.textContent = 'Over ' + (input.days + 2) + ' days, your existing batches cover ' +
          covered + ' of the extra ' + (late.target - output.target) + ' satiety. ' +
          (late.shortfall ? 'Find ' + late.shortfall + ' satiety in total (' + gap +
            ' more than the original plan). First short day: ' + late.firstGap + '.' :
            'You can cover both extra days from storage.');
      }
    }
    for (const cell of result.querySelectorAll('[data-result]')) {
      const key = cell.dataset.result;
      cell.textContent = key === 'firstGap' && !output.firstGap ? 'None' : String(output[key]);
    }
    const order = sequence(input).filter(id => output['used' + id] > 0);
    document.getElementById('winter-order').textContent = order.join(' → ') || 'None';
    document.getElementById('winter-verdict').textContent = !input.days ? 'No days left to cover'
      : output.shortfall ? 'Find ' + output.shortfall + ' more satiety' : 'Food covers the full plan';
    result.classList.toggle('winter-short', output.shortfall > 0);
  }

  form.addEventListener('input', () => update(false));
  form.addEventListener('change', () => update(false));
  form.addEventListener('reset', () => setTimeout(() => update(false), 0));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    update(true);
  });
  update(false);
  form.hidden = false;
})();
