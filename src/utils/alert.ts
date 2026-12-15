import { Alert, Platform } from 'react-native';

export interface AlertButton {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface WebDialogApi {
  alert?: (message?: string) => void;
  confirm?: (message?: string) => boolean;
}

function dialogText(title: string, message?: string) {
  return [title, message].filter(Boolean).join('\n\n');
}

/**
 * Кроссплатформенный Alert.
 * В react-native-web Alert.alert — пустая функция, поэтому на web используем
 * нативные window.confirm / window.alert, иначе кнопки «Выйти», «Удалить» и
 * сообщения об ошибках на web ничего не делают.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS === 'web') {
    const api = globalThis as unknown as WebDialogApi;
    const text = dialogText(title, message);

    if (buttons && buttons.length > 1) {
      const confirmButton = buttons.find((button) => button.style !== 'cancel');
      const accepted = api.confirm ? api.confirm(text) : true;
      if (accepted) confirmButton?.onPress?.();
      return;
    }

    if (api.alert) api.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }

  Alert.alert(title, message, buttons);
}
