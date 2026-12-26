import React, { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { HelpDeskTicket, TicketCategory } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../../src/api/client';
import { useTheme } from '../../src/theme/ThemeContext';

export default function HelpDeskScreen() {
  const { colors } = useTheme();
  const [tickets, setTickets] = useState<HelpDeskTicket[]>([]);
  const [category, setCategory] = useState<TicketCategory>('EXAM_CELL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [replyByTicket, setReplyByTicket] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    try {
      const data = await mobileApi.getTickets();
      setTickets(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleCreate = async () => {
    setError(null);
    try {
      await mobileApi.createTicket({
        category,
        priority: 'MEDIUM',
        subject,
        description,
      });
      setSubject('');
      setDescription('');
      await loadTickets();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleReply = async (ticketId: string) => {
    const msg = (replyByTicket[ticketId] ?? '').trim();
    if (!msg) return;
    setError(null);
    try {
      await mobileApi.addTicketComment(ticketId, msg);
      setReplyByTicket((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      {error && (
        <Text style={[styles.error, { backgroundColor: colors.redBg, color: colors.redFg }]}>
          {error}
        </Text>
      )}

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          New HR / Academic Help Desk Ticket
        </Text>
        <View style={styles.catRow}>
          {(['EXAM_CELL', 'ACADEMIC', 'IT_SUPPORT', 'HOSTEL_TRANSPORT'] as TicketCategory[]).map(
            (cat) => {
              const active = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? colors.accent : colors.subtle,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.catText, { color: active ? '#ffffff' : colors.textSecondary }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            }
          )}
        </View>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
          ]}
          value={subject}
          onChangeText={setSubject}
          placeholder="Ticket Subject"
          placeholderTextColor={colors.muted}
        />
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
          ]}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your issue..."
          placeholderTextColor={colors.muted}
          multiline
        />
        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          onPress={handleCreate}
        >
          <Text style={styles.primaryBtnText}>Submit Case</Text>
        </TouchableOpacity>
      </View>

      {tickets.map((tkt) => (
        <View
          key={tkt.id}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.row}>
            <Text style={[styles.muted, { color: colors.muted }]}>
              {tkt.ticketNumber} • {tkt.category}
            </Text>
            <Text
              style={[
                styles.status,
                {
                  backgroundColor: tkt.status === 'RESOLVED' ? colors.greenBg : colors.blueBg,
                  color: tkt.status === 'RESOLVED' ? colors.greenFg : colors.blueFg,
                },
              ]}
            >
              {tkt.status}
            </Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{tkt.subject}</Text>
          <Text style={{ color: colors.textSecondary }}>{tkt.description}</Text>

          {tkt.comments.map((c) => (
            <Text
              key={c.id}
              style={[styles.comment, { backgroundColor: colors.subtle, color: colors.textSecondary }]}
            >
              {c.authorName}: {c.message}
            </Text>
          ))}

          <View style={styles.row}>
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: colors.subtle,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              value={replyByTicket[tkt.id] ?? ''}
              onChangeText={(val) =>
                setReplyByTicket((prev) => ({ ...prev, [tkt.id]: val }))
              }
              placeholder="Write a comment..."
              placeholderTextColor={colors.muted}
            />
            <TouchableOpacity
              style={[styles.replyBtn, { backgroundColor: colors.heroBg }]}
              onPress={() => handleReply(tkt.id)}
            >
              <Text style={styles.replyBtnText}>Send</Text>
            </TouchableOpacity>
          </View>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  muted: { fontSize: 12 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  catText: { fontSize: 11, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
  },
  primaryBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  status: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  comment: { fontSize: 12, padding: 8, borderRadius: 8 },
  replyBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  replyBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  error: { padding: 10, borderRadius: 10 },
});
