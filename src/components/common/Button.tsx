import { Pressable, Text, StyleSheet, PressableProps } from 'react-native';
import { colors } from '../../constants/colors';

interface Props extends PressableProps { label: string; variant?: 'primary' | 'ghost' | 'danger' }

export function Button({ label, variant = 'primary', style, ...rest }: Props) {
    const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
    return (
        <Pressable {...rest} style={[s.base, { backgroundColor: bg }, variant === 'ghost' && s.ghost, style as any]}>
            <Text style={[s.text, variant === 'ghost' && { color: colors.primary }]}>{label}</Text>
        </Pressable>
    );
}

const s = StyleSheet.create({
    base: { padding: 14, borderRadius: 12, alignItems: 'center' },
    ghost: { borderWidth: 1, borderColor: colors.primary },
    text: { color: '#fff', fontWeight: '600', fontSize: 16 },
});