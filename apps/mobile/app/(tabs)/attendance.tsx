import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import {
  AttendanceRecord,
  calculateAttendanceMargin,
  JIT_CAMPUS_COORDS,
  LeaveRequest,
  LeaveType,
} from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

export default function AttendanceOdScreen() {
  const { user } = useAuth();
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

  const handleGeoCheckIn = async () => {
    setError(null);
    setStatusMsg(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      let latitude: number = JIT_CAMPUS_COORDS.latitude;
      let longitude: number = JIT_CAMPUS_COORDS.longitude;

      if (perm.status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        latitude = pos.coords.latitude;
        longitude = pos.coords.longitude;
      }

      const record = await mobileApi.checkIn(latitude, longitude, 'Mobile App Check-In');
      setStatusMsg(`Checked in (${record.distanceMeters}m from JIT Campus Center).`);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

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
    <ScrollView contentContainerStyle={styles.container}>
      {error && <Text style={styles.error}>{error}</Text>}
      {statusMsg && <Text style={styles.success}>{statusMsg}</Text>}

      <View style={styles.card}>
        <Text style={styles.title}>Geo-Fenced Attendance Check-In</Text>
        <Text style={styles.muted}>
          Campus Center: {JIT_CAMPUS_COORDS.latitude}° N, {JIT_CAMPUS_COORDS.longitude}° E (300m
          radius)
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleGeoCheckIn}>
          <Text style={styles.primaryBtnText}>Verify Location & Check In</Text>
        </TouchableOpacity>
      </View>

      {margin && attendance && (
        <View style={styles.card}>
          <Text style={styles.title}>Overall Attendance: {margin.currentPercentage}%</Text>
          <Text style={styles.muted}>
            {margin.isSafe
              ? `Safe margin: can miss ${margin.canMissClasses} class(es) while staying >= 75%.`
              : `Attend ${margin.classesNeeded} consecutive class(es) to reach 75%.`}
          </Text>
          {attendance.subjects.map((sub) => (
            <View key={sub.subjectCode} style={styles.subjectRow}>
              <Text style={styles.subjectText}>
                {sub.subjectCode} ({sub.attendedClasses}/{sub.totalClasses})
              </Text>
              <Text style={styles.subjectPct}>{sub.percentage}%</Text>
            </View>
          ))}
        </View>
      )}

      {(user?.role === 'STUDENT' || user?.role === 'FACULTY') && (
        <View style={styles.card}>
          <Text style={styles.title}>Apply Leave / Hackathon OD</Text>
          <View style={styles.typeRow}>
            {(['ON_DUTY', 'MEDICAL', 'CASUAL'] as LeaveType[]).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.typeChip, type === t && styles.typeChipActive]}
                onPress={() => setType(t)}
              >
                <Text style={[styles.typeText, type === t && styles.typeTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={startDate}
            onChangeText={setStartDate}
            placeholder="Start Date (YYYY-MM-DD)"
          />
          <TextInput
            style={styles.input}
            value={endDate}
            onChangeText={setEndDate}
            placeholder="End Date (YYYY-MM-DD)"
          />
          {type === 'ON_DUTY' && (
            <TextInput
              style={styles.input}
              value={eventName}
              onChangeText={setEventName}
              placeholder="Event / Hackathon Name"
            />
          )}
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Reason for Leave/OD"
            multiline
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleApplyLeave}>
            <Text style={styles.primaryBtnText}>Submit Request</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={styles.sectionTitle}>Leave & OD Approval Tracker</Text>
      {leaves.map((lv) => (
        <View key={lv.id} style={styles.card}>
          <View style={styles.subjectRow}>
            <Text style={styles.title}>
              {lv.type} • {lv.startDate}
            </Text>
            <Text style={styles.statusBadge}>{lv.status}</Text>
          </View>
          {lv.eventName && <Text style={styles.muted}>Event: {lv.eventName}</Text>}
          <Text>{lv.reason}</Text>
          <Text style={styles.muted}>
            {lv.approvals.map((a) => `${a.stage}: ${a.decision}`).join(' | ')}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  muted: { fontSize: 12, color: '#64748b' },
  primaryBtn: {
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  subjectRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subjectText: { fontSize: 13, color: '#334155' },
  subjectPct: { fontSize: 13, fontWeight: '700', color: '#0f766e' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  typeChipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  typeText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  typeTextActive: { color: '#ffffff' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    backgroundColor: '#ffffff',
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400e',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8 },
  success: { backgroundColor: '#f0fdf4', color: '#166534', padding: 10, borderRadius: 8 },
});
