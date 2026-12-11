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
  AttendanceRecord,
  Circular,
  CircularAudience,
  DEPARTMENTS,
  HelpDeskTicket,
  LeaveRequest,
  StudentProfile,
} from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

export default function HomeScreen() {
  const { user } = useAuth();
  const [selectedDept, setSelectedDept] = useState<CircularAudience>(user?.department ?? 'ALL');
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [tickets, setTickets] = useState<HelpDeskTicket[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const prof = await mobileApi.getStudentProfile();
      setProfile(prof);
      const [cir, att, lv, tkt] = await Promise.all([
        mobileApi.getCirculars(selectedDept),
        mobileApi.getAttendance(),
        mobileApi.getLeaves(),
        mobileApi.getTickets(),
      ]);
      setCirculars(cir);
      setAttendance(att);
      setLeaves(lv);
      setTickets(tkt);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, [selectedDept]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const audiences: CircularAudience[] = ['ALL', ...DEPARTMENTS];

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />}
    >
      <View style={styles.banner}>
        <Text style={styles.greeting}>{profile?.fullName ?? user?.name ?? 'null'}</Text>
        <Text style={styles.subGreeting}>
          Roll No: {profile?.rollNumber ?? user?.rollNumber} •{' '}
          {profile?.department ?? user?.department ?? 'null'} • {user?.role}
        </Text>
        {profile && (
          <Text style={styles.subGreeting}>
            Sem {profile.semester ?? 'null'}
            {profile.section ? ` (${profile.section})` : ''} • Reg:{' '}
            {profile.registerNumber ?? 'null'}
          </Text>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{attendance?.overallPercentage ?? '--'}%</Text>
          <Text style={styles.metricLabel}>Attendance</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>
            {leaves.filter((l) => l.status === 'PENDING_HOD' || l.status === 'PENDING_ADMIN').length}
          </Text>
          <Text style={styles.metricLabel}>Pending OD</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>
            {tickets.filter((t) => t.status !== 'RESOLVED').length}
          </Text>
          <Text style={styles.metricLabel}>Open Cases</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Live Department Circulars</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
        {audiences.map((dept) => (
          <TouchableOpacity
            key={dept}
            style={[styles.chip, selectedDept === dept && styles.chipActive]}
            onPress={() => setSelectedDept(dept)}
          >
            <Text style={[styles.chipText, selectedDept === dept && styles.chipTextActive]}>
              {dept}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {circulars.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardRow}>
            <Text style={styles.deptBadge}>{item.department}</Text>
            {item.isPinned && <Text style={styles.pinBadge}>PINNED</Text>}
          </View>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardBody}>{item.content}</Text>
          <Text style={styles.meta}>
            {item.referenceCode} • {item.issuedBy}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  banner: { backgroundColor: '#0f766e', borderRadius: 12, padding: 16 },
  greeting: { color: '#ffffff', fontSize: 18, fontWeight: '700' },
  subGreeting: { color: '#ccfbf1', fontSize: 13, marginTop: 4 },
  metricsRow: { flexDirection: 'row', gap: 10 },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  metricValue: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  metricLabel: { fontSize: 11, color: '#64748b', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  chipScroll: { flexGrow: 0 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deptBadge: {
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pinBadge: {
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  cardBody: { fontSize: 13, color: '#334155' },
  meta: { fontSize: 11, color: '#64748b' },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8 },
});
