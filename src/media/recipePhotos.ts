import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** Recipe photos live in the app's own folder: they are never uploaded and go when the app is removed. */
export function recipePhotoFolder(): Directory {
    const dir = new Directory(Paths.document, 'recipe-photos');
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    return dir;
}

/**
 * Lets the user take a photo or pick one, then keeps a copy in the app's
 * folder (the picker's own copy is in a cache the system may empty).
 * Returns null if the user cancels or refuses access.
 */
export async function pickRecipePhoto(from: 'camera' | 'library'): Promise<string | null> {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 };
    if (from === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return null;
    }
    const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return null;
    const source = new File(result.assets[0].uri);
    const target = new File(recipePhotoFolder(), `recipe-${Date.now()}.jpg`);
    source.copySync(target);
    return target.uri;
}

/** Removes a photo the app kept, if it is still there. */
export function deleteRecipePhoto(uri: string | null | undefined): void {
    if (!uri) return;
    try {
        const file = new File(uri);
        if (file.exists) file.delete();
    } catch {
        // A missing photo is not worth an error.
    }
}
