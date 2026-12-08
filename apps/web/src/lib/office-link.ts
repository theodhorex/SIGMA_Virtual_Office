export function officeLocationPath(room: string, location?: string, page: "/office" | "/login" = "/office") {
  const params = new URLSearchParams({ room });
  if (location) params.set("location", location);
  return `${page}?${params}`;
}
