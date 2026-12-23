import { useEffect, useState } from 'react';

const validStatuses = ['All Status', 'Active', 'Inactive'];

export default function useStatusFilter(storageKey) {
  const [statusFilter, setStatusFilter] = useState(() => {
    try {
      const savedStatus = sessionStorage.getItem(storageKey);
      return validStatuses.includes(savedStatus) ? savedStatus : 'All Status';
    } catch {
      return 'All Status';
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, statusFilter);
    } catch {
      // Keep filtering available when browser storage is blocked.
    }
  }, [storageKey, statusFilter]);

  return [statusFilter, setStatusFilter];
}
