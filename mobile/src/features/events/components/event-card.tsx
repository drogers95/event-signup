import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatEventDate } from '@/lib/format-date';
import { formatMoment } from '@/lib/local-time';

import { availabilityLabel } from '../availability';
import type { EventSummary } from '../types';

export function EventCard({ event }: { event: EventSummary }) {
  const theme = useTheme();

  return (
    <Link href={{ pathname: '/events/[id]', params: { id: event.id } }} asChild>
      <Pressable style={StyleSheet.flatten([styles.card, { backgroundColor: theme.backgroundElement }])}>
        <ThemedText style={styles.name}>{event.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatEventDate(event.date)}
        </ThemedText>
        <ThemedText type="smallBold">{availabilityLabel(event)}</ThemedText>
        {event.is_open && event.closes_at ? (
          <ThemedText type="small" themeColor="textSecondary">
            Sign-ups close at {formatMoment(event.closes_at)}
          </ThemedText>
        ) : null}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  name: { fontSize: 18, fontWeight: 700 },
});
