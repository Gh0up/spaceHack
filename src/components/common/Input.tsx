import { TextInput, TextInputProps, StyleSheet } from 'react-native';
import { colors } from '../../constants/colors';

export function Input(props: TextInputProps) {
    return <TextInput placeholderTextColor={colors.textMuted} {...props} style={[s.input, props.style]} />;
}
const s = StyleSheet.create({
    input: { backgroundColor: colors.surface, color: colors.text, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
});