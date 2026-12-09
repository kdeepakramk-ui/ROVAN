import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ExamApplication, ExamPerformance } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';

type AcademicSegment = 'CIA' | 'SEA' | 'EXAMS';

export default function AcademicsScreen() {
  const [segment, setSegment] = useState<AcademicSegment>('CIA');
  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [sea, setSea] = useState<ExamPerformance | null>(null);
  const [apps, setApps] = useState<ExamApplication[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      mobileApi.getCIAPerformance(),
      mobileApi.getSEAPerformance(),
      mobileApi.getExamApplications(),
    ])
      .then(([ciaData, seaData, appData]) => {
        setCia(ciaData);
        setSea(seaData);
        setApps(appData);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const activePerformance = segment === 'CIA' ? cia : sea;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.segmentRow}>
        {(['CIA', 'SEA', 'EXAMS'] as AcademicSegment[]).map((key) => (
          <TouchableOpacity
            key={key}
            style={[styles.segmentBtn, segment === key && styles.segmentBtnActive]}
            onPress={() => setSegment(key)}
          >
            <Text style={[styles.segmentText, segment === key && styles.segmentTextActive]}>
              {key === 'EXAMS' ? 'Exam Apps' : `${key} Marks`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {segment !== 'EXAMS' && activePerformance && (
        <>
          <View style={styles.card}>
            <Text style={styles.title}>
              {activePerformance.assessmentType} Performance • Sem {activePerformance.semester}
            </Text>
            <Text style={styles.muted}>
              {activePerformance.academicYear} • CGPA: {activePerformance.cgpa ?? 'N/A'}
            </Text>
          </View>

          {activePerformance.subjects.map((sub) => (
            <View key={sub.subjectCode} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.title}>
                  {sub.subjectCode} — {sub.subjectName}
                </Text>
                <Text style={styles.badge}>{sub.gradeStatus}</Text>
              </View>
              {sub.assessments.map((a) => (
                <View key={a.label} style={styles.row}>
                  <Text style={styles.muted}>{a.label}</Text>
                  <Text style={styles.score}>
                    {a.scoredMarks} / {a.maxMarks}
                  </Text>
                </View>
              ))}
              <View style={[styles.row, styles.totalRow]}>
                <Text style={styles.title}>Total</Text>
                <Text style={styles.title}>
                  {sub.totalScored} / {sub.totalMax}
                </Text>
              </View>
            </View>
          ))}
        </>
      )}

      {segment === 'EXAMS' &&
        apps.map((app) => (
          <View key={app.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.title}>
                {app.subjectCode} — {app.subjectName}
              </Text>
              <Text style={styles.badge}>{app.paymentStatus}</Text>
            </View>
            <Text style={styles.muted}>
              {app.examSession} • {app.examType} • Fee: ₹{app.feeAmountInr}
            </Text>
            <Text style={styles.muted}>
              Hall Ticket: {app.hallTicketReady ? 'Ready for Download' : 'Pending Fee Clearance'}
            </Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: '#0f766e' },
  segmentText: { fontWeight: '700', color: '#334155', fontSize: 13 },
  segmentTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  totalRow: { borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 6, marginTop: 4 },
  title: { fontSize: 14, fontWeight: '700', color: '#0f172a', flexShrink: 1 },
  muted: { fontSize: 12, color: '#64748b' },
  score: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    backgroundColor: '#dcfce7',
    color: '#166534',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8 },
});
