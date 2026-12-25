import { create } from 'zustand';

export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
/** `cancelable` lets the back button or a tap outside close it, which then calls `onDismiss`. */
export type DialogOptions = { cancelable?: boolean; onDismiss?: () => void };
export type Dialog = { id: number; title: string; message?: string; buttons: DialogButton[]; options: DialogOptions };

/** Dialogs waiting to be answered, oldest first: `DialogHost` shows the first. */
export const useDialogs = create<{ queue: Dialog[] }>(() => ({ queue: [] }));

let lastId = 0;

/**
 * Asks or tells something in the app's own style. Same arguments as React
 * Native's `Alert.alert`, which draws Android's dialog instead: do not use that.
 */
export function showDialog(title: string, message?: string, buttons: DialogButton[] = [], options: DialogOptions = {}): void {
    useDialogs.setState(({ queue }) => ({ queue: [...queue, { id: ++lastId, title, message, buttons, options }] }));
}

/** Closes a dialog and then runs its answer, once: a second tap during the fade does nothing. */
export function closeDialog(id: number, answer?: () => void): void {
    const { queue } = useDialogs.getState();
    if (!queue.some((d) => d.id === id)) return;
    useDialogs.setState({ queue: queue.filter((d) => d.id !== id) });
    answer?.();
}
