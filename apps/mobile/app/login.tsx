import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { DEPARTMENTS, Department } from '@jit-campus/shared';
import { extractErrorMessage } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';

export default function LoginScreen() {
  const { signIn, register } = useAuth();
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState<Department>('IT');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await signIn(rollNumber, password);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await register({
        rollNumber,
        password,
        name,
        department,
        role: 'STUDENT',
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.brand}>JIT Campus+</Text>
        <Text style={styles.subtitle}>
          Jeppiaar Institute of Technology • Real Portal Companion
        </Text>
      </View>

      <View style={styles.modeRow}>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'LOGIN' && styles.modeBtnActive]}
          onPress={() => setMode('LOGIN')}
        >
          <Text style={[styles.modeText, mode === 'LOGIN' && styles.modeTextActive]}>Sign In</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeBtn, mode === 'REGISTER' && styles.modeBtnActive]}
          onPress={() => setMode('REGISTER')}
        >
          <Text style={[styles.modeText, mode === 'REGISTER' && styles.modeTextActive]}>
            Create Account
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {mode === 'LOGIN' ? 'Sign In with Roll No' : 'Create Student Account'}
        </Text>
        {error && <Text style={styles.errorText}>{error}</Text>}

        <TextInput
          style={styles.input}
          value={rollNumber}
          onChangeText={setRollNumber}
          autoCapitalize="characters"
          placeholder="Roll No (e.g. 22IT014)"
        />

        {mode === 'REGISTER' && (
          <>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Full Name"
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
              {DEPARTMENTS.map((dept) => (
                <TouchableOpacity
                  key={dept}
                  style={[styles.deptChip, department === dept && styles.deptChipActive]}
                  onPress={() => setDepartment(dept)}
                >
                  <Text
                    style={[styles.deptText, department === dept && styles.deptTextActive]}
                  >
                    {dept}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Password"
        />

        <TouchableOpacity
          style={styles.primaryBtn}
          disabled={submitting}
          onPress={mode === 'LOGIN' ? handleLogin : handleRegister}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryBtnText}>
              {mode === 'LOGIN' ? 'Sign In' : 'Create Account'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    gap: 16,
  },
  hero: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 20,
  },
  brand: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: '#cbd5e1',
    fontSize: 13,
    marginTop: 4,
  },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
  },
  modeBtnActive: { backgroundColor: '#0f766e' },
  modeText: { fontWeight: '700', color: '#334155', fontSize: 13 },
  modeTextActive: { color: '#ffffff' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    backgroundColor: '#ffffff',
  },
  deptChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 6,
  },
  deptChipActive: { backgroundColor: '#0f766e', borderColor: '#0f766e' },
  deptText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  deptTextActive: { color: '#ffffff' },
  primaryBtn: {
    backgroundColor: '#0f766e',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  errorText: {
    color: '#b91c1c',
    backgroundColor: '#fef2f2',
    padding: 8,
    borderRadius: 6,
    fontSize: 13,
  },
});
