export function distanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Returns { date: 'yyyy-MM-dd', time: 'yyyy-MM-dd HH:mm:ss', clock: 'hh:mm AM' } in the given timezone
export function formatInTz(d, tz) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(d).map((p) => [p.type, p.value])
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const clock = new Intl.DateTimeFormat('en-IN', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(d);
  return { date, time: `${date} ${parts.hour}:${parts.minute}:${parts.second}`, clock };
}
