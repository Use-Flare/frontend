import { describe, expect, it } from 'vitest';

import { queryClient } from '@/shared/api/queryClient';

describe('QueryClient configuration', () => {
  it('uses the expected cache configuration', () => {
    const options = queryClient.getDefaultOptions();

    expect(options.queries?.staleTime).toBe(60_000);
    expect(options.queries?.gcTime).toBe(300_000);
  });

  it('uses the expected retry configuration', () => {
    const options = queryClient.getDefaultOptions();

    expect(options.queries?.retry).toBe(1);
    expect(options.mutations?.retry).toBe(false);
  });

  it('uses the expected refetch configuration', () => {
    const options = queryClient.getDefaultOptions();

    expect(options.queries?.refetchOnWindowFocus).toBe(false);

    expect(options.queries?.refetchOnReconnect).toBe(true);
  });
});
