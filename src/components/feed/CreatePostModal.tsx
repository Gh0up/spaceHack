import React, { useState } from 'react';
import {
    Modal, View, Text, TextInput, Pressable, StyleSheet,
    ActivityIndicator, Image as RNImage, KeyboardAvoidingView, Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../../constants/colors';
import { spacing } from '../../constants/spacing';
import { getErrorMessage } from '../../api/errors';
import { showAlert } from '../../utils/alert';
import { useFeedStore } from '../../store/useFeedStore';
import type { PickedImage } from '../../types';

interface Props {
    visible: boolean;
    onClose: () => void;
}

export function CreatePostModal({ visible, onClose }: Props) {
    const createPost = useFeedStore((s) => s.createPost);
    const [text, setText] = useState('');
    const [image, setImage] = useState<PickedImage | null>(null);
    const [busy, setBusy] = useState(false);

    const pickImage = async () => {
        if (Platform.OS !== 'web') {
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) {
                showAlert('Нет доступа', 'Разреши доступ к галерее');
                return;
            }
        }
        const res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'], // только 1 фото
            allowsMultipleSelection: false,
            quality: 0.7,
            preferredAssetRepresentationMode:
                ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
        });
        const asset = res.canceled ? undefined : res.assets?.[0];
        if (asset) {
            setImage({
                uri: asset.uri,
                mimeType: asset.mimeType,
                fileName: asset.fileName,
                fileSize: asset.fileSize,
            });
        }
    };

    const reset = () => {
        setText('');
        setImage(null);
        setBusy(false);
    };

    const submit = async () => {
        if (!text.trim() && !image) {
            showAlert('Пустой пост', 'Добавь текст или фото');
            return;
        }
        setBusy(true);
        try {
            await createPost(text.trim() || undefined, image ?? undefined);
            reset();
            onClose();
        } catch (e) {
            showAlert('Ошибка', getErrorMessage(e, 'Не удалось опубликовать'));
            setBusy(false);
        }
    };

    const close = () => {
        if (busy) return;
        reset();
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
            <KeyboardAvoidingView
                style={s.overlay}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <View style={s.sheet}>
                    <View style={s.row}>
                        <Text style={s.title}>Новый пост</Text>
                        <Pressable onPress={close} disabled={busy}>
                            <Text style={s.cancel}>Отмена</Text>
                        </Pressable>
                    </View>

                    <TextInput
                        style={s.input}
                        placeholder="Что нового?"
                        placeholderTextColor={colors.textMuted}
                        multiline
                        value={text}
                        onChangeText={setText}
                        editable={!busy}
                        maxLength={2000}
                    />

                    {image && (
                        <View style={s.previewWrap}>
                            <RNImage source={{ uri: image.uri }} style={s.preview} />
                            <Pressable style={s.removeBtn} onPress={() => setImage(null)} disabled={busy}>
                                <Text style={s.removeText}>✕</Text>
                            </Pressable>
                        </View>
                    )}

                    <View style={s.footer}>
                        <Pressable onPress={pickImage} style={s.pickBtn} disabled={busy}>
                            <Text style={s.pickText}>+ Фото</Text>
                        </Pressable>

                        <Pressable
                            onPress={submit}
                            style={[s.publishBtn, busy && { opacity: 0.6 }]}
                            disabled={busy}
                        >
                            {busy
                                ? <ActivityIndicator color="#fff" />
                                : <Text style={s.publishText}>Опубликовать</Text>}
                        </Pressable>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.xl, gap: spacing.md },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    title: { color: colors.text, fontSize: 18, fontWeight: '700' },
    cancel: { color: colors.textMuted, fontSize: 15 },
    input: { backgroundColor: colors.bg, color: colors.text, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: spacing.md, minHeight: 100, textAlignVertical: 'top' },
    previewWrap: { position: 'relative' },
    preview: { width: '100%', height: 180, borderRadius: 12 },
    removeBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    removeText: { color: '#fff', fontSize: 14 },
    footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
    pickBtn: { borderWidth: 1, borderColor: colors.primary, paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: 10 },
    pickText: { color: colors.primary, fontWeight: '600' },
    publishBtn: { backgroundColor: colors.primary, paddingHorizontal: spacing.xl, paddingVertical: 12, borderRadius: 10, minWidth: 130, alignItems: 'center' },
    publishText: { color: '#fff', fontWeight: '700' },
});