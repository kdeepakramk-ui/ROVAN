import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ExamApplication, ExamPerformance, SubjectAssessment } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';

type AcademicSegment = 'CIA' | 'SEA' | 'EXAMS';
type SortMode = 'CODE' | 'HIGHEST' | 'LOWEST';

const ASSESSMENT_PRIORITY = [
  'internal mark',
  'cie i',
  'cie ii',
  'model exam',
  'assignment1',
  'assignment2',
  'assignment3',
  'skill based test',
  'lab assessments',
  'model practical(only lab)',
  'attendance-lab',
  'attendance',
];

function sortAssessments(
  assessments: SubjectAssessment['assessments']
): SubjectAssessment['assessments'] {
  return [...assessments].sort((a, b) => {
    const aKey = a.label.toLowerCase().trim();
    const bKey = b.label.toLowerCase().trim();
    const aIdx = ASSESSMENT_PRIORITY.indexOf(aKey);
    const bIdx = ASSESSMENT_PRIORITY.indexOf(bKey);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return aKey.localeCompare(bKey);
  });
}

function subjectPct(sub: SubjectAssessment): number {
  return sub.totalMax > 0 ? Math.round((sub.totalScored / sub.totalMax) * 1000) / 10 : 0;
}

export default function AcademicsScreen() {
  const [segment, setSegment] = useState<AcademicSegment>('CIA');
  const [sortMode, setSortMode] = useState<SortMode>('CODE');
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

  const overview = useMemo(() => {
    if (!activePerformance || activePerformance.subjects.length === 0) {
      return { totalScored: 0, totalMax: 0, percentage: 0, passedCount: 0 };
    }
    const totalScored = activePerformance.subjects.reduce((s, x) => s + x.totalScored, 0);
    const totalMax = activePerformance.subjects.reduce((s, x) => s + x.totalMax, 0);
    const percentage = totalMax > 0 ? Math.round((totalScored / totalMax) * 10000) / 100 : 0;
    const passedCount = activePerformance.subjects.filter((s) => s.gradeStatus === 'PASS').length;
    return { totalScored, totalMax, percentage, passedCount };
  }, [activePerformance]);

  const orderedSubjects = useMemo(() => {
    if (!activePerformance) return [];
    const list = [...activePerformance.subjects];
    if (sortMode === 'HIGHEST') {
      return list.sort((a, b) => subjectPct(b) - subjectPct(a));
    }
    if (sortMode === 'LOWEST') {
      return list.sort((a, b) => subjectPct(a) - subjectPct(b));
    }
    return list.sort((a, b) =>
      a.subjectCode.localeCompare(b.subjectCode, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [activePerformance, sortMode]);

  const orderedApps = useMemo(
    () =>
      [...apps].sort((a, b) => {
        if (b.semester !== a.semester) return b.semester - a.semester;
        return a.subjectCode.localeCompare(b.subjectCode, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      }),
    [apps]
  );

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
              {activePerformance.assessmentType} Marks • Sem {activePerformance.semester ?? 'null'}
            </Text>
            <Text style={styles.muted}>
              Total: {overview.totalScored} / {overview.totalMax} ({overview.percentage}%) •
              Passed: {overview.passedCount}/{activePerformance.subjects.length} • CGPA:{' '}
              {activePerformance.cgpa ?? 'null'}
            </Text>
            <View style={[styles.segmentRow, { marginTop: 6 }]}>
              {(
                [
                  ['CODE', 'Code'],
                  ['HIGHEST', 'Highest'],
                  ['LOWEST', 'Lowest'],
                ] as Array<[SortMode, string]>
              ).map(([mode, label]) => (
                <TouchableOpacity
                  key={mode}
                  style={[styles.sortChip, sortMode === mode && styles.segmentBtnActive]}
                  onPress={() => setSortMode(mode)}
                >
                  <Text
                    style={[styles.sortChipText, sortMode === mode && styles.segmentTextActive]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {orderedSubjects.map((sub) => (
            <View key={sub.subjectCode} style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.title}>
                  {sub.subjectCode} — {sub.subjectName}
                </Text>
                <Text style={styles.badge}>{sub.gradeStatus}</Text>
              </View>
              {sortAssessments(sub.assessments).map((a) => (
                <View key={a.label} style={styles.row}>
                  <Text style={styles.muted}>{a.label}</Text>
                  <Text style={styles.score}>
                    {a.scoredMarks} / {a.maxMarks}
                  </Text>
                </View>
              ))}
              <View style={[styles.row, styles.totalRow]}>
                <Text style={styles.title}>Total ({subjectPct(sub)}%)</Text>
                <Text style={styles.title}>
                  {sub.totalScored} / {sub.totalMax}
                </Text>
              </View>
            </View>
          ))}
        </>
      )}

      {segment === 'EXAMS' &&
        orderedApps.map((app) => (
          <View key={app.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.title}>
                Sem {app.semester} • {app.subjectCode} — {app.subjectName}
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
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  sortChipText: { fontWeight: '600', color: '#334155', fontSize: 11 },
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
