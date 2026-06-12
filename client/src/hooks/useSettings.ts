import { useQuery } from '@tanstack/react-query';
import { getSettings } from '../api';

export function useSettings() {
  const { data = {} } = useQuery({
    queryKey: ['settings'],
    queryFn: getSettings,
  });

  return {
    settings: data,
    hourlyRate: data.hourly_rate ? parseFloat(data.hourly_rate) : null,
    displayName: data.display_name ?? 'You',
  };
}
