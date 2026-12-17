import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { resolveMediaUrl } from '../../api/config';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import type { User, UserPublic } from '../../types/user';

interface Props {
  user: User | UserPublic;
}

export const ProfileHeader: React.FC<Props> = ({ user }) => {
  const name = user.display_name || user.username;
  const avatar = resolveMediaUrl(user.avatar_url);
  const email = 'email' in user ? user.email : null;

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
      <Text style={styles.username}>@{user.username}</Text>
      {!!email && <Text style={styles.email}>{email}</Text>}
      {!!user.bio && <Text style={styles.bio}>{user.bio}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: spacing.lg },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: '#fff', fontSize: 36, fontWeight: '700' },
  name: { color: colors.text, fontSize: 22, fontWeight: '700', marginTop: spacing.md },
  username: { color: colors.primary, fontSize: 14, marginTop: 2 },
  email: { color: colors.textMuted, fontSize: 14, marginTop: 2 },
  bio: { color: colors.text, fontSize: 15, textAlign: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.lg },
});
