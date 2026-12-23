export const parseProjectDate = (value) => {
  if (!value) return null;
  const timestamp = String(value).trim();
  // Backend timestamps without an explicit offset represent UTC.
  const date = new Date(
    /(?:Z|[+-]\d{2}:?\d{2})$/i.test(timestamp) ? timestamp : `${timestamp}Z`
  );
  return Number.isNaN(date.getTime()) ? null : date;
};

export const formatProjectDate = (value) => {
  const date = parseProjectDate(value);
  return date ? date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) : 'N/A';
};

export const hasProjectUpdate = (project) => {
  const created = parseProjectDate(project.created_at || project.createdAt);
  const updated = parseProjectDate(project.updated_at || project.updatedAt);
  return Boolean(updated && (!created || updated.getTime() > created.getTime()));
};
