import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../constants/colors';

interface Props {
  title: string;
}

export const Placeholder: React.FC<Props> = ({ title }) => (
  <View style={s.root}>
    <Text style={s.title}>{title}</Text>
    <Text style={s.sub}>Экран в разработке</Text>
  </View>
);

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '600' },
  sub: { color: colors.textMuted, fontSize: 14 },
});