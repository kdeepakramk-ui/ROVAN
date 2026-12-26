import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AttendanceRecord, ExamPerformance, StudentProfile } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';

function fmt(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'null';
  return String(val);
}

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { mode, colors, toggleTheme } = useTheme();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      mobileApi.getStudentProfile(),
      mobileApi.getAttendance().catch(() => null),
      mobileApi.getCIAPerformance().catch(() => null),
    ])
      .then(([p, att, ciaData]) => {
        setProfile(p);
        setAttendance(att);
        setCia(ciaData);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const initials = useMemo(() => {
    const src = (profile?.fullName ?? user?.name ?? user?.rollNumber ?? 'ST').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }, [profile, user]);

  const ciaSummary = useMemo(() => {
    if (!cia || cia.subjects.length === 0) return 'null';
    const scored = cia.subjects.reduce((s, x) => s + x.totalScored, 0);
    const max = cia.subjects.reduce((s, x) => s + x.totalMax, 0);
    return `${scored}/${max}`;
  }, [cia]);

  const identityRows: Array<[string, string]> = [
    ['Full Name', fmt(profile?.fullName ?? user?.name)],
    ['Roll No', fmt(profile?.rollNumber ?? user?.rollNumber)],
    ['Register No', fmt(profile?.registerNumber)],
    ['Department', fmt(profile?.department ?? user?.department)],
    ['Semester', profile?.semester !== null && profile?.semester !== undefined ? `Semester ${profile.semester}` : 'null'],
    ['Section', fmt(profile?.section)],
    ['Batch', fmt(profile?.batch)],
    ['Regulation', fmt(profile?.regulation)],
    ['Mentor', fmt(profile?.mentorName)],
  ];

  const contactRows: Array<[string, string]> = [
    ['Mode', fmt(profile?.hostelOrDayScholar)],
    ['Bus Route', fmt(profile?.busRoute)],
    ['Email', fmt(profile?.officialEmail)],
    ['Student Phone', fmt(profile?.phone)],
  ];

  const extraEntries = useMemo(() => {
    if (!profile?.rawFields) return [];
    return Object.entries(profile.rawFields).sort(([a], [b]) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [profile]);

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      {error && (
        <Text style={[styles.error, { backgroundColor: colors.redBg, color: colors.redFg }]}>
          {error}
        </Text>
      )}

      {/* HERO DIGITAL STUDENT ID CARD */}
      <View style={[styles.idCard, { backgroundColor: colors.heroBg }]}>
        <View style={styles.idHeaderRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.collegeName}>JEPPIAAR INSTITUTE OF TECHNOLOGY</Text>
            <Text style={styles.holderName}>{fmt(profile?.fullName ?? user?.name)}</Text>
            <Text style={styles.holderMeta}>
              Roll: {fmt(profile?.rollNumber ?? user?.rollNumber)} • Dept:{' '}
              {fmt(profile?.department ?? user?.department)}
            </Text>
          </View>
        </View>

        <View style={styles.heroStatsRow}>
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatLabel}>REGISTER NO</Text>
            <Text style={styles.heroStatVal}>{fmt(profile?.registerNumber)}</Text>
          </View>
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatLabel}>SEMESTER</Text>
            <Text style={styles.heroStatVal}>
              {profile?.semester ? `Sem ${profile.semester}` : 'null'}
            </Text>
          </View>
          <View style={styles.heroStatItem}>
            <Text style={styles.heroStatLabel}>BATCH</Text>
            <Text style={styles.heroStatVal}>{fmt(profile?.batch)}</Text>
          </View>
        </View>
      </View>

      {/* BENTO LIVE SNAPSHOT PAIR */}
      <View style={styles.bentoRow}>
        <View style={[styles.bentoTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.bentoLabel, { color: colors.muted }]}>ATTENDANCE</Text>
          <Text style={[styles.bentoValue, { color: colors.text }]}>
            {attendance ? `${attendance.overallPercentage}%` : '--'}
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            {attendance ? `${attendance.overallAttended}/${attendance.overallTotal} days` : 'Auto-sync 09:00 AM'}
          </Text>
        </View>

        <View style={[styles.bentoTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.bentoLabel, { color: colors.muted }]}>
            CIA SCORE {cia?.semester ? `(SEM ${cia.semester})` : ''}
          </Text>
          <Text style={[styles.bentoValue, { color: colors.text }]}>{ciaSummary}</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            {cia ? `${cia.subjects.length} subject(s)` : 'Not synced'}
          </Text>
        </View>
      </View>

      {/* ACADEMIC IDENTITY BENTO CARD */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>1. Academic Identity</Text>
        {identityRows.map(([k, v]) => (
          <View key={k} style={[styles.kvRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.muted, { color: colors.muted }]}>{k}</Text>
            <Text style={[styles.kvVal, { color: v === 'null' ? colors.muted : colors.text }]}>
              {v}
            </Text>
          </View>
        ))}
      </View>

      {/* CONTACT & MODE BENTO CARD */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>2. Campus Mode &amp; Contact</Text>
        {contactRows.map(([k, v]) => (
          <View key={k} style={[styles.kvRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.muted, { color: colors.muted }]}>{k}</Text>
            <Text style={[styles.kvVal, { color: v === 'null' ? colors.muted : colors.text }]}>
              {v}
            </Text>
          </View>
        ))}
      </View>

      {/* EXTRA PORTAL DETAILS */}
      {extraEntries.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            3. ROVAN Portal Details ({extraEntries.length})
          </Text>
          {extraEntries.map(([k, v]) => (
            <View key={k} style={[styles.kvRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.muted, { color: colors.muted }]}>{k}</Text>
              <Text style={[styles.kvVal, { color: colors.text }]}>{v}</Text>
            </View>
          ))}
        </View>
      )}

      {/* THEME & SESSION ACTIONS */}
      <View style={styles.bentoRow}>
        <TouchableOpacity
          style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={toggleTheme}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
            {mode === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.logoutBtn, { backgroundColor: colors.redBg }]}
          onPress={signOut}
        >
          <Text style={[styles.logoutText, { color: colors.redFg }]}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, flexGrow: 1 },
  idCard: { borderRadius: 18, padding: 18, gap: 14 },
  idHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  collegeName: { color: '#5eead4', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  holderName: { color: '#ffffff', fontSize: 19, fontWeight: '800', marginTop: 2 },
  holderMeta: { color: '#cbd5e1', fontSize: 12, marginTop: 2 },
  heroStatsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
    paddingTop: 12,
    gap: 8,
  },
  heroStatItem: { flex: 1 },
  heroStatLabel: { color: '#94a3b8', fontSize: 9, fontWeight: '700' },
  heroStatVal: { color: '#ffffff', fontSize: 12, fontWeight: '700', marginTop: 2 },
  bentoRow: { flexDirection: 'row', gap: 10 },
  bentoTile: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  bentoLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  bentoValue: { fontSize: 20, fontWeight: '800' },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    gap: 10,
  },
  kvVal: { fontSize: 13, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  muted: { fontSize: 12 },
  secondaryBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1,
  },
  secondaryBtnText: { fontWeight: '700', fontSize: 13 },
  logoutBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  logoutText: { fontWeight: '700', fontSize: 13 },
  error: { padding: 10, borderRadius: 10 },
});
