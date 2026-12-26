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
import { Ionicons } from '@expo/vector-icons';
import { extractErrorMessage } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/theme/ThemeContext';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { mode, colors, toggleTheme } = useTheme();
  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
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

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={[styles.hero, { backgroundColor: colors.heroBg }]}>
        <View style={styles.heroTopRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>JIT CAMPUS+</Text>
          </View>
          <TouchableOpacity style={styles.themePill} onPress={toggleTheme}>
            <Ionicons
              name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
              size={15}
              color="#ffffff"
            />
            <Text style={styles.themePillText}>{mode === 'dark' ? 'Light' : 'Dark'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.brand}>Student Portal Workspace</Text>
        <Text style={[styles.subtitle, { color: colors.heroSub }]}>
          Jeppiaar Institute of Technology • Live ROVAN Sync at 09:00 AM
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Sign In to Digital ID</Text>
        <Text style={[styles.helperText, { color: colors.muted }]}>
          Uses your official JIT ROVAN Roll No &amp; Password directly.
        </Text>
        {error && (
          <Text style={[styles.errorText, { backgroundColor: colors.redBg, color: colors.redFg }]}>
            {error}
          </Text>
        )}

        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
          ]}
          value={rollNumber}
          onChangeText={setRollNumber}
          autoCapitalize="characters"
          placeholder="Roll No (e.g. 210625205084)"
          placeholderTextColor={colors.muted}
        />

        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.subtle, borderColor: colors.border, color: colors.text },
          ]}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="ROVAN Password"
          placeholderTextColor={colors.muted}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          disabled={submitting}
          onPress={handleLogin}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign In &amp; Load Digital ID</Text>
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
    justifyContent: 'center',
    gap: 16,
  },
  hero: {
    borderRadius: 18,
    padding: 22,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandBadge: {
    backgroundColor: 'rgba(20, 184, 166, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  brandBadgeText: {
    color: '#5eead4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  themePillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  brand: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
  },
  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    gap: 12,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
  },
  primaryBtn: {
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  errorText: {
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
  },
});
