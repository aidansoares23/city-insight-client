/** Returns an EPA category label and Tailwind color class for an AQI value. */
export function aqiCategory(aqi) {
  if (aqi == null) {
    return { label: "N/A", color: "text-[hsl(var(--score-neutral))]" };
  }
  if (aqi <= 50) {
    return { label: "Good", color: "text-[hsl(var(--score-good))]" };
  }
  if (aqi <= 100) {
    return { label: "Moderate", color: "text-[hsl(var(--score-ok))]" };
  }
  if (aqi <= 150) {
    return { label: "Unhealthy for Sensitive", color: "text-orange-500" };
  }
  if (aqi <= 200) {
    return { label: "Unhealthy", color: "text-[hsl(var(--score-bad))]" };
  }
  if (aqi <= 300) {
    return { label: "Very Unhealthy", color: "text-purple-600" };
  }
  return { label: "Hazardous", color: "text-[hsl(var(--destructive))]" };
}
