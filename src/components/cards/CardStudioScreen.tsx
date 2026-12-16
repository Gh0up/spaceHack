import { useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import ViewShot, { captureRef, type ViewShotRef } from 'react-native-view-shot';
import { PageHeader, Screen } from '../ui/Screen';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Field } from '../ui/Field';
import { Notice } from '../ui/Notice';
import { Range } from '../ui/Range';
import { CardView } from './CardView';
import {
  CARD_ACCENTS,
  CARD_FORMATS,
  CARD_LAYOUTS,
  CARD_PLANETS,
  CARD_TEMPLATES,
  PHOTO_MODES,
  defaultDesign,
  randomDesign,
  type CardDesign,
} from '../../logic/cardTemplates';
import { useFeedStore } from '../../store/useFeedStore';
import { useAuthStore } from '../../store/useAuthStore';
import { fonts, palette, radius, spacing } from '../../theme/tokens';
import type { Post } from '../../types';

const DEFAULT_QUOTE = 'Один кадр, одна строка — и воспоминание остаётся.';

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function StudioGroup({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <View style={[s.group, open && s.groupOpen]}>
      <Pressable onPress={onToggle} style={s.groupHead} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.legend}>{title}</Text>
          <Text style={s.groupSummary} numberOfLines={1}>{summary}</Text>
        </View>
        <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={palette.inkFaint} />
      </Pressable>
      {open ? <View style={s.groupBody}>{children}</View> : null}
    </View>
  );
}

