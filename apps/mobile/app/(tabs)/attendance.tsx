import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AttendanceRecord,
  calculateAttendanceMargin,
  LeaveRequest,
  LeaveType,
} from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';

export default function AttendanceOdScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [type, setType] = useState<LeaveType>('ON_DUTY');
  const [startDate, setStartDate] = useState('2026-12-22');
  const [endDate, setEndDate] = useState('2026-12-23');
  const [eventName, setEventName] = useState('');
  const [reason, setReason] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [att, lv] = await Promise.all([mobileApi.getAttendance(), mobileApi.getLeaves()]);
      setAttendance(att);
      setLeaves(lv);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApplyLeave = async () => {
    setError(null);
    setStatusMsg(null);
    try {
      await mobileApi.applyLeave({
        type,
        startDate,
        endDate,
        reason,
        eventName: type === 'ON_DUTY' ? eventName : undefined,
      });
      setReason('');
      setEventName('');
      setStatusMsg('Leave/OD application submitted to HOD.');
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const margin = attendance
    ? calculateAttendanceMargin(attendance.overallAttended, attendance.overallTotal, 75)
    : null;

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      {error && (
        <Text style={[styles.error, { backgroundColor: colors.redBg, color: colors.redFg }]}>
          {error}
        </Text>
      )}
      {statusMsg && (
        <Text style={[styles.success, { backgroundColor: colors.greenBg, color: colors.greenFg }]}>
          {statusMsg}
        </Text>
      )}

      {margin && attendance && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.subjectRow}>
            <Text style={[styles.title, { color: colors.text }]}>
              Attendance • Sem {attendance.semester ?? 'null'}
            </Text>
            <Text
              style={[
                styles.statusBadge,
                {
                  backgroundColor: margin.isSafe ? colors.greenBg : colors.redBg,
                  color: margin.isSafe ? colors.greenFg : colors.redFg,
                },
              ]}
            >
              {margin.currentPercentage}%
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(100, margin.currentPercentage)}%`,
                  backgroundColor: margin.isSafe ? colors.accent : colors.redFg,
                },
              ]}
            />
          </View>

          <Text style={[styles.muted, { color: colors.muted }]}>
            {attendance.overallAttended}/{attendance.overallTotal} hrs •{' '}
            {margin.isSafe
              ? `Can safely miss ${margin.canMissClasses} class(es) (>= 75%).`
              : `Need ${margin.classesNeeded} consecutive class(es) for 75%.`}
          </Text>

          {[...attendance.subjects]
            .sort((a, b) =>
              a.subjectCode.localeCompare(b.subjectCode, undefined, {
                numeric: true,
                sensitivity: 'base',
              })
            )
            .map((sub) => (
              <View key={sub.subjectCode} style={[styles.subjectRow, styles.subjectDivider, { borderTopColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subjectText, { color: colors.text }]}>
                    {sub.subjectCode} — {sub.subjectName}
                  </Text>
                  <Text style={[styles.muted, { color: colors.muted }]}>
                    {sub.attendedClasses}/{sub.totalClasses} hrs
                  </Text>
                </View>
                <Text style={[styles.subjectPct, { color: colors.accent }]}>{sub.percentage}%</Text>
              </View>
            ))}
        </View>
      )}

      {(user?.role === 'STUDENT' || user?.role === 'FACULTY') && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Apply Leave / Hackathon OD</Text>
          <View style={styles.typeRow}>
            {(['ON_DUTY', 'MEDICAL', 'CASUAL'] as LeaveType[]).map((t) => {
              const active = type === t;
              return (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: active ? colors.accent : colors.subtle,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => setType(t)}
                >
                  <Text style={[styles.typeText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
            ]}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="Start Date (YYYY-MM-DD)"
            placeholderTextColor={colors.muted}
          />
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
            ]}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="End Date (YYYY-MM-DD)"
            placeholderTextColor={colors.muted}
          />
          {type === 'ON_DUTY' && (
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
              ]}
              value={eventName}
              onChangeText={setEventName}
              placeholder="Event / Hackathon Name"
              placeholderTextColor={colors.muted}
            />
          )}
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
            ]}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for Leave/OD"
            placeholderTextColor={colors.muted}
            multiline
          />
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            onPress={handleApplyLeave}
          >
            <Text style={styles.primaryBtnText}>Submit Request</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Leave &amp; OD Tracker</Text>
      {leaves.map((lv) => (
        <View
          key={lv.id}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.subjectRow}>
            <Text style={[styles.title, { color: colors.text }]}>
              {lv.type} • {lv.startDate}
            </Text>
            <Text
              style={[
                styles.statusBadge,
                {
                  backgroundColor: lv.status === 'APPROVED' ? colors.greenBg : colors.amberBg,
                  color: lv.status === 'APPROVED' ? colors.greenFg : colors.amberFg,
                },
              ]}
            >
              {lv.status}
            </Text>
          </View>
          {lv.eventName && (
            <Text style={[styles.muted, { color: colors.textSecondary }]}>Event: {lv.eventName}</Text>
          )}
          <Text style={{ color: colors.textSecondary }}>{lv.reason}</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            {lv.approvals.map((a) => `${a.stage}: ${a.decision}`).join(' | ')}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1 },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  title: { fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  muted: { fontSize: 12 },
  progressTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  primaryBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  subjectRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  subjectDivider: { borderTopWidth: 1, paddingTop: 8 },
  subjectText: { fontSize: 13, fontWeight: '600' },
  subjectPct: { fontSize: 13, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  typeText: { fontSize: 12, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  error: { padding: 10, borderRadius: 10 },
  success: { padding: 10, borderRadius: 10 },
});
