// The simulator and runner both use India time. The calendar's accessibility
// labels use English month names even when the visible grid uses another script.
function calendarSteps(day, now = new Date()) {
  const date = new Date(day + 'T12:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new Error('Invalid festival date ' + day);
  }
  const current = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', timeZone: 'Asia/Kolkata',
  }).formatToParts(now);
  const value = field => Number(current.find(p => p.type === field).value);
  const offset = 12 * (date.getUTCFullYear() - value('year')) + date.getUTCMonth() + 1 - value('month');
  const month = date.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  return [offset < 0 ? 'Previous month' : 'Next month', Math.abs(offset),
    'Select ' + date.getUTCDate() + ' ' + month + ' ' + date.getUTCFullYear() + '.*'];
}

if (require.main === module) console.log(calendarSteps(process.argv[2]).join('\t'));
module.exports = { calendarSteps };
