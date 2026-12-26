import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  ExamApplication,
  ExamPerformance,
  SemesterMarks,
  SubjectAssessment,
} from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useTheme } from '../../src/theme/ThemeContext';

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
  const { colors } = useTheme();
  const [segment, setSegment] = useState<AcademicSegment>('CIA');
  const [selectedSemester, setSelectedSemester] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('CODE');
  const [search, setSearch] = useState('');
  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [sea, setSea] = useState<ExamPerformance | null>(null);
  const [apps, setApps] = useState<ExamApplication[]>([]);
  const [profileSem, setProfileSem] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      mobileApi.getCIAPerformance(),
      mobileApi.getSEAPerformance(),
      mobileApi.getExamApplications(),
      mobileApi.getStudentProfile().catch(() => null),
    ])
      .then(([ciaData, seaData, appData, prof]) => {
        setCia(ciaData);
        setSea(seaData);
        setApps(appData);
        setProfileSem(prof?.semester ?? null);
        setSelectedSemester(
          ciaData.semesterRecords?.[0]?.semester ??
            ciaData.semester ??
            seaData.semesterRecords?.[0]?.semester ??
            seaData.semester ??
            prof?.semester ??
            null
        );
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const availableSemesters = useMemo(() => {
    const maxSem = Math.max(
      profileSem ?? 0,
      cia?.semester ?? 0,
      sea?.semester ?? 0,
      ...(cia?.semesterRecords?.map((r) => r.semester) ?? [0]),
      ...(sea?.semesterRecords?.map((r) => r.semester) ?? [0]),
      ...(apps.map((a) => a.semester) ?? [0])
    );
    const list: number[] = [];
    for (let s = maxSem; s >= 1; s--) list.push(s);
    return list;
  }, [profileSem, cia, sea, apps]);

  const activePerformance = segment === 'CIA' ? cia : sea;

  const semesterSubjects = useMemo<SubjectAssessment[]>(() => {
    if (!activePerformance) return [];
    if (selectedSemester === null) return activePerformance.subjects;
    const match: SemesterMarks | undefined = activePerformance.semesterRecords?.find(
      (r) => r.semester === selectedSemester
    );
    if (match) return match.subjects;
    if (activePerformance.semester === selectedSemester) return activePerformance.subjects;
    return [];
  }, [activePerformance, selectedSemester]);

  const overview = useMemo(() => {
    if (semesterSubjects.length === 0) {
      return { totalScored: 0, totalMax: 0, percentage: 0, passedCount: 0 };
    }
    const totalScored = semesterSubjects.reduce((s, x) => s + x.totalScored, 0);
    const totalMax = semesterSubjects.reduce((s, x) => s + x.totalMax, 0);
    const percentage = totalMax > 0 ? Math.round((totalScored / totalMax) * 10000) / 100 : 0;
    const passedCount = semesterSubjects.filter((s) => s.gradeStatus === 'PASS').length;
    return { totalScored, totalMax, percentage, passedCount };
  }, [semesterSubjects]);

  const orderedSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = semesterSubjects.filter(
      (s) =>
        !q ||
        s.subjectCode.toLowerCase().includes(q) ||
        s.subjectName.toLowerCase().includes(q)
    );
    if (sortMode === 'HIGHEST') {
      return [...list].sort((a, b) => subjectPct(b) - subjectPct(a));
    }
    if (sortMode === 'LOWEST') {
      return [...list].sort((a, b) => subjectPct(a) - subjectPct(b));
    }
    return [...list].sort((a, b) =>
      a.subjectCode.localeCompare(b.subjectCode, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [semesterSubjects, search, sortMode]);

  const orderedApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...apps]
      .sort((a, b) => {
        if (b.semester !== a.semester) return b.semester - a.semester;
        return a.subjectCode.localeCompare(b.subjectCode, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      })
      .filter((app) => {
        if (selectedSemester !== null && app.semester !== selectedSemester) return false;
        return (
          !q ||
          app.subjectCode.toLowerCase().includes(q) ||
          app.subjectName.toLowerCase().includes(q)
        );
      });
  }, [apps, search, selectedSemester]);

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      {error && (
        <Text style={[styles.error, { backgroundColor: colors.redBg, color: colors.redFg }]}>
          {error}
        </Text>
      )}

      {/* SEGMENTED CONTROLS, SEMESTER PICKER & SEARCH */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.segmentRow}>
          {(['CIA', 'SEA', 'EXAMS'] as AcademicSegment[]).map((key) => {
            const active = segment === key;
            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.segmentBtn,
                  { backgroundColor: active ? colors.accent : colors.subtle },
                ]}
                onPress={() => setSegment(key)}
              >
                <Text style={[styles.segmentText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                  {key === 'EXAMS' ? `Exams (${apps.length})` : `${key} Marks`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {availableSemesters.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.semScroll}>
            {availableSemesters.map((sem) => {
              const active = selectedSemester === sem;
              return (
                <TouchableOpacity
                  key={`sem-${sem}`}
                  style={[
                    styles.sortChip,
                    {
                      marginRight: 8,
                      backgroundColor: active ? colors.accent : colors.subtle,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedSemester(sem)}
                >
                  <Text style={[styles.sortChipText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                    Sem {sem}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
          ]}
          value={search}
          onChangeText={setSearch}
          placeholder="Search course code or subject..."
          placeholderTextColor={colors.muted}
        />

        {segment !== 'EXAMS' && (
          <View style={styles.sortRow}>
            {(
              [
                ['CODE', 'Code (A-Z)'],
                ['HIGHEST', 'Highest %'],
                ['LOWEST', 'Lowest %'],
              ] as Array<[SortMode, string]>
            ).map(([mode, label]) => {
              const active = sortMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: active ? colors.accent : colors.subtle,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => setSortMode(mode)}
                >
                  <Text style={[styles.sortChipText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {segment !== 'EXAMS' && (
        <>
          {semesterSubjects.length > 0 && (
            <>
              <View style={styles.kpiRow}>
                <View style={[styles.kpiTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>
                    {overview.totalScored}/{overview.totalMax}
                  </Text>
                  <Text style={[styles.kpiLabel, { color: colors.muted }]}>
                    {segment} SEM {selectedSemester ?? 'null'}
                  </Text>
                </View>
                <View style={[styles.kpiTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>{overview.percentage}%</Text>
                  <Text style={[styles.kpiLabel, { color: colors.muted }]}>AGGREGATE</Text>
                </View>
              </View>

              <View style={styles.kpiRow}>
                <View style={[styles.kpiTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>
                    {overview.passedCount}/{semesterSubjects.length}
                  </Text>
                  <Text style={[styles.kpiLabel, { color: colors.muted }]}>ABOVE THRESHOLD</Text>
                </View>
                <View style={[styles.kpiTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.kpiVal, { color: colors.text }]}>
                    {activePerformance?.cgpa ?? 'null'}
                  </Text>
                  <Text style={[styles.kpiLabel, { color: colors.muted }]}>CGPA</Text>
                </View>
              </View>
            </>
          )}

          {orderedSubjects.length === 0 ? (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.muted }}>
                No {segment} records available for {selectedSemester ? `Sem ${selectedSemester}` : 'this view'}.
              </Text>
            </View>
          ) : (
            orderedSubjects.map((sub) => {
              const pct = subjectPct(sub);
              return (
                <View
                  key={sub.subjectCode}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={styles.row}>
                    <Text style={[styles.title, { color: colors.text }]}>
                      {sub.subjectCode} — {sub.subjectName}
                    </Text>
                    <Text
                      style={[
                        styles.badge,
                        {
                          backgroundColor:
                            sub.gradeStatus === 'PASS' ? colors.greenBg : colors.amberBg,
                          color: sub.gradeStatus === 'PASS' ? colors.greenFg : colors.amberFg,
                        },
                      ]}
                    >
                      {sub.gradeStatus}
                    </Text>
                  </View>

                  <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, Math.max(0, pct))}%`,
                          backgroundColor: colors.accent,
                        },
                      ]}
                    />
                  </View>

                  {sortAssessments(sub.assessments).map((a) => (
                    <View key={a.label} style={styles.row}>
                      <Text style={[styles.muted, { color: colors.muted }]}>{a.label}</Text>
                      <Text style={[styles.score, { color: colors.text }]}>
                        {a.scoredMarks} / {a.maxMarks}
                      </Text>
                    </View>
                  ))}

                  <View style={[styles.row, styles.totalRow, { borderTopColor: colors.border }]}>
                    <Text style={[styles.title, { color: colors.text }]}>Total ({pct}%)</Text>
                    <Text style={[styles.title, { color: colors.accent }]}>
                      {sub.totalScored} / {sub.totalMax}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </>
      )}

      {segment === 'EXAMS' &&
        orderedApps.map((app) => (
          <View
            key={app.id}
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.row}>
              <Text style={[styles.title, { color: colors.text }]}>
                Sem {app.semester} • {app.subjectCode} — {app.subjectName}
              </Text>
              <Text
                style={[
                  styles.badge,
                  {
                    backgroundColor:
                      app.paymentStatus === 'PAID' ? colors.greenBg : colors.amberBg,
                    color: app.paymentStatus === 'PAID' ? colors.greenFg : colors.amberFg,
                  },
                ]}
              >
                {app.paymentStatus}
              </Text>
            </View>
            <Text style={[styles.muted, { color: colors.muted }]}>
              {app.examSession} • {app.examType} • Fee: ₹{app.feeAmountInr}
            </Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              Hall Ticket: {app.hallTicketReady ? 'Ready for Download' : 'Pending Fee Clearance'}
            </Text>
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentText: { fontWeight: '700', fontSize: 12 },
  semScroll: { flexGrow: 0 },
  sortRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  sortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  sortChipText: { fontWeight: '600', fontSize: 11 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
  },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiTile: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 2,
  },
  kpiVal: { fontSize: 18, fontWeight: '800' },
  kpiLabel: { fontSize: 10, fontWeight: '700' },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  progressTrack: { height: 6, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  totalRow: { borderTopWidth: 1, paddingTop: 8, marginTop: 4 },
  title: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  muted: { fontSize: 12 },
  score: { fontSize: 13, fontWeight: '600' },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  error: { padding: 10, borderRadius: 10 },
});
