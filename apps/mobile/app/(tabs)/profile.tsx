import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StudentProfile } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApi
      .getStudentProfile()
      .then(setProfile)
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.idCard}>
        <Text style={styles.collegeName}>JEPPIAAR INSTITUTE OF TECHNOLOGY</Text>
        <Text style={styles.idSubtitle}>Digital Campus Identity Card</Text>

        <View style={styles.divider} />

        <Text style={styles.holderName}>{profile?.fullName ?? user?.name ?? 'null'}</Text>
        <Text style={styles.holderMeta}>
          {user?.role} • Department: {profile?.department ?? user?.department ?? 'null'}
        </Text>

        {profile && (
          <View style={styles.detailsGrid}>
            <Text style={styles.detailLine}>Register No: {profile.registerNumber ?? 'null'}</Text>
            <Text style={styles.detailLine}>Roll No: {profile.rollNumber}</Text>
            <Text style={styles.detailLine}>
              Batch: {profile.batch ?? 'null'} • Sem {profile.semester ?? 'null'} (Sec{' '}
              {profile.section ?? 'null'})
            </Text>
            <Text style={styles.detailLine}>Regulation: {profile.regulation ?? 'null'}</Text>
            <Text style={styles.detailLine}>Mentor: {profile.mentorName ?? 'null'}</Text>
            <Text style={styles.detailLine}>
              Mode: {profile.hostelOrDayScholar ?? 'null'}
              {profile.busRoute ? ` (${profile.busRoute})` : ''}
            </Text>
          </View>
        )}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={signOut}>
        <Text style={styles.logoutText}>Sign Out (Clear SecureStore JWT)</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, backgroundColor: '#f8fafc', flexGrow: 1 },
  idCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 20,
    gap: 6,
  },
  collegeName: { color: '#5eead4', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  idSubtitle: { color: '#94a3b8', fontSize: 12 },
  divider: { height: 1, backgroundColor: '#334155', marginVertical: 10 },
  holderName: { color: '#ffffff', fontSize: 20, fontWeight: '700' },
  holderMeta: { color: '#cbd5e1', fontSize: 13, marginBottom: 8 },
  detailsGrid: { gap: 4, marginTop: 6 },
  detailLine: { color: '#e2e8f0', fontSize: 13 },
  logoutBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  logoutText: { color: '#b91c1c', fontWeight: '700', fontSize: 14 },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8 },
});
