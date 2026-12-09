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

export default function HelpDeskScreen() {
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
    <ScrollView contentContainerStyle={styles.container}>
      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.card}>
        <Text style={styles.title}>New HR / Academic Help Desk Ticket</Text>
        <View style={styles.catRow}>
          {(['EXAM_CELL', 'ACADEMIC', 'IT_SUPPORT', 'HOSTEL_TRANSPORT'] as TicketCategory[]).map(
            (cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, category === cat && styles.catChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.catText, category === cat && styles.catTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>
        <TextInput
          style={styles.input}
          value={subject}
          onChangeText={setSubject}
          placeholder="Ticket Subject"
        />
        <TextInput
          style={styles.input}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your issue..."
          multiline
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleCreate}>
          <Text style={styles.primaryBtnText}>Submit Case</Text>
        </TouchableOpacity>
      </View>

      {tickets.map((tkt) => (
        <View key={tkt.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.muted}>
              {tkt.ticketNumber} • {tkt.category}
            </Text>
            <Text style={styles.status}>{tkt.status}</Text>
          </View>
          <Text style={styles.title}>{tkt.subject}</Text>
          <Text>{tkt.description}</Text>

          {tkt.comments.map((c) => (
            <Text key={c.id} style={styles.comment}>
              {c.authorName}: {c.message}
            </Text>
          ))}

          <View style={styles.row}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={replyByTicket[tkt.id] ?? ''}
              onChangeText={(val) =>
                setReplyByTicket((prev) => ({ ...prev, [tkt.id]: val }))
              }
              placeholder="Write a comment..."
            />
            <TouchableOpacity style={styles.replyBtn} onPress={() => handleReply(tkt.id)}>
              <Text style={styles.replyBtnText}>Send</Text>
            </TouchableOpacity>
          </View>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  muted: { fontSize: 12, color: '#64748b' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  catChipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  catText: { fontSize: 11, fontWeight: '600', color: '#334155' },
  catTextActive: { color: '#ffffff' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    backgroundColor: '#ffffff',
  },
  primaryBtn: {
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  status: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e40af',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  comment: { fontSize: 12, color: '#334155', backgroundColor: '#f1f5f9', padding: 6, borderRadius: 6 },
  replyBtn: { backgroundColor: '#0f172a', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  replyBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  error: { backgroundColor: '#fef2f2', color: '#b91c1c', padding: 10, borderRadius: 8 },
});
