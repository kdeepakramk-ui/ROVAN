import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { DemoAccountInfo } from '@jit-campus/shared';
import { extractErrorMessage, mobileApi } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('aravind.it@jeppiaarinstitute.org');
  const [password, setPassword] = useState('jit@2026');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mobileApi
      .getDemoAccounts()
      .then(setDemoAccounts)
      .catch(() => {
        // Offline fallback
      });
  }, []);

  const handleLogin = async (targetEmail: string, targetPassword: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await signIn(targetEmail, targetPassword);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Text style={styles.brand}>JIT Campus Suite</Text>
        <Text style={styles.subtitle}>
          Jeppiaar Institute of Technology • Unofficial HRMS & Portal
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sign In</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}

        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="Official Email"
        />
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
          onPress={() => handleLogin(email, password)}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign In with JWT</Text>
          )}
        </TouchableOpacity>
      </View>

      {demoAccounts.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quick Demo Accounts</Text>
          {demoAccounts.map((acc) => (
            <TouchableOpacity
              key={acc.email}
              style={styles.demoBtn}
              onPress={() => handleLogin(acc.email, acc.password)}
            >
              <Text style={styles.demoName}>
                {acc.name} ({acc.department})
              </Text>
              <Text style={styles.demoRole}>{acc.role}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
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
  demoBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  demoName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  demoRole: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e40af',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
});
