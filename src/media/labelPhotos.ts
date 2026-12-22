import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** Enough to read the small print of a label without sending the camera's full size. */
const LONG_SIDE = 2000;

/**
 * Takes a photo of a pack to publish it on Open Food Facts. It is drawn
 * again from its pixels, which leaves out what the camera writes in the file
 * (such as where it was taken). Null if the user cancels or refuses access.
 */
export async function takeLabelPhoto(): Promise<string | null> {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return null;
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    const photo = result.canceled ? null : result.assets[0];
    if (!photo) return null;
    const context = ImageManipulator.manipulate(photo.uri);
    if (Math.max(photo.width, photo.height) > LONG_SIDE) context.resize(photo.width >= photo.height ? { width: LONG_SIDE } : { height: LONG_SIDE });
    const image = await context.renderAsync();
    return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
}

export function photoFile(uri: string): Blob {
    return new File(uri);
}
