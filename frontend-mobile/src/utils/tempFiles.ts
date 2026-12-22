import * as FileSystem from 'expo-file-system/legacy';

/**
 * Delete camera captures from the app cache. Faces and ID cards must not stay
 * on the phone once they are uploaded (or dropped). Never throws.
 */
export async function deleteTempFiles(...uris: (string | null | undefined)[]): Promise<void> {
    await Promise.all(
        uris
            .filter((uri): uri is string => !!uri)
            .map((uri) => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {})),
    );
}
