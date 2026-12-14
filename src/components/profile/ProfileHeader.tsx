import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { User } from '../../types/user';

interface Props {
  user: User;
  showStats?: boolean;
}

export const ProfileHeader: React.FC<Props> = ({ user, showStats = true }) => {
  const name = user.displayName ?? user.name ?? user.username ?? user.email;
  const avatar = user.avatarUrl ?? undefined;

  return (
    <View style={styles.container}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.avatar} contentFit="cover" />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.avatarLetter}>{name?.[0]?.toUpperCase() ?? '?'}</Text>
        </View>
      )}

      <Text style={styles.name}>{name}</Text>
      <Text style={styles.email}>{user.email}</Text>
      {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}

      {showStats && (
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.friendsCount ?? 0}</Text>
            <Text style={styles.statLabel}>Друзья</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.postsCount ?? 0}</Text>
            <Text style={styles.statLabel}>Посты</Text>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: spacing.lg },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: '#fff', fontSize: 36, fontWeight: '700' },
  name: { color: colors.text, fontSize: 22, fontWeight: '700', marginTop: spacing.md },
  email: { color: colors.textMuted, fontSize: 14 },
  bio: { color: colors.text, fontSize: 15, textAlign: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.lg },
  statsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.md },
  stat: { alignItems: 'center', paddingHorizontal: spacing.lg },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '700' },
  statLabel: { color: colors.textMuted, fontSize: 12 },
  divider: { width: 1, height: 32, backgroundColor: colors.border },
});