/** "Just now", "5 min ago", "3 h ago", "2 days ago": how long since an ISO time (BR-46). */
export function timeAgo(iso: string | null, now: Date = new Date()): string {
  if (iso === null) {
    return 'Not yet';
  }
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} h ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}