/** Генератор карточек: превью — тот же вид, что уходит в пост и в галерею. */
export function CardStudioScreen() {
  const router = useRouter();
  const { width: screenWidth } = useWindowDimensions();
  const createPost = useFeedStore((state) => state.createPost);
  const user = useAuthStore((state) => state.user);

  const [design, setDesign] = useState<CardDesign>(() => defaultDesign(CARD_TEMPLATES[0]));
  const [name, setName] = useState(user?.display_name || user?.username || 'Захар Дучкофф');
  const [quote, setQuote] = useState(DEFAULT_QUOTE);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState<Post | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState({ style: true, photo: false, text: false, details: false });

  const shotRef = useRef<ViewShotRef>(null);
  const previewWidth = Math.min(screenWidth - spacing.lg * 2, 360);
  const ratio = CARD_FORMATS.find((item) => item.key === design.format)?.ratio ?? 1.25;
  const previewHeight = previewWidth * ratio;

  const dragStart = useRef<{ pageX: number; pageY: number; x: number; y: number } | null>(null);

  const patch = (update: Partial<CardDesign>) => {
    setDesign((previous) => ({ ...previous, ...update }));
    setPublished(null);
  };

  /** Текст тянется пальцем прямо по превью. */
  const textHandlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: (event: GestureResponderEvent) => {
      dragStart.current = {
        pageX: event.nativeEvent.pageX,
        pageY: event.nativeEvent.pageY,
        x: design.textX,
        y: design.textY,
      };
    },
    onResponderMove: (event: GestureResponderEvent) => {
      const start = dragStart.current;
      if (!start) return;
      patch({
        textX: clamp(
          start.x + (event.nativeEvent.pageX - start.pageX) / Math.max(previewWidth, 1),
          -0.24,
          0.24,
        ),
        textY: clamp(
          start.y + (event.nativeEvent.pageY - start.pageY) / Math.max(previewHeight, 1),
          -0.3,
          0.18,
        ),
      });
    },
    onResponderRelease: () => {
      dragStart.current = null;
    },
    onResponderTerminate: () => {
      dragStart.current = null;
    },
  };

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Нет доступа', 'Разрешите доступ к галерее в настройках телефона.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.9,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    const asset = result.canceled ? undefined : result.assets?.[0];
    if (!asset) return;
    if (asset.fileSize && asset.fileSize > 12 * 1024 * 1024) {
      setPhotoError('Файл больше 12 МБ.');
      return;
    }
    setPhotoError(null);
    setPhotoUri(asset.uri);
    patch({ photoMode: 'cover' });
  };

  const removePhoto = () => {
    setPhotoUri(null);
    patch({ photoMode: 'off' });
  };

  const capture = async (format: 'jpg' | 'png') => {
    if (!shotRef.current) throw new Error('Превью ещё не готово');
    // Без width/height снимок берётся в нативных пикселях устройства (~1080 px).
    return captureRef(shotRef, {
      format,
      quality: 0.92,
      result: 'tmpfile',
    });
  };

  const publish = async () => {
    if (publishing) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const uri = await capture('jpg');
      const post = await createPost(quote.trim() || DEFAULT_QUOTE, {
        uri,
        fileName: `spacehack-${user?.username || 'card'}.jpg`,
        mimeType: 'image/jpeg',
      });
      setPublished(post);
    } catch (error) {
      setPublishError(
        error instanceof Error
          ? error.message
          : 'Не удалось выложить карточку. Попробуйте ещё раз.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSavedMessage(null);
    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) {
        Alert.alert('Нет доступа', 'Разрешите сохранять фото в галерею.');
        return;
      }
      const uri = await capture('png');
      await MediaLibrary.Asset.create(uri);
      setSavedMessage('Карточка сохранена в галерею.');
    } catch {
      Alert.alert('Не получилось', 'Не удалось сохранить карточку в галерею.');
    } finally {
      setSaving(false);
    }
  };

  const chooseTemplate = (id: string) => {
    const template = CARD_TEMPLATES.find((item) => item.id === id) ?? CARD_TEMPLATES[0];
    patch({ template, accent: template.accent, planet: template.planet });
  };

  const another = () => {
    setDesign((previous) => randomDesign(previous));
    setPublished(null);
  };

  const reset = () => {
    setDesign(defaultDesign(CARD_TEMPLATES[0]));
    setName(user?.display_name || user?.username || 'Захар Дучкофф');
    setQuote(DEFAULT_QUOTE);
    setPhotoUri(null);
    setPublished(null);
    setSavedMessage(null);
  };

  const photoBackground = Boolean(photoUri) && design.photoMode === 'cover';
  const summary = {
    style: photoBackground
      ? `своё фото · ${CARD_FORMATS.find((item) => item.key === design.format)?.hint}`
      : `${design.template.name} · ${CARD_FORMATS.find((item) => item.key === design.format)?.hint}`,
    photo: photoUri ? PHOTO_MODES.find((item) => item.key === design.photoMode)?.label ?? 'кадр' : 'кадр не приложен',
    text: name.trim() || 'Без имени',
    details: `${design.planet === 'none' ? 'без планеты' : design.planet === 'left' ? 'слева' : 'справа'} · затемнение ${design.veil}`,
  };

  const actions = (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Button title="Выложить" icon="send" onPress={() => void publish()} loading={publishing} />
      <Button
        title="PNG"
        icon="download-outline"
        variant="ghost"
        onPress={() => void save()}
        loading={saving}
      />
    </View>
  );

  return (
    <Screen scroll>
      <PageHeader
        title="Генератор карточек"
        eyebrow="воспоминание"
        lead="Соберите карточку и выложите её в ленту — пост появится и в профиле."
      />
      <View style={s.actions}>{actions}</View>

      {published ? (
        <Notice tone="success" title="Карточка в ленте">
          Пост уже виден в ленте и на вашей странице.
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
            <Button title="Открыть ленту" size="sm" icon="planet-outline" onPress={() => router.push('/(tabs)/feed')} />
            <Button title="В профиль" size="sm" variant="ghost" onPress={() => router.push('/(tabs)/profile')} />
          </View>
        </Notice>
      ) : null}

      {publishError ? (
        <Notice tone="danger" title="Не выложилось">
          {publishError}
        </Notice>
      ) : null}

      {savedMessage ? (
        <Notice tone="success">{savedMessage}</Notice>
      ) : null}

      <View style={s.preview}>
        <ViewShot ref={shotRef} options={{ format: 'jpg', quality: 0.92 }} style={{ borderRadius: 18 }}>
          <CardView
            design={design}
            name={name}
            quote={quote}
            photoUri={photoUri}
            width={previewWidth}
            textHandlers={textHandlers}
          />
        </ViewShot>
        <Text style={s.previewNote}>
          Превью — тот же файл, что уйдёт в пост и в галерею. Имя можно перетащить пальцем.
        </Text>
      </View>

      <StudioGroup
        title="Шаблон и формат"
        summary={summary.style}
        open={openGroups.style}
        onToggle={() => setOpenGroups((state) => ({ ...state, style: !state.style }))}
      >
        <View style={s.sourceRow}>
          <Pressable
            onPress={() => patch({ photoMode: 'off' })}
            style={[s.source, !photoBackground && s.sourceActive]}
            accessibilityRole="radio"
            accessibilityState={{ checked: !photoBackground }}
          >
            <View style={[s.sourceSwatch, { backgroundColor: design.template.colors[1] }]} />
            <Text style={[s.sourceLabel, !photoBackground && s.sourceLabelActive]}>Шаблон</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (photoUri) patch({ photoMode: 'cover' });
              else void pickPhoto();
            }}
            style={[s.source, photoBackground && s.sourceActive]}
            accessibilityRole="radio"
            accessibilityState={{ checked: photoBackground }}
          >
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={s.sourceSwatch} contentFit="cover" />
            ) : (
              <Ionicons name="image-outline" size={16} color={palette.inkMuted} />
            )}
            <Text style={[s.sourceLabel, photoBackground && s.sourceLabelActive]}>Своё фото</Text>
          </Pressable>
        </View>

        {!photoBackground ? (
          <View style={s.templates}>
            {CARD_TEMPLATES.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => chooseTemplate(item.id)}
                style={[s.template, item.id === design.template.id && s.templateActive]}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    overflow: 'hidden',
                    backgroundColor: item.colors[0],
                  }}
                >
                  <View
                    style={{ flex: 1, backgroundColor: item.colors[1], opacity: 0.75 }}
                  />
                  <View
                    style={{
                      position: 'absolute',
                      right: 5,
                      bottom: 5,
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      backgroundColor: item.accent,
                    }}
                  />
                </View>
                <Text style={[s.templateName, item.id === design.template.id && s.templateNameActive]} numberOfLines={1}>
                  {item.name}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={s.photoRow}>
            <Image source={{ uri: photoUri ?? undefined }} style={s.photoThumb} contentFit="cover" />
            <Text style={s.hint}>
              Фон — ваше фото. Шаблон задаёт только цвет акцента для текста.
            </Text>
            <Pressable onPress={() => patch({ photoMode: 'off' })}>
              <Text style={s.inlineAction}>Вернуть сцену шаблона</Text>
            </Pressable>
          </View>
        )}

        <View style={s.chipWrap}>
          {CARD_FORMATS.map((item) => (
            <Chip
              key={item.key}
              label={`${item.label} · ${item.hint.replace(' × ', '×')}`}
              active={design.format === item.key}
              onPress={() => patch({ format: item.key })}
            />
          ))}
        </View>
        <Pressable onPress={another} style={s.inlineRow}>
          <Ionicons name="sparkles-outline" size={15} color={palette.cyan} />
          <Text style={s.inlineAction}>Другой вариант</Text>
        </Pressable>
      </StudioGroup>

      <StudioGroup
        title="Кадр"
        summary={summary.photo}
        open={openGroups.photo}
        onToggle={() => setOpenGroups((state) => ({ ...state, photo: !state.photo }))}
      >
        <View style={s.photoRow}>
          <Button
            title={photoUri ? 'Из галереи' : 'Приложить фото'}
            size="sm"
            variant="ghost"
            icon="image-outline"
            onPress={() => void pickPhoto()}
          />
          {photoUri ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Image source={{ uri: photoUri }} style={s.photoThumb} contentFit="cover" />
              <Pressable onPress={removePhoto}>
                <Text style={[s.inlineAction, { color: palette.danger }]}>Убрать</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={[s.hint, { flex: 1 }]}>JPG или PNG до 12 МБ.</Text>
          )}
        </View>
        {photoError ? <Text style={s.error}>{photoError}</Text> : null}

        <View style={s.chipWrap}>
          {PHOTO_MODES.map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              active={design.photoMode === item.key}
              onPress={() => patch({ photoMode: item.key })}
            />
          ))}
        </View>
        <Text style={s.hint}>
          Сейчас: {PHOTO_MODES.find((item) => item.key === design.photoMode)?.hint}.
        </Text>

        <Range
          label="Приближение кадра"
          value={Math.round(design.photoZoom * 100)}
          min={100}
          max={180}
          step={5}
          disabled={!photoUri || design.photoMode === 'off'}
          onChange={(value) => patch({ photoZoom: value / 100 })}
        />
        <Range
          label="Фокус кадра по вертикали"
          value={design.photoShift}
          min={0}
          max={100}
          disabled={!photoUri || design.photoMode === 'off'}
          onChange={(value) => patch({ photoShift: value })}
        />
      </StudioGroup>

      <StudioGroup
        title="Текст и раскладка"
        summary={summary.text}
        open={openGroups.text}
        onToggle={() => setOpenGroups((state) => ({ ...state, text: !state.text }))}
      >
        <View style={s.chipWrap}>
          {CARD_LAYOUTS.map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              active={design.layout === item.key}
              onPress={() => patch({ layout: item.key })}
            />
          ))}
        </View>
        <Text style={s.hint}>
          Раскладка: {CARD_LAYOUTS.find((item) => item.key === design.layout)?.hint}.
        </Text>
        {design.textX !== 0 || design.textY !== 0 ? (
          <Pressable onPress={() => patch({ textX: 0, textY: 0 })} style={s.inlineRow}>
            <Ionicons name="refresh" size={14} color={palette.cyan} />
            <Text style={s.inlineAction}>Вернуть текст на место</Text>
          </Pressable>
        ) : null}

        <Field
          label="Имя"
          value={name}
          onChangeText={(value) => {
            setName(value.slice(0, 32));
            setPublished(null);
          }}
          maxLength={32}
          placeholder="Как подписать карточку"
          right={`${name.length} / 32`}
        />
        <Field
          label="Подпись"
          value={quote}
          onChangeText={(value) => {
            setQuote(value.slice(0, 140));
            setPublished(null);
          }}
          maxLength={140}
          multiline
          placeholder="Одна-две строки, которые хочется сохранить"
          right={`${quote.length} / 140`}
        />
      </StudioGroup>

      <StudioGroup
        title="Акцент и планета"
        summary={summary.details}
        open={openGroups.details}
        onToggle={() => setOpenGroups((state) => ({ ...state, details: !state.details }))}
      >
        <View style={s.accents}>
          {CARD_ACCENTS.map((color) => (
            <Pressable
              key={color}
              onPress={() => patch({ accent: color })}
              accessibilityLabel={`Акцент ${color}`}
              style={[
                s.accent,
                { backgroundColor: color },
                design.accent.toLowerCase() === color.toLowerCase() && s.accentActive,
              ]}
            />
          ))}
        </View>

        {photoBackground ? (
          <Text style={s.hint}>Планета скрыта: фон карточки — ваше фото.</Text>
        ) : (
          <>
            <View style={s.chipWrap}>
              {CARD_PLANETS.map((item) => (
                <Chip
                  key={item.key}
                  label={item.label}
                  active={design.planet === item.key}
                  onPress={() => patch({ planet: item.key })}
                />
              ))}
            </View>
            <Range
              label="Размер планеты"
              value={Math.round(design.planetScale * 100)}
              min={60}
              max={140}
              step={5}
              disabled={design.planet === 'none' || design.template.flat}
              onChange={(value) => patch({ planetScale: value / 100 })}
            />
          </>
        )}
        <Range
          label="Затемнение под текст"
          value={design.veil}
          min={0}
          max={95}
          onChange={(value) => patch({ veil: value })}
        />

        <View style={s.chipWrap}>
          <Chip label="Логотип" active={design.showLogo} onPress={() => patch({ showLogo: !design.showLogo })} />
          <Chip label="Подпись" active={design.showQuote} onPress={() => patch({ showQuote: !design.showQuote })} />
          <Chip label="Обводка" active={design.showFrame} onPress={() => patch({ showFrame: !design.showFrame })} />
        </View>
      </StudioGroup>

      <View style={s.footer}>
        <Button title="Сбросить всё" size="sm" variant="quiet" onPress={reset} />
        <Text style={s.footerNote}>
          «Выложить» публикует карточку как пост. «Другой вариант» подберёт новый шаблон,
          сохранив имя и подпись.
        </Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'flex-start' },
  preview: { alignItems: 'center', gap: spacing.sm },
  previewNote: {
    color: palette.inkFaint,
    fontFamily: fonts.body,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
  group: {
    borderWidth: 1,
    borderColor: palette.line,
    borderRadius: radius.tile,
    backgroundColor: 'rgba(18, 12, 46, 0.72)',
    overflow: 'hidden',
  },
  groupOpen: { borderColor: palette.lineStrong },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md + 2,
  },
  legend: {
    color: palette.inkDim,
    fontFamily: fonts.display,
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  groupSummary: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 11.5 },
  groupBody: {
    paddingHorizontal: spacing.md + 2,
    paddingBottom: spacing.md + 2,
    gap: spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.line,
    paddingTop: spacing.md,
  },
  sourceRow: { flexDirection: 'row', gap: spacing.sm },
  source: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: 8,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: palette.line,
    backgroundColor: 'rgba(7, 4, 28, 0.5)',
  },
  sourceActive: { borderColor: palette.lineCyan, backgroundColor: 'rgba(99, 230, 255, 0.08)' },
  sourceSwatch: { width: 30, height: 30, borderRadius: 8 },
  sourceLabel: { color: palette.inkMuted, fontFamily: fonts.medium, fontSize: 12 },
  sourceLabelActive: { color: palette.ink },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  template: {
    width: 72,
    alignItems: 'center',
    gap: 5,
    padding: 6,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: palette.line,
  },
  templateActive: { borderColor: palette.lineCyan, backgroundColor: 'rgba(99, 230, 255, 0.08)' },
  templateName: { color: palette.inkMuted, fontFamily: fonts.body, fontSize: 10 },
  templateNameActive: { color: palette.cyan },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  photoThumb: { width: 52, height: 52, borderRadius: 10 },
  hint: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 17 },
  error: { color: palette.danger, fontFamily: fonts.body, fontSize: 11.5 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inlineAction: { color: palette.cyan, fontFamily: fonts.medium, fontSize: 12 },
  accents: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  accent: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  accentActive: { borderColor: '#FFFFFF' },
  footer: { gap: spacing.md, paddingTop: spacing.sm },
  footerNote: { color: palette.inkFaint, fontFamily: fonts.body, fontSize: 11.5, lineHeight: 17 },
});
