import '@/global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useState } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { createQueryClient } from '@/lib/query-client';

// Puts the list underneath an event that was opened by its link, so there is a way back.
export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const colorScheme = useColorScheme();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Events' }} />
          <Stack.Screen name="events/[id]" options={{ title: 'Event' }} />
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
