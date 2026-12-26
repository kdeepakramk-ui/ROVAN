import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Circular,
  CircularAudience,
  DEPARTMENTS,
} from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';

export default function NoticesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [selectedDept, setSelectedDept] = useState<CircularAudience>(user?.department ?? 'ALL');
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotices = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const items = await mobileApi.getCirculars(selectedDept);
      setCirculars(items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [selectedDept]);

  useEffect(() => {
    void loadNotices();
  }, [loadNotices]);

  const audiences: CircularAudience[] = ['ALL', ...DEPARTMENTS];

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadNotices} />}
    >
      {error && (
        <Text style={[styles.error, { backgroundColor: colors.redBg, color: colors.redFg }]}>
          {error}
        </Text>
      )}

      <View style={[styles.filterCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Notice Board ({circulars.length})
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {audiences.map((dept) => {
            const active = selectedDept === dept;
            return (
              <TouchableOpacity
                key={dept}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.accent : colors.subtle,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
                onPress={() => setSelectedDept(dept)}
              >
                <Text style={[styles.chipText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                  {dept}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {circulars.length === 0 ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.muted }}>No circulars found for {selectedDept}.</Text>
        </View>
      ) : (
        circulars.map((item) => (
          <View
            key={item.id}
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.cardRow}>
              <Text
                style={[styles.badge, { backgroundColor: colors.blueBg, color: colors.blueFg }]}
              >
                {item.department}
              </Text>
              {item.isPinned && (
                <Text
                  style={[styles.badge, { backgroundColor: colors.amberBg, color: colors.amberFg }]}
                >
                  PINNED
                </Text>
              )}
            </View>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
            <Text style={[styles.cardBody, { color: colors.textSecondary }]}>{item.content}</Text>
            <Text style={[styles.meta, { color: colors.muted }]}>
              {item.referenceCode} • {item.issuedBy}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1 },
  filterCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  chipScroll: { flexGrow: 0 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardBody: { fontSize: 13 },
  meta: { fontSize: 11 },
  error: { padding: 10, borderRadius: 10 },
});
