import { useEffect, useState } from 'react';
/* eslint-disable react-hooks/set-state-in-effect -- форма сбрасывается при открытии листа */
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Field } from '../ui/Field';
import { Notice } from '../ui/Notice';
import { Range } from '../ui/Range';
import { Sheet } from '../ui/Sheet';
import { usersApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/errors';
import { useAuthStore } from '../../store/useAuthStore';
import { usePrefsStore, type CoverPrefs } from '../../store/usePrefsStore';
import { CITIES } from '../../logic/demoPeople';
import {
  CARD_ACCENTS,
  CARD_PLANETS,
  CARD_TEMPLATES,
} from '../../logic/cardTemplates';
import { fonts, palette, radius, spacing } from '../../theme/tokens';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

/** Редактор профиля: имя, город, био, аватар и обложка (шаблон или своё фото). */
export function EditProfileModal({ visible, onClose, onSaved }: Props) {
  const user = useAuthStore((state) => state.user);
  const isDemo = useAuthStore((state) => state.isDemo);
  const setUser = useAuthStore((state) => state.setUser);
  const savedCover = usePrefsStore((state) => state.cover);
  const savedCity = usePrefsStore((state) => state.city);
  const localAvatar = usePrefsStore((state) => state.localAvatar);
  const patchCover = usePrefsStore((state) => state.patchCover);
  const setCity = usePrefsStore((state) => state.setCity);
  const setLocalAvatar = usePrefsStore((state) => state.setLocalAvatar);

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCityValue] = useState<string | null>(null);
  const [cover, setCover] = useState<CoverPrefs>(savedCover);
  const [cityOpen, setCityOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(user?.display_name || user?.username || '');
    setBio(user?.bio || '');
    setCityValue(savedCity);
    setCover(savedCover);
    setCityOpen(false);
    setError(null);
  }, [visible, user, savedCity, savedCover]);

  const patch = (update: Partial<CoverPrefs>) => setCover((previous) => ({ ...previous, ...update }));

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Нет доступа', 'Разрешите доступ к галерее в настройках телефона.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.8,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    return result.canceled ? undefined : result.assets?.[0];
  };

  const changeAvatar = async () => {
    const asset = await pickImage();
    if (!asset) return;
    setAvatarBusy(true);
    setError(null);
    try {
      if (isDemo) {
        setLocalAvatar(asset.uri);
      } else {
        const updated = await usersApi.uploadAvatar({
          uri: asset.uri,
          mimeType: asset.mimeType,
          fileName: asset.fileName,
          fileSize: asset.fileSize,
        });
        setUser(updated);
      }
    } catch (e) {
      setError(getErrorMessage(e, 'Не удалось загрузить аватар.'));
    } finally {
      setAvatarBusy(false);
    }
  };

  const changeCoverPhoto = async () => {
    const asset = await pickImage();
    if (!asset) return;
    patch({ mode: 'photo', photoUri: asset.uri, zoom: 1, shift: 50 });
  };

  const save = async () => {
    if (!name.trim()) {
      setError('Имя не может быть пустым.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!isDemo) {
        const updated = await usersApi.updateMe({
          display_name: name.trim(),
          bio: bio.trim() || null,
        });
        setUser(updated);
      } else if (user) {
        setUser({ ...user, display_name: name.trim(), bio: bio.trim() || null });
      }
      setCity(city);
      patchCover(cover);
      onSaved?.();
      onClose();
    } catch (e) {
      setError(getErrorMessage(e, 'Не удалось сохранить профиль.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Редактирование профиля"
      subtitle="Имя, город, о себе и оформление обложки."
    >
      <View style={s.avatarRow}>
        <Avatar
          name={name || user?.username || 'Я'}
          username={user?.username}
          uri={localAvatar || user?.avatar_url}
          size={64}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Button
            title={avatarBusy ? 'Загружаем…' : 'Заменить аватар'}
            size="sm"
            variant="ghost"
            icon="image-outline"
            onPress={() => void changeAvatar()}
            loading={avatarBusy}
          />
          <Text style={s.hint}>
            {isDemo ? 'Демо: фото останется на этом устройстве.' : 'JPG или PNG до 5 МБ.'}
          </Text>
        </View>
      </View>

      <Field label="Имя" value={name} onChangeText={setName} maxLength={60} placeholder="Как вас зовут" />

      <View style={{ gap: 6 }}>
        <Text style={s.label}>Город</Text>
        <Pressable onPress={() => setCityOpen((value) => !value)} style={s.select}>
          <Ionicons name="location-outline" size={16} color={palette.inkMuted} />
          <Text style={s.selectText}>{city || 'Не указан'}</Text>
          <Ionicons name={cityOpen ? 'chevron-up' : 'chevron-down'} size={15} color={palette.inkFaint} />
        </Pressable>
        {cityOpen ? (
          <ScrollView style={s.cityList} nestedScrollEnabled showsVerticalScrollIndicator={false}>
            <View style={s.cityWrap}>
              <Chip label="Не указан" active={!city} onPress={() => { setCityValue(null); setCityOpen(false); }} />
              {CITIES.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  active={city === item}
                  onPress={() => { setCityValue(item); setCityOpen(false); }}
                />
              ))}
            </View>
          </ScrollView>
        ) : null}
      </View>

      <Field
        label="О себе"
        value={bio}
        onChangeText={(value) => setBio(value.slice(0, 160))}
        multiline
        maxLength={160}
        right={`${bio.length} / 160`}
        placeholder="Пара строк о себе"
      />

      <View style={s.section}>
        <Text style={s.sectionTitle}>Оформление обложки</Text>

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Источник</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Chip label="Шаблон" active={cover.mode === 'template'} onPress={() => patch({ mode: 'template' })} />
            <Chip
              label={cover.photoUri ? 'Своё фото' : 'Загрузить фото'}
              active={cover.mode === 'photo'}
              onPress={() => {
                if (cover.photoUri) patch({ mode: 'photo' });
                else void changeCoverPhoto();
              }}
            />
          </View>
        </View>

        {cover.mode === 'photo' && cover.photoUri ? (
          <View style={{ gap: spacing.md }}>
            <View style={s.cropFrame}>
              <Image
                source={{ uri: cover.photoUri }}
                style={{
                  width: '100%',
                  height: '100%',
                  transform: [
                    { scale: cover.zoom },
                    { translateY: ((cover.shift - 50) / 100) * 120 },
                  ],
                }}
                contentFit="cover"
              />
            </View>
            <Range
              label={`Приближение · ${Math.round(cover.zoom * 100)}%`}
              value={Math.round(cover.zoom * 100)}
              min={100}
              max={250}
              step={5}
              onChange={(value) => patch({ zoom: value / 100 })}
            />
            <Range
              label="Сдвиг по вертикали"
              value={cover.shift}
              min={0}
              max={100}
              onChange={(value) => patch({ shift: value })}
            />
            <Pressable onPress={() => void changeCoverPhoto()}>
              <Text style={s.link}>Выбрать другое фото</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Шаблон</Text>
          <View style={s.swatches}>
            {CARD_TEMPLATES.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => patch({ templateId: item.id })}
                accessibilityLabel={`Обложка «${item.name}»`}
                style={[s.swatch, cover.templateId === item.id && s.swatchActive]}
              >
                <View style={{ flex: 1, backgroundColor: item.colors[0] }} />
                <View style={{ flex: 1, backgroundColor: item.colors[1] }} />
                <View style={{ flex: 1, backgroundColor: item.colors[2] }} />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Акцент</Text>
          <View style={s.accents}>
            {CARD_ACCENTS.map((color) => (
              <Pressable
                key={color}
                onPress={() => patch({ accent: color })}
                style={[
                  s.accent,
                  { backgroundColor: color },
                  cover.accent.toLowerCase() === color.toLowerCase() && s.accentActive,
                ]}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Планета</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {CARD_PLANETS.map((item) => (
              <Chip
                key={item.key}
                label={item.label}
                active={cover.planet === item.key}
                onPress={() => patch({ planet: item.key })}
              />
            ))}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={s.label}>Высота обложки</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Chip label="Компакт" active={cover.size === 'compact'} onPress={() => patch({ size: 'compact' })} />
            <Chip label="Обычная" active={cover.size === 'regular'} onPress={() => patch({ size: 'regular' })} />
            <Chip label="Высокая" active={cover.size === 'tall'} onPress={() => patch({ size: 'tall' })} />
          </View>
        </View>
      </View>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      <View style={s.actions}>
        <Button title="Сохранить" size="sm" onPress={() => void save()} loading={busy} />
        <Button title="Отмена" size="sm" variant="quiet" onPress={onClose} disabled={busy} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 10.5, lineHeight: 15 },
  label: { color: palette.inkDim, fontFamily: fonts.medium, fontSize: 12 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(7, 4, 28, 0.6)',
  },
  selectText: { flex: 1, color: palette.ink, fontFamily: fonts.body, fontSize: 14 },
  cityList: { maxHeight: 190 },
  cityWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: 4 },
  section: {
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.line,
  },
  sectionTitle: {
    color: palette.inkDim,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  cropFrame: {
    height: 132,
    borderRadius: radius.field,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: palette.deep,
  },
  link: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 11.5 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatch: {
    width: 46,
    height: 46,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: { borderColor: palette.cyan },
  accents: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  accent: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  accentActive: { borderColor: '#FFFFFF' },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm },
});
