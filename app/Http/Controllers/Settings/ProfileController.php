<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /** Longest edge of a stored profile photo, in pixels. */
    private const PHOTO_MAX_SIZE = 1024;

    /**
     * Show the user's profile settings page.
     */
    public function edit(): Response
    {
        return Inertia::render('settings/profile');
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profil diperbarui.')]);

        return back(fallback: route('profile.edit'));
    }

    /**
     * Update the user's uploaded profile photo.
     *
     * The generated-avatar seed is kept so deleting the photo falls back to it.
     */
    public function updatePhoto(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp,gif,bmp,avif', 'max:5120'],
        ], [
            'photo.required' => 'Foto profil wajib diisi.',
            'photo.image' => 'File harus berupa gambar.',
            'photo.mimes' => 'Format foto harus JPG, JPEG, PNG, WebP, GIF, BMP, atau AVIF.',
            'photo.max' => 'Ukuran foto maksimal 5 MB.',
        ]);

        $user = $request->user();
        $path = $this->storeCompressedPhoto($user->id, $validated['photo']);

        if ($user->profile_photo_path && $user->profile_photo_path !== $path) {
            Storage::disk('public')->delete($user->profile_photo_path);
        }

        $user->forceFill(['profile_photo_path' => $path])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Foto profil diperbarui.')]);

        return back(fallback: route('profile.edit'));
    }

    /**
     * Update the user's generated avatar, clearing any uploaded photo.
     */
    public function updateAvatar(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'avatar_seed' => ['required', 'string', 'max:255', 'regex:/^.+:-?\d+$/'],
        ], [
            'avatar_seed.required' => 'Avatar wajib diisi.',
            'avatar_seed.regex' => 'Avatar tidak valid.',
        ]);

        $user = $request->user();

        if ($user->profile_photo_path) {
            Storage::disk('public')->delete($user->profile_photo_path);
        }

        $user->forceFill([
            'avatar_seed' => $validated['avatar_seed'],
            'profile_photo_path' => null,
        ])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Avatar diperbarui.')]);

        return back(fallback: route('profile.edit'));
    }

    /**
     * Remove the user's generated avatar, falling back to their initials.
     */
    public function destroyAvatar(Request $request): RedirectResponse
    {
        $request->user()->forceFill(['avatar_seed' => null])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Avatar dihapus.')]);

        return back(fallback: route('profile.edit'));
    }

    /**
     * Remove the user's uploaded profile photo.
     */
    public function destroyPhoto(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->profile_photo_path) {
            Storage::disk('public')->delete($user->profile_photo_path);
        }

        $user->forceFill(['profile_photo_path' => null])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Foto profil dihapus.')]);

        return back(fallback: route('profile.edit'));
    }

    /**
     * Re-encode the photo as a resized WebP (stripping metadata) when GD can,
     * otherwise store the validated upload as-is.
     *
     * @return string Path on the public disk.
     */
    private function storeCompressedPhoto(int $userId, UploadedFile $file): string
    {
        $directory = "avatars/{$userId}";
        $compressed = $this->compressPhoto($file);

        if ($compressed === null) {
            // shortcut: GD/webp unavailable or undecodable format; upgrade by adding imageNow/imagick if AVIF/HEIC support is required.
            return $file->store($directory, 'public');
        }

        [$contents, $extension] = $compressed;
        $path = "{$directory}/".Str::uuid().".{$extension}";
        Storage::disk('public')->put($path, $contents);

        return $path;
    }

    /**
     * @return array{0: string, 1: string}|null [contents, extension]
     */
    private function compressPhoto(UploadedFile $file): ?array
    {
        if (! extension_loaded('gd') || ! function_exists('imagecreatefromstring') || ! function_exists('imagewebp')) {
            return null;
        }

        $contents = file_get_contents($file->getRealPath());

        if ($contents === false) {
            return null;
        }

        $info = @getimagesizefromstring($contents);

        if ($info === false) {
            return null;
        }

        [$width, $height] = $info;

        if ($width * $height > 25_000_000) {
            throw ValidationException::withMessages([
                'photo' => 'Dimensi foto terlalu besar.',
            ]);
        }

        $source = @imagecreatefromstring($contents);

        if ($source === false) {
            return null;
        }

        $source = $this->orientPhoto($source, $file->getRealPath());

        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::PHOTO_MAX_SIZE / max($width, $height));
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));

        $target = imagecreatetruecolor($targetWidth, $targetHeight);

        if ($target === false) {
            imagedestroy($source);

            return null;
        }

        imagealphablending($target, false);
        imagesavealpha($target, true);
        $transparent = imagecolorallocatealpha($target, 0, 0, 0, 127);
        imagefilledrectangle($target, 0, 0, $targetWidth, $targetHeight, $transparent);
        imagecopyresampled($target, $source, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height);

        ob_start();
        $encoded = imagewebp($target, null, 82);
        $output = ob_get_clean();

        imagedestroy($target);
        imagedestroy($source);

        if (! $encoded || $output === false || $output === '') {
            return null;
        }

        return [$output, 'webp'];
    }

    /**
     * Rotate a photo according to its EXIF orientation, when available.
     */
    private function orientPhoto(\GdImage $source, string $path): \GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $source;
        }

        $exif = @exif_read_data($path);
        $orientation = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $source;
        }

        $rotated = imagerotate($source, $angle, 0);

        if ($rotated === false) {
            return $source;
        }

        imagedestroy($source);

        return $rotated;
    }
}
